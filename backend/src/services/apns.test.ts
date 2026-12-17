import { decodeProtectedHeader, exportPKCS8, generateKeyPair, jwtVerify } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { createApnsSender, type ApnsRequest } from "./apns.js";

let keyPem: string;
let publicKey: Awaited<ReturnType<typeof generateKeyPair>>["publicKey"];

beforeAll(async () => {
  const pair = await generateKeyPair("ES256", { extractable: true });
  keyPem = await exportPKCS8(pair.privateKey);
  publicKey = pair.publicKey;
});

const NOW = new Date("2026-12-01T12:00:00Z");

type Answer = { status: number; reason?: string };

/** Apple answers each request in turn with the next answer; the last one repeats. */
function sender(...answers: [Answer, ...Answer[]]) {
  const sent: ApnsRequest[] = [];
  const apns = createApnsSender({
    config: { keyPem, keyId: "KEY123", teamId: "6SS66MSQXJ", topic: "com.samesay.app.voip" },
    transport: (req) => {
      sent.push(req);
      return Promise.resolve(answers[Math.min(sent.length, answers.length) - 1] ?? answers[0]);
    },
    now: () => NOW,
  });
  return { apns, sent };
}

const PUSH = {
  token: "a".repeat(64),
  environment: "production" as const,
  payload: { event: "ring", callId: "c1" },
  expiresAt: new Date("2026-12-01T12:00:45Z"),
};

describe("Apple VoIP push", () => {
  it("sends a VoIP push to Apple with the right headers and payload", async () => {
    const { apns, sent } = sender({ status: 200 });
    await expect(apns.send(PUSH)).resolves.toEqual({ outcome: "sent" });
    const req = sent[0];
    expect(req?.host).toBe("https://api.push.apple.com");
    expect(req?.path).toBe(`/3/device/${"a".repeat(64)}`);
    expect(req?.headers).toMatchObject({
      "apns-topic": "com.samesay.app.voip",
      "apns-push-type": "voip",
      "apns-priority": "10",
      "apns-expiration": String(Date.parse("2026-12-01T12:00:45Z") / 1000),
    });
    expect(JSON.parse(req?.body ?? "")).toEqual({ event: "ring", callId: "c1" });
  });

  it("a notification goes to the app's own topic as an alert push", async () => {
    const { apns, sent } = sender({ status: 200 });
    const payload = { aps: { alert: { title: "Vikram", body: "Hi" } } };
    await expect(apns.send({ ...PUSH, kind: "alert", payload })).resolves.toEqual({
      outcome: "sent",
    });
    expect(sent[0]?.headers).toMatchObject({
      "apns-topic": "com.samesay.app",
      "apns-push-type": "alert",
    });
    expect(JSON.parse(sent[0]?.body ?? "")).toEqual(payload);
  });

  it("signs with the team's key (ES256, key id, team as issuer)", async () => {
    const { apns, sent } = sender({ status: 200 });
    await apns.send(PUSH);
    const jwt = (sent[0]?.headers.authorization ?? "").replace(/^bearer /, "");
    expect(decodeProtectedHeader(jwt)).toMatchObject({ alg: "ES256", kid: "KEY123" });
    const { payload } = await jwtVerify(jwt, publicKey, { currentDate: NOW });
    expect(payload.iss).toBe("6SS66MSQXJ");
  });

  it("reuses the signed token (Apple rejects refreshing it too often)", async () => {
    const { apns, sent } = sender({ status: 200 });
    await apns.send(PUSH);
    await apns.send(PUSH);
    expect(sent[0]?.headers.authorization).toBe(sent[1]?.headers.authorization);
  });

  it("debug builds go to Apple's sandbox", async () => {
    const { apns, sent } = sender({ status: 200 });
    await apns.send({ ...PUSH, environment: "sandbox" });
    expect(sent[0]?.host).toBe("https://api.sandbox.push.apple.com");
  });

  it("reports a token Apple no longer knows as gone", async () => {
    await expect(sender({ status: 410, reason: "Unregistered" }).apns.send(PUSH)).resolves.toEqual({
      outcome: "gone",
    });
    await expect(
      sender({ status: 400, reason: "BadDeviceToken" }).apns.send(PUSH),
    ).resolves.toEqual({ outcome: "gone" });
  });

  // TestFlight and App Store builds can't tell which server their token is for, so a build may
  // label it wrongly; Apple answers BadDeviceToken from the wrong server.
  it("tries Apple's other server before calling a bad token gone", async () => {
    const { apns, sent } = sender({ status: 400, reason: "BadDeviceToken" }, { status: 200 });
    await expect(apns.send({ ...PUSH, environment: "sandbox" })).resolves.toEqual({
      outcome: "sent",
    });
    expect(sent.map((r) => r.host)).toEqual([
      "https://api.sandbox.push.apple.com",
      "https://api.push.apple.com",
    ]);
  });

  // A Vercel function can wake with a dead connection, and Apple sometimes answers 5xx or 429.
  it("tries once more when Apple can't be reached or is busy", async () => {
    for (const first of [{ status: 0, reason: "ECONNRESET" }, { status: 503 }, { status: 429 }]) {
      const { apns, sent } = sender(first, { status: 200 });
      await expect(apns.send(PUSH)).resolves.toEqual({ outcome: "sent" });
      expect(sent).toHaveLength(2);
    }
  });

  it("doesn't resend after a timeout: Apple may already have it", async () => {
    const { apns, sent } = sender({ status: 0, reason: "timeout" });
    await expect(apns.send(PUSH)).resolves.toEqual({ outcome: "failed", reason: "timeout" });
    expect(sent).toHaveLength(1);
  });

  // A wrong APNS_TOPIC is our setting, not a dead phone: dropping the token would lose every phone.
  it("keeps the token when the topic is wrong", async () => {
    await expect(
      sender({ status: 400, reason: "DeviceTokenNotForTopic" }).apns.send(PUSH),
    ).resolves.toEqual({ outcome: "failed", reason: "DeviceTokenNotForTopic" });
  });

  it("any other answer is a failure with Apple's reason, not a lost token", async () => {
    await expect(sender({ status: 403, reason: "BadTopic" }).apns.send(PUSH)).resolves.toEqual({
      outcome: "failed",
      reason: "BadTopic",
    });
    await expect(sender({ status: 500 }).apns.send(PUSH)).resolves.toEqual({
      outcome: "failed",
      reason: "HTTP 500",
    });
  });
});
