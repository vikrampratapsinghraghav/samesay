import { createFakePorts, createFakeRecorder } from "./fakes.ts";
import { isMicDenied } from "./recorder/voice-recorder.ts";

describe("createFakePorts", () => {
  it("is online and does nothing by default", () => {
    const ports = createFakePorts();
    const seen: boolean[] = [];
    const stop = ports.network.onChange((online) => {
      seen.push(online);
    });
    stop();
    expect(seen).toEqual([true]);
    expect(() => {
      ports.haptics.tap();
    }).not.toThrow();
  });

  it("makes distinct UUIDs and has no push", async () => {
    const ports = createFakePorts();
    expect(ports.newId()).not.toBe(ports.newId());
    await expect(ports.notifications.token()).resolves.toBeNull();
    expect(typeof ports.notifications.onOpen(() => undefined)).toBe("function");
  });

  it("takes overrides", () => {
    const network = { onChange: () => () => undefined };
    expect(createFakePorts({ network }).network).toBe(network);
  });
});

describe("createFakeRecorder", () => {
  it("records at once, or refuses like a denied microphone", async () => {
    await expect(createFakeRecorder().start()).resolves.toBeUndefined();
    expect((await createFakeRecorder().stop()).type).toBe("audio/mp4");
    const error: unknown = await createFakeRecorder({ denied: true })
      .start()
      .catch((reason: unknown) => reason);
    expect(isMicDenied(error)).toBe(true);
  });
});
