import { typingChannel } from "@samesay/contracts";
import type { RealtimePostgresChangesPayload, SupabaseClient } from "@supabase/supabase-js";
import type { LiveEvents } from "./live-events.ts";
import { callFromRow, memberFromRow, messageFromRow } from "./realtime-rows.ts";

type Row = Record<string, unknown>;

/** Live updates from Supabase Realtime; row-level security filters what each person gets. */
export function createSupabaseLiveEvents(
  supabase: SupabaseClient,
  myId: () => string | null,
): LiveEvents {
  const watch = (
    name: string,
    table: string,
    filter: string | undefined,
    onRow: (row: unknown) => void,
  ) => {
    const channel = supabase
      .channel(name)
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

  return {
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
