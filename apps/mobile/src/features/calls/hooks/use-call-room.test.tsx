import { useCall } from "@samesay/core";
import type { PublicCall } from "@samesay/contracts";
import { act, waitFor } from "@testing-library/react-native";
import { createTestServices, renderAppHook } from "../../../app-shell/testing.tsx";
import {
  createFakeCallKit,
  createFakeMedia,
  createFakePorts,
  type CallMedia,
} from "../../../platform/index.ts";
import { useCallRoom } from "./use-call-room.ts";

type Services = ReturnType<typeof createTestServices>;

async function setup(start: (s: Services) => Promise<PublicCall>, media?: CallMedia) {
  const services = createTestServices();
  const fake = createFakeMedia();
  const kit = createFakeCallKit();
  const ports = createFakePorts({ calls: { media: media ?? fake.media, callKit: kit.callKit } });
  const call = await start(services);
  const hook = await renderAppHook(() => useCallRoom(useCall(call.id).data), { services, ports });
  return { ...hook, services, rooms: fake.rooms, kit, call };
}

const outgoing = (type: "audio" | "video") => async (services: Services) => {
  const [chat] = await services.api.listConversations();
  return services.api.startCall(chat?.id ?? "", type);
};
const incoming = (services: Services) =>
  Promise.resolve(services.mock.simulateIncomingCall("audio"));

async function joined(result: { current: ReturnType<typeof useCallRoom> }) {
  await waitFor(() => {
    expect(result.current.room).not.toBeNull();
  });
}

describe("useCallRoom", () => {
  it("joins as the caller with the camera, speaker and translation on", async () => {
    const { result, rooms, kit, call } = await setup(outgoing("video"));
    await joined(result);
    expect(result.current.state).toBe("connected");
    expect(rooms[0]?.options.video).toBe(true);
    expect(rooms[0]?.options.translate).toBe(true);
    expect(rooms[0]?.speaker).toBe(true);
    await act(() => {
      result.current.toggleMic();
    });
    expect(rooms[0]?.mic).toBe(false);
    expect(kit.log).toContainEqual({ kind: "muted", id: call.id, muted: true });
    await act(() => {
      result.current.toggleCamera();
      result.current.toggleSpeaker();
      result.current.toggleTranslate();
      result.current.flip();
    });
    expect(rooms[0]).toMatchObject({ camera: false, speaker: false, translate: false });
    expect(result.current.translate).toBe(false);
  });

  it("uses the earpiece for voice calls, and mutes from the phone's call screen", async () => {
    const { result, rooms, kit, call } = await setup(outgoing("audio"));
    await joined(result);
    expect(rooms[0]?.speaker).toBe(false);
    await act(() => {
      kit.emit({ type: "mute", callId: call.id, muted: true });
    });
    expect(result.current.mic).toBe(false);
    expect(rooms[0]?.mic).toBe(false);
  });

  it("waits as the callee until answered, then joins", async () => {
    const { result, rooms, services, call } = await setup(incoming);
    expect(result.current.state).toBe("waiting");
    expect(rooms).toHaveLength(0);
    await act(async () => {
      await services.api.answerCall(call.id, "test-device");
    });
    await joined(result);
    expect(rooms).toHaveLength(1);
  });

  it("shows room events: captions, a camera that failed, translation stopping", async () => {
    const { result, rooms } = await setup(outgoing("video"));
    await joined(result);
    const send = rooms[0]?.options.onEvent ?? (() => undefined);
    await act(() => {
      send({
        type: "caption",
        caption: { speaker: "x", original: "Salom", translated: "Hello", lang: "en" },
      });
      send({ type: "remote-video", on: true });
      send({ type: "camera-failed", error: { name: "NotAllowedError" } });
    });
    expect(result.current.caption?.translated).toBe("Hello");
    expect(result.current.remoteVideo).toBe(true);
    expect(result.current.camera).toBe(false);
    expect(result.current.notice).toMatch(/Allow the camera/);
    await act(() => {
      send({ type: "translation-stopped" });
      send({ type: "state", state: "reconnecting" });
    });
    expect(result.current.translate).toBe(false);
    expect(result.current.notice).toMatch(/Translation has stopped/);
    expect(result.current.state).toBe("reconnecting");
  });

  it("says why it couldn't connect, and tries again", async () => {
    const fake = createFakeMedia();
    let fail = true;
    const media: CallMedia = {
      ...fake.media,
      join: (options) =>
        fail
          ? Promise.reject(Object.assign(new Error("denied"), { name: "NotAllowedError" }))
          : fake.media.join(options),
    };
    const { result } = await setup(outgoing("audio"), media);
    await waitFor(() => {
      expect(result.current.state).toBe("failed");
    });
    expect(result.current.error).toMatch(/Allow the microphone/);
    fail = false;
    await act(() => {
      result.current.retry();
    });
    await joined(result);
    expect(result.current.error).toBeNull();
  });

  it("puts a device back when the room refuses it", async () => {
    const fake = createFakeMedia();
    const media: CallMedia = {
      ...fake.media,
      join: async (options) => {
        const room = await fake.media.join(options);
        return { ...room, setMic: () => Promise.reject(new Error("busy")) };
      },
    };
    const { result } = await setup(outgoing("audio"), media);
    await joined(result);
    await act(() => {
      result.current.toggleMic();
    });
    await waitFor(() => {
      expect(result.current.mic).toBe(true);
    });
  });
});
