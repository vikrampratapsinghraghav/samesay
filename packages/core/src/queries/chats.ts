/** Chats: the chat list, one chat's timeline, sending, ticks and typing. */
import type { PublicMessage, TimelineItem } from "@samesay/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { MemberUpdate } from "../api/live-events.ts";
import { useServices } from "./provider.tsx";
import { keys } from "./keys.ts";

/** A message the app is still sending, or failed to send (kept with its clientId to resend). */
export type LocalMessage = PublicMessage & { local?: "sending" | "unsent" };

export function useConversations() {
  const { api } = useServices();
  return useQuery({ queryKey: keys.conversations, queryFn: api.listConversations });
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

const USERNAME = /^[a-z0-9_]{3,30}$/;

/** Someone by exact username (there's no search API); only asks once the text is a valid username. */
export function usePerson(username: string) {
  const { api } = useServices();
  return useQuery({
    queryKey: keys.person(username),
    queryFn: () => api.getPerson(username),
    enabled: USERNAME.test(username),
    retry: false,
  });
}

/** Someone by full phone number; only asks once the search box holds a whole number. */
export function usePersonByPhone(e164: string | null) {
  const { api } = useServices();
  return useQuery({
    queryKey: keys.personByPhone(e164 ?? ""),
    queryFn: () => api.findPersonByPhone(e164 ?? ""),
    enabled: e164 !== null,
    retry: false,
  });
}

/** At least 3 characters and a letter: what the server will search (never a phone number). */
export const isSearchable = (query: string): boolean => {
  const q = query.trim();
  return q.length >= 3 && q.length <= 40 && /\p{L}/u.test(q);
};

/** People by name or username; only asks once the text is searchable. Debounce before calling. */
export function usePeopleSearch(query: string) {
  const { api } = useServices();
  const q = query.trim();
  return useQuery({
    queryKey: keys.peopleSearch(q.toLowerCase()),
    queryFn: () => api.searchPeople(q),
    enabled: isSearchable(q),
    retry: false,
    staleTime: 60_000,
  });
}

/** Opens (or finds) your chat with someone and returns its id. */
export function useOpenConversation() {
  const { api } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (username: string) => api.openConversation(username),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.conversations });
    },
  });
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
