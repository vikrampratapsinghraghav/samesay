import { ApiError } from "@samesay/core";
import { mockCall } from "@samesay/core/mock";
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import type { PublicCall } from "@samesay/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createFakeMedia } from "../../calls/fake-media.ts";
import { mockServices, renderWithServices } from "../../test/services.tsx";
import { ServicesProvider } from "../provider.tsx";
import { NavProvider } from "../../lib/nav.tsx";
import { useCallRoom } from "./call-room.ts";

afterEach(cleanup);

function Probe({ call }: { call: PublicCall }) {
  const room = useCallRoom(call);
  return (
    <div>
      <p data-testid="state">{room.state}</p>
      <p data-testid="error">{room.error ?? ""}</p>
      <p data-testid="video">{room.remoteVideo ? "their video" : "no video"}</p>
      <p data-testid="sound">{room.audioBlocked ? "blocked" : "playing"}</p>
      <button type="button" onClick={room.toggleMic}>
        {room.mic ? "Mute" : "Unmute"}
      </button>
      <button type="button" onClick={room.toggleCamera}>
        {room.camera ? "Camera off" : "Camera on"}
      </button>
      <button type="button" onClick={room.flip}>
        Flip
      </button>
      <button type="button" onClick={room.retry}>
        Try again
      </button>
    </div>
  );
}

function setup(make: (me: string) => PublicCall, media = createFakeMedia()) {
  const services = mockServices();
  services.media = media;
  const me = services.auth.userId() ?? "";
  const call = make(me);
  const view = renderWithServices(<Probe call={call} />, { services });
  const rerender = (next: PublicCall) => {
    view.rerender(
      <ServicesProvider services={services}>
        <NavProvider initial={{ screen: "chats" }}>
          <Probe call={next} />
        </NavProvider>
      </ServicesProvider>,
    );
  };
  return { services, media, call, rerender };
}

const at = new Date().toISOString();

describe("useCallRoom", () => {
  it("the caller joins while it rings and stays in the room once answered", async () => {
    const { media, call, rerender } = setup((me) =>
      mockCall("chat-1", me, "them", "video", "ringing", at),
    );
    await waitFor(() => {
      expect(screen.getByTestId("state").textContent).toBe("connected");
    });
    expect(media.rooms).toHaveLength(1);
    expect(media.rooms[0]).toMatchObject({ token: "mock-livekit-token", video: true });

    rerender({ ...call, state: "accepted", answeredAt: at });
    expect(media.rooms).toHaveLength(1);
    expect(media.rooms[0]?.left).toBe(false);
  });

  it("the callee waits until they've answered", async () => {
    const { media, call, rerender } = setup((me) =>
      mockCall("chat-1", "them", me, "audio", "ringing", at),
    );
    await act(() => Promise.resolve());
    expect(media.rooms).toHaveLength(0);
    expect(screen.getByTestId("state").textContent).toBe("waiting");

    rerender({ ...call, state: "accepted", answeredAt: at });
    await waitFor(() => {
      expect(media.rooms).toHaveLength(1);
    });
    expect(media.rooms[0]?.video).toBe(false);
  });

  it("leaves the room when the call ends", async () => {
    const { media, call, rerender } = setup((me) =>
      mockCall("chat-1", me, "them", "audio", "accepted", at),
    );
    await waitFor(() => {
      expect(media.rooms).toHaveLength(1);
    });
    rerender({ ...call, state: "ended", endedAt: at });
    await waitFor(() => {
      expect(media.rooms[0]?.left).toBe(true);
    });
  });

  it("mutes, turns the camera off and flips it", async () => {
    const { media } = setup((me) => mockCall("chat-1", me, "them", "video", "accepted", at));
    await waitFor(() => {
      expect(media.rooms).toHaveLength(1);
    });
    fireEvent.click(screen.getByRole("button", { name: "Mute" }));
    fireEvent.click(screen.getByRole("button", { name: "Camera off" }));
    fireEvent.click(screen.getByRole("button", { name: "Flip" }));
    await waitFor(() => {
      expect(media.rooms[0]).toMatchObject({ mic: false, camera: false, flips: 1 });
    });
    expect(screen.getByRole("button", { name: "Unmute" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Camera on" })).toBeDefined();
  });

  it("follows their camera, reconnects and blocked sound", async () => {
    const { media } = setup((me) => mockCall("chat-1", me, "them", "video", "accepted", at));
    await waitFor(() => {
      expect(media.rooms).toHaveLength(1);
    });
    act(() => {
      media.rooms[0]?.emit({ type: "remote-video", on: true });
      media.rooms[0]?.emit({ type: "audio-blocked", blocked: true });
      media.rooms[0]?.emit({ type: "state", state: "reconnecting" });
    });
    expect(screen.getByTestId("video").textContent).toBe("their video");
    expect(screen.getByTestId("sound").textContent).toBe("blocked");
    expect(screen.getByTestId("state").textContent).toBe("reconnecting");
  });

  it("says how to allow the microphone when it's refused", async () => {
    setup(
      (me) => mockCall("chat-1", me, "them", "audio", "accepted", at),
      createFakeMedia({ denied: true }),
    );
    await waitFor(() => {
      expect(screen.getByTestId("state").textContent).toBe("failed");
    });
    expect(screen.getByTestId("error").textContent).toContain("Allow the microphone");
  });

  it("shows why joining failed, and Try again joins again", async () => {
    const services = mockServices();
    const media = createFakeMedia();
    services.media = media;
    const join = vi
      .spyOn(services.api, "joinCall")
      .mockRejectedValueOnce(
        new ApiError({ status: 503, code: "UNAVAILABLE", message: "Calls aren't set up yet" }),
      );
    const me = services.auth.userId() ?? "";
    renderWithServices(<Probe call={mockCall("chat-1", me, "them", "audio", "accepted", at)} />, {
      services,
    });
    await waitFor(() => {
      expect(screen.getByTestId("error").textContent).toBe("Calls aren't set up yet");
    });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => {
      expect(screen.getByTestId("state").textContent).toBe("connected");
    });
    expect(join).toHaveBeenCalledTimes(2);
  });
});
