import { screen, userEvent } from "@testing-library/react-native";
import { renderApp } from "../../../app-shell/testing.tsx";
import type { CallRoomView } from "../hooks/use-call-room.ts";
import { CallControlBar } from "./call-control-bar.tsx";

function live(over: Partial<CallRoomView> = {}): CallRoomView {
  return {
    state: "connected",
    error: null,
    notice: null,
    room: null,
    mic: true,
    camera: true,
    speaker: true,
    translate: true,
    remoteVideo: false,
    caption: null,
    toggleMic: jest.fn(),
    toggleCamera: jest.fn(),
    toggleSpeaker: jest.fn(),
    toggleTranslate: jest.fn(),
    flip: jest.fn(),
    retry: jest.fn(),
    ...over,
  };
}

describe("CallControlBar", () => {
  it("has camera and flip on video calls, and each button does its job", async () => {
    const view = live();
    const onEnd = jest.fn();
    await renderApp(<CallControlBar live={view} video onEnd={onEnd} />);
    for (const name of ["Mute", "Camera off", "Flip", "Speaker", "Translate", "End"]) {
      await userEvent.press(screen.getByRole("button", { name }));
    }
    expect(view.toggleMic).toHaveBeenCalled();
    expect(view.toggleCamera).toHaveBeenCalled();
    expect(view.flip).toHaveBeenCalled();
    expect(view.toggleSpeaker).toHaveBeenCalled();
    expect(view.toggleTranslate).toHaveBeenCalled();
    expect(onEnd).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Translate" })).toBeSelected();
  });

  it("leaves out the camera on voice calls and shows mute as on", async () => {
    await renderApp(
      <CallControlBar live={live({ mic: false, camera: false })} video={false} onEnd={jest.fn()} />,
    );
    expect(screen.queryByRole("button", { name: "Flip" })).toBeNull();
    expect(screen.getByRole("button", { name: "Mute" })).toBeSelected();
  });
});
