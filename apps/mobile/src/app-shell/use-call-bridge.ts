import { isApiError, keys, useServices, type Api } from "@samesay/core";
import type { PublicCall } from "@samesay/contracts";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { usePorts, type CallKitEvent, type CallKitPort } from "../platform/index.ts";
import { answerFailure, callKitUpdate, endActionFor } from "./call-bridge-model.ts";
import { logger } from "./logger.ts";

type BridgeDeps = {
  api: Api;
  me: () => string | null;
  deviceId: () => string;
  callKit: CallKitPort;
  client: QueryClient;
  openCall: (callId: string) => void;
  /** CallKit gave or took back the audio session (CallMedia.systemAudio). */
  systemAudio: (active: boolean) => void;
};

const statusOf = (error: unknown) => (isApiError(error) ? error.status : null);

/** Ends a call from your side by its state (decline, cancel or end); null when there's nothing to do. */
async function hangUp(
  api: Api,
  me: string | null,
  callId: string,
  device: string,
): Promise<PublicCall | null> {
  try {
    const call = await api.getCall(callId);
    const action = me ? endActionFor(call, me) : null;
    if (action === "decline") return await api.declineCall(callId, device);
    if (action === "cancel") return await api.cancelCall(callId);
    if (action === "end") return await api.endCall(callId);
  } catch (error) {
    // Already ended or changed elsewhere is fine: first writer wins.
    const status = statusOf(error);
    if (status !== 409 && status !== 410) logger.warn("call hang up failed", { callId, status });
  }
  return null;
}

/** What to do when a call changes on the backend, or someone taps CallKit's call screen. */
export function createCallBridge(deps: BridgeDeps) {
  const { api, me, deviceId, callKit, client, openCall } = deps;
  const answeredHere = new Set<string>();
  const rung = new Set<string>();
  const store = (call: PublicCall) => {
    client.setQueryData(keys.call(call.id), call);
  };
  const nameOf = async (call: PublicCall) => {
    const chats = await client
      .query({ queryKey: keys.conversations, queryFn: api.listConversations, staleTime: 60_000 })
      .catch(() => []);
    return chats.find((chat) => chat.id === call.conversationId)?.other.name ?? "Samesay";
  };
  const ring = async (call: PublicCall) => {
    if (rung.has(call.id)) return;
    rung.add(call.id);
    const name = await nameOf(call);
    callKit.showIncoming({ id: call.id, name, video: call.type === "video" });
  };
  const answer = async (callId: string) => {
    answeredHere.add(callId);
    try {
      store(await api.answerCall(callId, deviceId()));
      openCall(callId);
    } catch (error) {
      logger.warn("call answer failed", { callId, status: statusOf(error) });
      callKit.ended(callId, answerFailure(statusOf(error)));
    }
  };
  return {
    onCall: (call: PublicCall) => {
      const self = me();
      if (!self || (call.callerId !== self && call.calleeId !== self)) return;
      const update = callKitUpdate(call, self, answeredHere.has(call.id));
      if (update?.kind === "ring") void ring(call);
      else if (update?.kind === "connected") callKit.connected(call.id);
      else if (update?.kind === "ended") callKit.ended(call.id, update.reason);
    },
    onCallKit: (event: CallKitEvent) => {
      if (event.type === "audio") deps.systemAudio(event.active);
      else if (event.type === "answer") void answer(event.callId);
      else if (event.type === "end")
        void hangUp(api, me(), event.callId, deviceId()).then((call) => {
          if (call) store(call);
        });
    },
  };
}

/**
 * Connects the phone's call screen (CallKit) to the backend while you're signed in: incoming
 * calls ring, Answer and Decline on the lock screen act on the call, and calls that end
 * elsewhere stop ringing. The in-app call screen is /call/[id].
 */
export function useCallBridge() {
  const { api, live, auth, deviceId } = useServices();
  const { callKit, media } = usePorts().calls;
  const client = useQueryClient();
  const router = useRouter();
  useEffect(() => {
    const bridge = createCallBridge({
      api,
      me: () => auth.userId(),
      deviceId,
      callKit,
      client,
      openCall: (id) => {
        router.push({ pathname: "/call/[id]", params: { id } });
      },
      systemAudio: media.systemAudio,
    });
    const stopLive = live.onCalls(bridge.onCall);
    const stopCallKit = callKit.onEvent(bridge.onCallKit);
    return () => {
      stopLive();
      stopCallKit();
    };
  }, [api, auth, callKit, client, deviceId, live, media, router]);
}
