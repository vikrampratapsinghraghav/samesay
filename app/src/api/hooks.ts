import type { PublicMessage, TimelineItem } from "@samesay/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { MemberUpdate } from "./live-events.ts";
import type { AppLanguage } from "@samesay/contracts";
import { useServices } from "./provider.tsx";

export const keys = {
  me: ["me"] as const,
  features: ["features"] as const,
  voice: ["voice"] as const,
  blocks: ["blocks"] as const,
  conversations: ["conversations"] as const,
  calls: ["calls"] as const,
  timeline: (id: string) => ["timeline", id] as const,
  ticks: (id: string) => ["ticks", id] as const,
  call: (id: string) => ["call", id] as const,
};

/** A message the app is still sending, or failed to send (kept with its clientId to resend). */
export type LocalMessage = PublicMessage & { local?: "sending" | "unsent" };

export function useMe() {
  const { api } = useServices();
  return useQuery({ queryKey: keys.me, queryFn: api.getMe });
}

export function useUpdateMe() {
  const { api } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (patch: { name?: string; lang?: AppLanguage }) => api.updateMe(patch),
    onSuccess: (me) => {
      client.setQueryData(keys.me, me);
    },
  });
}

export function useFeatures() {
  const { api } = useServices();
  return useQuery({ queryKey: keys.features, queryFn: api.getFeatures });
}

export function useConversations() {
  const { api } = useServices();
  return useQuery({ queryKey: keys.conversations, queryFn: api.listConversations });
}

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

const itemKey = (item: TimelineItem) =>
  item.kind === "message" ? `m:${item.message.clientId}` : `c:${item.call.id}`;
const itemTime = (item: TimelineItem) =>
  item.kind === "message" ? item.message.createdAt : item.call.createdAt;

/** Adds or replaces an item (matched by clientId or call id), keeping newest first. */
export function upsertItem(items: TimelineItem[], item: TimelineItem): TimelineItem[] {
  const rest = items.filter((i) => itemKey(i) !== itemKey(item));
  return [...rest, item].sort((a, b) => itemTime(b).localeCompare(itemTime(a)));
}

/**
 * One chat: history from the API (newest first), then live messages and translations from
 * Realtime. Marks what arrives as delivered and read while the chat is open.
 */
export function useTimeline(conversationId: string) {
  const { api, live, auth } = useServices();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: keys.timeline(conversationId),
    queryFn: () => api.getTimeline(conversationId),
  });

  useEffect(() => {
    return live.onMessages(conversationId, (message) => {
      client.setQueryData<TimelineItem[]>(keys.timeline(conversationId), (items = []) =>
        upsertItem(items, { kind: "message", message }),
      );
      if (message.senderId !== auth.userId()) {
        void api.markDelivered(conversationId, message.createdAt);
        void api.markRead(conversationId, message.createdAt);
      }
    });
  }, [api, auth, client, conversationId, live]);

  useEffect(() => {
    return live.onCalls((call) => {
      if (call.conversationId !== conversationId) return;
      client.setQueryData<TimelineItem[]>(keys.timeline(conversationId), (items = []) =>
        upsertItem(items, { kind: "call", call }),
      );
    });
  }, [client, conversationId, live]);

  // Opening the chat reads everything in it.
  const newest = query.data?.[0];
  useEffect(() => {
    if (!newest) return;
    const upTo = itemTime(newest);
    void api
      .markRead(conversationId, upTo)
      .then(() => client.invalidateQueries({ queryKey: keys.conversations }));
  }, [api, client, conversationId, newest]);

  return query;
}

type TickMarks = Pick<MemberUpdate, "lastDeliveredAt" | "lastReadAt">;

/** The other person's delivered / read marks: from the chat list on open, then Realtime. */
export function useTicks(conversationId: string) {
  const { live, auth } = useServices();
  const chat = useConversations().data?.find((c) => c.id === conversationId);
  const [update, setTicks] = useState<TickMarks | null>(null);
  const ticks: TickMarks = update ?? {
    lastDeliveredAt: chat?.otherDeliveredAt ?? null,
    lastReadAt: chat?.otherReadAt ?? null,
  };
  useEffect(() => {
    return live.onMembers((update) => {
      if (update.conversationId === conversationId && update.userId !== auth.userId())
        setTicks(update);
    });
  }, [auth, conversationId, live]);
  return ticks;
}

/**
 * Sends a message: shown at once as "sending", replaced by the server's copy when it answers,
 * kept as "unsent" with the same clientId on failure, so Try again never doubles it.
 */
