import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CallRoom } from "./call-media.ts";
import { RoomVideo } from "./room-video.tsx";

afterEach(cleanup);

function fakeRoom() {
  const undo = vi.fn();
  const room: CallRoom = {
    setMic: () => Promise.resolve(),
    setCamera: () => Promise.resolve(),
    flipCamera: () => Promise.resolve(),
    showVideo: vi.fn(() => undo),
    startAudio: () => Promise.resolve(),
    leave: () => Promise.resolve(),
  };
  return { room, undo };
}

describe("RoomVideo", () => {
  it("shows the camera in its video element and lets go when removed", () => {
    const { room, undo } = fakeRoom();
    const view = render(<RoomVideo room={room} who="remote" on label="Their video" />);
    const video = screen.getByLabelText<HTMLVideoElement>("Their video");
    expect(room.showVideo).toHaveBeenCalledWith("remote", video);
    expect(video.muted).toBe(false);
    view.unmount();
    expect(undo).toHaveBeenCalled();
  });

  it("mutes your own video and waits while the camera is off", () => {
    const { room } = fakeRoom();
    const view = render(<RoomVideo room={room} who="local" on={false} label="Your video" />);
    expect(room.showVideo).not.toHaveBeenCalled();
    expect(screen.getByLabelText<HTMLVideoElement>("Your video").muted).toBe(true);
    view.rerender(<RoomVideo room={room} who="local" on label="Your video" />);
    expect(room.showVideo).toHaveBeenCalledTimes(1);
  });
});
