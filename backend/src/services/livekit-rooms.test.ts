import { createHash } from "node:crypto";
import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { createRoomWebhooks } from "./livekit-rooms.js";

const KEY = "APItest";
const SECRET = "test-livekit-secret-that-is-long-enough";

async function signed(body: string, secret = SECRET) {
  const sha256 = createHash("sha256").update(body).digest("base64");
  return new SignJWT({ sha256 })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(KEY)
    .setIssuedAt()
    .setNotBefore(Math.floor(Date.now() / 1000) - 5)
    .setExpirationTime("5m")
    .sign(new TextEncoder().encode(secret));
}

const BODY = JSON.stringify({
  event: "room_finished",
  room: { name: "c-abcdefghjkmn", sid: "RM_1" },
  id: "EV_1",
  createdAt: "1764590400",
});

describe("LiveKit webhooks", () => {
  const webhooks = createRoomWebhooks({ apiKey: KEY, apiSecret: SECRET });

  it("reads a correctly signed room event", async () => {
    await expect(webhooks.read(BODY, await signed(BODY))).resolves.toEqual({
      event: "room_finished",
      room: "c-abcdefghjkmn",
    });
  });

  it("refuses an unsigned, wrongly signed or altered event", async () => {
    await expect(webhooks.read(BODY, undefined)).resolves.toBeNull();
    await expect(
      webhooks.read(BODY, await signed(BODY, "some-other-secret-that-is-long")),
    ).resolves.toBeNull();
    const altered = BODY.replace("c-abcdefghjkmn", "c-zzzzzzzzzzzz");
    await expect(webhooks.read(altered, await signed(BODY))).resolves.toBeNull();
  });
});
