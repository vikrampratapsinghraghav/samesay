import { describe, expect, it } from "vitest";
import type { RoomEvent } from "./call-media.ts";
import { createFakeMedia } from "./fake-media.ts";

const join = { url: "wss://x", token: "t", video: true };

describe("createFakeMedia", () => {
  it("joins, reports connected and records what was asked", async () => {
    const media = createFakeMedia();
    const events: RoomEvent[] = [];
    const room = await media.join({ ...join, onEvent: (e) => events.push(e) });
    await room.setMic(false);
    await room.setCamera(false);
    expect(events).toContainEqual({ type: "state", state: "connected" });
    expect(media.rooms[0]).toMatchObject({ token: "t", video: true, mic: false, camera: false });
  });

  it("leave ends the room and later calls do nothing", async () => {
    const media = createFakeMedia();
    const events: RoomEvent[] = [];
    const room = await media.join({ ...join, onEvent: (e) => events.push(e) });
    await room.leave();
    await room.setMic(false);
    expect(media.rooms[0]?.left).toBe(true);
    expect(media.rooms[0]?.mic).toBe(true);
    expect(events.at(-1)).toEqual({ type: "state", state: "ended" });
  });

  it("can refuse the microphone", async () => {
    const media = createFakeMedia({ denied: true });
    await expect(media.join({ ...join, onEvent: () => undefined })).rejects.toMatchObject({
      name: "NotAllowedError",
    });
  });

  it("lets a test send room events", async () => {
    const media = createFakeMedia();
    const events: RoomEvent[] = [];
    await media.join({ ...join, onEvent: (e) => events.push(e) });
    media.rooms[0]?.emit({ type: "remote-video", on: true });
    expect(events.at(-1)).toEqual({ type: "remote-video", on: true });
  });
});
