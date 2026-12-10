import { PRESENCE_CHANNEL, typingChannel } from "@samesay/contracts";
import {
  REALTIME_SUBSCRIBE_STATES,
  type RealtimeChannel,
  type RealtimePostgresChangesPayload,
  type SupabaseClient,
} from "@supabase/supabase-js";
import type { LiveEvents } from "./live-events.ts";
import { callFromRow, memberFromRow, messageFromRow } from "./realtime-rows.ts";

type Row = Record<string, unknown>;

/** Live updates from Supabase Realtime; row-level security filters what each person gets. */
export function createSupabaseLiveEvents(
  supabase: SupabaseClient,
  myId: () => string | null,
): LiveEvents {
  // Supabase returns the existing channel for a repeated name, and adding a listener to an
  // already-subscribed channel throws. Table watches are private to this client, so each
  // one gets its own numbered name. (Broadcast and presence names stay shared on purpose.)
  let watches = 0;
  const watch = (
    name: string,
    table: string,
    filter: string | undefined,
    onRow: (row: unknown) => void,
  ) => {
    watches += 1;
    const channel = supabase
      .channel(`${name}#${String(watches)}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table, ...(filter ? { filter } : {}) },
        (payload: RealtimePostgresChangesPayload<Row>) => {
          onRow(payload.new);
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  };

  // One presence channel for the whole app, joined while anyone listens (key = my user id).
  const onlineListeners = new Set<(userIds: ReadonlySet<string>) => void>();
  let online: ReadonlySet<string> = new Set();
  let presence: RealtimeChannel | null = null;
  const joinPresence = (me: string) => {
    const channel = supabase.channel(PRESENCE_CHANNEL, { config: { presence: { key: me } } });
    channel
      .on("presence", { event: "sync" }, () => {
        online = new Set(Object.keys(channel.presenceState()));
        for (const listener of onlineListeners) listener(online);
      })
      .subscribe((status) => {
        if (status === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED)
          void channel.track({ at: new Date().toISOString() });
      });
    return channel;
  };

  return {
    onOnline: (listener) => {
      onlineListeners.add(listener);
      listener(online);
      const me = myId();
      if (!presence && me) presence = joinPresence(me);
      return () => {
        onlineListeners.delete(listener);
        if (onlineListeners.size === 0 && presence) {
          void supabase.removeChannel(presence);
          presence = null;
          online = new Set();
        }
      };
    },
    onMessages: (conversationId, listener) =>
      watch(
        `messages:${conversationId}`,
        "messages",
        `conversation_id=eq.${conversationId}`,
        (row) => {
          const message = messageFromRow(row);
          if (message) listener(message);
        },
      ),
    onMembers: (listener) =>
      watch("conversation_members", "conversation_members", undefined, (row) => {
        const update = memberFromRow(row);
        if (update) listener(update);
      }),
    onCalls: (listener) =>
      watch("calls", "calls", undefined, (row) => {
        const call = callFromRow(row);
        if (call) listener(call);
      }),
    typing: (conversationId, listener) => {
      const channel = supabase
        .channel(typingChannel(conversationId))
        .on("broadcast", { event: "typing" }, ({ payload }: { payload: unknown }) => {
          const userId = (payload as { userId?: unknown } | null)?.userId;
          if (typeof userId === "string" && userId !== myId()) listener(userId);
        })
        .subscribe();
      return {
        send: () => {
          const userId = myId();
          if (userId)
            void channel.send({ type: "broadcast", event: "typing", payload: { userId } });
        },
        stop: () => {
          void supabase.removeChannel(channel);
        },
      };
    },
  };
}
