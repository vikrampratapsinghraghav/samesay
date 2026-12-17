import { render, screen } from "@testing-library/react-native";
import { createFakeCallKit, createFakeMedia } from "./fake-calls.tsx";

const options = (onEvent = jest.fn()) => ({
  url: "u",
  token: "t",
  me: "me",
  video: true,
  translate: true,
  onEvent,
});

describe("createFakeMedia", () => {
  it("joins at once and remembers every change", async () => {
    const { media, rooms } = createFakeMedia();
    const onEvent = jest.fn();
    const room = await media.join(options(onEvent));
    expect(onEvent).toHaveBeenCalledWith({ type: "state", state: "connected" });
    expect(room.video("local")).toEqual({ id: "local" });
    await room.setMic(false);
    await room.setCamera(false);
    await room.setSpeaker(false);
    await room.flipCamera();
    room.setTranslate(false);
    await room.leave();
    expect(rooms[0]).toMatchObject({
      mic: false,
      camera: false,
      speaker: false,
      translate: false,
      left: true,
    });
    expect(room.video("local")).toBeNull();
    expect(room.video("remote")).toBeNull();
  });

  it("fails to join when told to, and shows a stand-in video", async () => {
    const failure = new Error("no");
    await expect(createFakeMedia({ failJoin: failure }).media.join(options())).rejects.toBe(
      failure,
    );
    const { media } = createFakeMedia();
    await render(<media.Video source={{ id: "x" }} label="Their video" />);
    expect(screen.getByLabelText("Their video")).toBeOnTheScreen();
  });
});

describe("createFakeCallKit", () => {
  it("records requests and passes on taps", async () => {
    const { callKit, log, emit } = createFakeCallKit();
    callKit.showIncoming({ id: "a", name: "Dad", video: false });
    callKit.startOutgoing({ id: "b", name: "Dad", video: true });
    callKit.connected("b");
    callKit.setMuted("b", true);
    callKit.end("b");
    callKit.ended("a", "remote");
    expect(log.map((r) => r.kind)).toEqual([
      "incoming",
      "outgoing",
      "connected",
      "muted",
      "end",
      "ended",
    ]);
    const seen = jest.fn();
    const stop = callKit.onEvent(seen);
    emit({ type: "answer", callId: "a" });
    stop();
    emit({ type: "end", callId: "a" });
    expect(seen).toHaveBeenCalledTimes(1);
    await expect(callKit.voipToken()).resolves.toBeNull();
  });
});
