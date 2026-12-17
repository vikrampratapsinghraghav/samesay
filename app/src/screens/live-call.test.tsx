import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createFakeMedia } from "../calls/fake-media.ts";
import { mockServices, renderWithServices } from "../test/services.tsx";
import { CallScreen } from "./call-screen.tsx";

afterEach(cleanup);

const pressed = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed");

async function inCall(type: "audio" | "video", media = createFakeMedia()) {
  const services = mockServices();
  services.media = media;
  const [chat] = await services.api.listConversations();
  if (!chat) throw new Error("mock has no chats");
  const call = await services.api.startCall(chat.id, type);
  renderWithServices(<CallScreen />, {
    services,
    route: { screen: "call", params: { callId: call.id } },
  });
  return { media, name: chat.other.name };
}

describe("a live call", () => {
  it("video: joins the room with your camera, and only controls that work", async () => {
    const { media } = await inCall("video");
    await waitFor(() => {
      expect(media.rooms).toHaveLength(1);
    });
    expect(media.rooms[0]?.video).toBe(true);
    expect(screen.getByLabelText("Your video").tagName).toBe("VIDEO");
    for (const name of ["Mute", "Camera off", "Flip camera", "End call"]) {
      expect(screen.getByRole("button", { name })).toBeDefined();
    }
    expect(screen.queryByRole("button", { name: "Captions" })).toBeNull();
  });

  it("video: mute, camera off and flip reach the room", async () => {
    const { media } = await inCall("video");
    await waitFor(() => {
      expect(media.rooms).toHaveLength(1);
    });
    fireEvent.click(screen.getByRole("button", { name: "Mute" }));
    fireEvent.click(screen.getByRole("button", { name: "Camera off" }));
    fireEvent.click(screen.getByRole("button", { name: "Flip camera" }));
    await waitFor(() => {
      expect(media.rooms[0]).toMatchObject({ mic: false, camera: false, flips: 1 });
    });
    expect(pressed("Mute")).toBe("true");
    expect(screen.getByRole("img", { name: "Your camera is off" })).toBeDefined();
  });

  it("video: shows their camera when it arrives", async () => {
    const { media, name } = await inCall("video");
    await waitFor(() => {
      expect(media.rooms).toHaveLength(1);
    });
    expect(screen.queryByLabelText(`${name}'s video`)).toBeNull();
    act(() => {
      media.rooms[0]?.emit({ type: "remote-video", on: true });
    });
    expect(screen.getByLabelText(`${name}'s video`).tagName).toBe("VIDEO");
  });

  it("voice: mute and end, no speaker or translation yet", async () => {
    const { media } = await inCall("audio");
    await waitFor(() => {
      expect(media.rooms).toHaveLength(1);
    });
    expect(media.rooms[0]?.video).toBe(false);
    expect(screen.getByRole("button", { name: "Mute" })).toBeDefined();
    expect(screen.getByRole("button", { name: "End call" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Speaker" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Translation" })).toBeNull();
  });

  it("shows reconnecting and a tap to turn on blocked sound", async () => {
    const { media } = await inCall("audio");
    await waitFor(() => {
      expect(media.rooms).toHaveLength(1);
    });
    act(() => {
      media.rooms[0]?.emit({ type: "state", state: "reconnecting" });
      media.rooms[0]?.emit({ type: "audio-blocked", blocked: true });
    });
    expect(screen.getByText("Reconnecting…")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Turn on sound" }));
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Turn on sound" })).toBeNull();
    });
  });

  it("says how to allow the microphone, with Try again", async () => {
    await inCall("audio", createFakeMedia({ denied: true }));
    expect((await screen.findByRole("alert")).textContent).toContain("Allow the microphone");
    expect(screen.getByRole("button", { name: "Try again" })).toBeDefined();
  });

  it("video without a camera: the call carries on and says how to allow it", async () => {
    const { media } = await inCall("video", createFakeMedia({ cameraDenied: true }));
    await waitFor(() => {
      expect(media.rooms).toHaveLength(1);
    });
    expect((await screen.findByRole("status")).textContent).toContain("Allow the camera");
    expect(screen.getByRole("img", { name: "Your camera is off" })).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("turning a refused camera back on puts it back off and says why", async () => {
    const { media } = await inCall("video", createFakeMedia({ cameraDenied: true }));
    await waitFor(() => {
      expect(media.rooms).toHaveLength(1);
    });
    fireEvent.click(screen.getByRole("button", { name: "Camera off" }));
    await waitFor(() => {
      expect(pressed("Camera off")).toBe("true");
    });
    expect(screen.getByRole("status").textContent).toContain("Allow the camera");
  });

  it("a dropped room says so, and Try again joins again", async () => {
    const { media } = await inCall("audio");
    await waitFor(() => {
      expect(media.rooms).toHaveLength(1);
    });
    act(() => {
      media.rooms[0]?.emit({ type: "state", state: "ended" });
    });
    expect(screen.getByRole("alert").textContent).toContain("The call dropped.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => {
      expect(media.rooms).toHaveLength(2);
    });
    expect(media.rooms[0]?.left).toBe(true);
  });
});
