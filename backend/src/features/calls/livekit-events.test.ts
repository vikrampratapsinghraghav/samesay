import { describe, expect, it } from "vitest";
import { createLiveKitEvents } from "./livekit-events.js";

function setup(event: { event: string; room: string } | null) {
  const ended: string[] = [];
  const handle = createLiveKitEvents({
    webhooks: { read: () => Promise.resolve(event) },
    roomEnded: (room) => {
      ended.push(room);
      return Promise.resolve();
    },
  });
  return { handle, ended };
}

describe("LiveKit events", () => {
  it("a finished room ends its call", async () => {
    const { handle, ended } = setup({ event: "room_finished", room: "c-abcdefghjkmn" });
    await expect(handle("{}", "sig")).resolves.toBe("ok");
    expect(ended).toEqual(["c-abcdefghjkmn"]);
  });

  it("other events are acknowledged and ignored", async () => {
    const { handle, ended } = setup({ event: "participant_joined", room: "c-abcdefghjkmn" });
    await expect(handle("{}", "sig")).resolves.toBe("ok");
    expect(ended).toEqual([]);
  });

  it("an unsigned event changes nothing", async () => {
    const { handle, ended } = setup(null);
    await expect(handle("{}", undefined)).resolves.toBe("unsigned");
    expect(ended).toEqual([]);
  });
});
