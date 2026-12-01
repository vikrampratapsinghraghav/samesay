import { exportPKCS8, generateKeyPair, jwtVerify } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { createFcmSender } from "./fcm.js";

let privateKeyPem: string;
let publicKey: Awaited<ReturnType<typeof generateKeyPair>>["publicKey"];

beforeAll(async () => {
  const pair = await generateKeyPair("RS256", { extractable: true });
  privateKeyPem = await exportPKCS8(pair.privateKey);
  publicKey = pair.publicKey;
});

const NOW = new Date("2026-12-01T12:00:00Z");
const CONFIG = () => ({
  projectId: "samesay-app",
  clientEmail: "push@samesay-app.iam.gserviceaccount.com",
  privateKeyPem,
});

interface Seen {
  url: string;
  headers: Headers;
  body: string;
}

function sender(sendAnswer: { status: number; json: unknown }) {
  const seen: Seen[] = [];
  const fetch = (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = String(input instanceof Request ? input.url : input);
    seen.push({
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : "",
    });
    const answer = url.startsWith("https://oauth2.googleapis.com/")
      ? { status: 200, json: { access_token: "ya29.test", expires_in: 3599, token_type: "Bearer" } }
      : sendAnswer;
    return Promise.resolve(
      new Response(JSON.stringify(answer.json), {
        status: answer.status,
        headers: { "content-type": "application/json" },
      }),
    );
  };
  return { fcm: createFcmSender({ config: CONFIG(), fetch, now: () => NOW }), seen };
}

const PUSH = { token: "fcm-token", data: { event: "ring", callId: "c1" }, ttlSeconds: 45 };

describe("Google push (FCM)", () => {
  it("gets an access token with the service account, then sends a high-priority data message", async () => {
    const { fcm, seen } = sender({ status: 200, json: { name: "projects/x/messages/1" } });
    await expect(fcm.send(PUSH)).resolves.toEqual({ outcome: "sent" });

    const [auth, send] = seen;
    expect(auth?.url).toBe("https://oauth2.googleapis.com/token");
    const form = new URLSearchParams(auth?.body);
    expect(form.get("grant_type")).toBe("urn:ietf:params:oauth:grant-type:jwt-bearer");
    const { payload } = await jwtVerify(form.get("assertion") ?? "", publicKey, {
      currentDate: NOW,
    });
    expect(payload).toMatchObject({
      iss: "push@samesay-app.iam.gserviceaccount.com",
      aud: "https://oauth2.googleapis.com/token",
      scope: "https://www.googleapis.com/auth/firebase.messaging",
    });

    expect(send?.url).toBe("https://fcm.googleapis.com/v1/projects/samesay-app/messages:send");
    expect(send?.headers.get("authorization")).toBe("Bearer ya29.test");
    expect(JSON.parse(send?.body ?? "")).toEqual({
      message: {
        token: "fcm-token",
        data: { event: "ring", callId: "c1" },
        android: { priority: "HIGH", ttl: "45s" },
      },
    });
  });

  it("a notification shows a title and text, grouped by its tag", async () => {
    const { fcm, seen } = sender({ status: 200, json: { name: "projects/x/messages/2" } });
    const notification = { title: "Vikram", body: "Hi", tag: "chat-1" };
    await expect(fcm.send({ ...PUSH, notification })).resolves.toEqual({ outcome: "sent" });
    expect(JSON.parse(seen[1]?.body ?? "")).toEqual({
      message: {
        token: "fcm-token",
        data: { event: "ring", callId: "c1" },
        notification: { title: "Vikram", body: "Hi" },
        android: { priority: "HIGH", ttl: "45s", notification: { tag: "chat-1" } },
      },
    });
  });

  it("reuses the access token until it's nearly expired", async () => {
    const { fcm, seen } = sender({ status: 200, json: {} });
    await fcm.send(PUSH);
    await fcm.send(PUSH);
    expect(seen.filter((s) => s.url.startsWith("https://oauth2")).length).toBe(1);
  });

  it("an unregistered token is gone", async () => {
    const gone = {
      status: 404,
      json: { error: { status: "NOT_FOUND", details: [{ errorCode: "UNREGISTERED" }] } },
    };
    await expect(sender(gone).fcm.send(PUSH)).resolves.toEqual({ outcome: "gone" });
  });

  it("other errors are failures", async () => {
    await expect(sender({ status: 503, json: {} }).fcm.send(PUSH)).resolves.toEqual({
      outcome: "failed",
      reason: "HTTP 503",
    });
    const denied = { status: 403, json: { error: { status: "PERMISSION_DENIED" } } };
    await expect(sender(denied).fcm.send(PUSH)).resolves.toEqual({
      outcome: "failed",
      reason: "PERMISSION_DENIED",
    });
  });
  it("a failed sign-in with Google rejects, so the caller logs it", async () => {
    const fcm = createFcmSender({
      config: CONFIG(),
      fetch: () => Promise.resolve(new Response("{}", { status: 401 })),
      now: () => NOW,
    });
    await expect(fcm.send(PUSH)).rejects.toThrow(/FCM sign-in failed \(401\)/);
  });
});
