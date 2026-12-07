/** Calls: the Calls tab, one call kept current, and call actions. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useServices } from "../provider.tsx";
import { keys } from "./keys.ts";

/** The Calls tab: recent calls across every chat, refreshed when a call changes. */
export function useCalls() {
  const { api, live } = useServices();
  const client = useQueryClient();
  useEffect(
    () =>
      live.onCalls(() => {
        void client.invalidateQueries({ queryKey: keys.calls });
      }),
    [client, live],
  );
  return useQuery({ queryKey: keys.calls, queryFn: () => api.listCalls() });
}

/** One call, kept current from Realtime (answered, ended elsewhere…). */
export function useCall(callId: string) {
  const { api, live } = useServices();
  const client = useQueryClient();
  const query = useQuery({ queryKey: keys.call(callId), queryFn: () => api.getCall(callId) });
  useEffect(
    () =>
      live.onCalls((call) => {
        if (call.id === callId) client.setQueryData(keys.call(callId), call);
      }),
    [callId, client, live],
  );
  return query;
}

/** Runs a call action (answer, decline, end…) and stores the call it returns. */
export function useCallAction(callId: string) {
  const { api } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (action: "answer" | "decline" | "cancel" | "end") => {
      if (action === "answer") return api.answerCall(callId, deviceId());
      if (action === "decline") return api.declineCall(callId);
      if (action === "cancel") return api.cancelCall(callId);
      return api.endCall(callId);
    },
    onSuccess: (call) => {
      client.setQueryData(keys.call(callId), call);
      void client.invalidateQueries({ queryKey: keys.conversations });
    },
  });
}

/** Starts an audio or video call in a chat; the Calls tab refreshes. */
export function useStartCall() {
  const { api } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ conversationId, type }: { conversationId: string; type: "audio" | "video" }) =>
      api.startCall(conversationId, type),
    onSuccess: (call) => {
      client.setQueryData(keys.call(call.id), call);
      void client.invalidateQueries({ queryKey: keys.calls });
    },
  });
}

/** Calls `onRing` with the call id whenever someone starts ringing you. */
export function useIncomingCalls(onRing: (callId: string) => void) {
  const { live, auth } = useServices();
  useEffect(
    () =>
      live.onCalls((call) => {
        if (call.state === "ringing" && call.calleeId === auth.userId()) onRing(call.id);
      }),
    [auth, live, onRing],
  );
}

let device: string | undefined;

/** This install's id for answering calls (`[A-Za-z0-9._-]{1,64}`), so other phones stop ringing. */
export function deviceId(): string {
  if (device) return device;
  try {
    device = localStorage.getItem("samesay.device") ?? undefined;
  } catch {
    device = undefined;
  }
  if (!device) {
    device = `web-${crypto.randomUUID()}`;
    try {
      localStorage.setItem("samesay.device", device);
    } catch {
      // Private mode: a new id per launch is fine.
    }
  }
  return device;
}