export function useSendMessage(conversationId: string) {
  const { api, auth } = useServices();
  const client = useQueryClient();
  const key = keys.timeline(conversationId);
  const put = (message: LocalMessage) => {
    client.setQueryData<TimelineItem[]>(key, (items = []) =>
      upsertItem(items, { kind: "message", message }),
    );
  };
  return useMutation({
    mutationFn: ({ text, clientId }: { text: string; clientId: string }) =>
      api.sendMessage(conversationId, text, clientId),
    onMutate: ({ text, clientId }) => {
      put({
        id: clientId,
        conversationId,
        senderId: auth.userId() ?? "",
        clientId,
        body: text,
        lang: "",
        translation: null,
        translationLang: null,
        translationStatus: "pending",
        createdAt: new Date().toISOString(),
        local: "sending",
      });
    },
    onSuccess: (message) => {
      put(message);
      void client.invalidateQueries({ queryKey: keys.conversations });
    },
    onError: (_error, { text, clientId }) => {
      const items = client.getQueryData<TimelineItem[]>(key) ?? [];
      const sent = items.find((i) => i.kind === "message" && i.message.clientId === clientId);
      if (sent?.kind === "message") put({ ...sent.message, body: text, local: "unsent" });
    },
  });
}

/** "typing…" in one chat: `typing` is true for 4s after their last keystroke. */
export function useTyping(conversationId: string) {
  const { live } = useServices();
  const [typing, setTyping] = useState(false);
  const channel = useRef<ReturnType<typeof live.typing> | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const handle = live.typing(conversationId, () => {
      setTyping(true);
      clearTimeout(timer);
      timer = setTimeout(() => {
        setTyping(false);
      }, 4000);
    });
    channel.current = handle;
    return () => {
      clearTimeout(timer);
      handle.stop();
      channel.current = null;
    };
  }, [conversationId, live]);
  // Their message arriving ends "typing…".
  useEffect(
    () =>
      live.onMessages(conversationId, () => {
        setTyping(false);
      }),
    [conversationId, live],
  );
  return { typing, notifyTyping: () => channel.current?.send() };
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

/** People you blocked (Settings → Blocked people). */
export function useBlocks() {
  const { api } = useServices();
  return useQuery({ queryKey: keys.blocks, queryFn: api.listBlocks });
}

/** Blocks or unblocks someone; their chat leaves or comes back to the chat list. */
export function useBlockToggle() {
  const { api } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, blocked }: { userId: string; blocked: boolean }) =>
      blocked ? api.block(userId) : api.unblock(userId),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.blocks });
      void client.invalidateQueries({ queryKey: keys.conversations });
    },
  });
}

export function useReport() {
  const { api } = useServices();
  return useMutation({
    mutationFn: (input: Parameters<typeof api.report>[0]) => api.report(input),
  });
}

/** Deletes your account for good (DELETE /api/me); the caller signs out after. */
export function useDeleteAccount() {
  const { api } = useServices();
  return useMutation({ mutationFn: () => api.deleteAccount() });
}

/** Translates a saved message again after its translation failed (sender only). */
export function useRetryTranslation(conversationId: string) {
  const { api } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (messageId: string) => api.retryMessage(conversationId, messageId),
    onSuccess: (message) => {
      client.setQueryData<TimelineItem[]>(keys.timeline(conversationId), (items = []) =>
        upsertItem(items, { kind: "message", message }),
      );
    },
  });
}

/** Who is online now (Realtime presence), by user id. */
export function useOnlinePeople(): ReadonlySet<string> {
  const { live } = useServices();
  const [online, setOnline] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => live.onOnline(setOnline), [live]);
  return online;
}

/** Your cloned voice (null = standard voice); checks again every 10 s while it's being made. */
export function useVoice() {
  const { api } = useServices();
  return useQuery({
    queryKey: keys.voice,
    queryFn: api.getVoice,
    refetchInterval: (query) => (query.state.data?.status === "processing" ? 10_000 : false),
  });
}

/** Uploads a recording (consent is sent with it) or deletes the voice; refreshes voice and me. */
export function useVoiceChange() {
  const { api } = useServices();
  const client = useQueryClient();
  const refresh = () => {
    void client.invalidateQueries({ queryKey: keys.voice });
    void client.invalidateQueries({ queryKey: keys.me });
  };
  const upload = useMutation({
    mutationFn: (audio: Blob) => api.uploadVoice(audio),
    onSuccess: (voice) => {
      client.setQueryData(keys.voice, voice);
      refresh();
    },
  });
  const remove = useMutation({
    mutationFn: () => api.deleteVoice(),
    onSuccess: () => {
      client.setQueryData(keys.voice, null);
      refresh();
    },
  });
  return { upload, remove };
}
