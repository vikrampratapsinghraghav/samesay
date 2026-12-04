import { callStateSchema } from "@samesay/contracts";
import { z } from "zod";
import { check, dbDate, parseRows, parseValue } from "./postgrest.js";
import { StoreRefusal } from "./store-refusal.js";
import type { SupabaseAdmin } from "./supabase-client.js";

const summarySchema = z
  .object({
    conversation_id: z.uuid(),
    other_id: z.uuid(),
    other_name: z.string(),
    other_username: z.string(),
    other_lang: z.string(),
    other_last_seen_at: dbDate.nullable(),
    last_message_id: z.uuid().nullable(),
    last_sender_id: z.uuid().nullable(),
    last_body: z.string().nullable(),
    last_translation: z.string().nullable(),
    last_call_type: z.enum(["audio", "video"]).nullable(),
    last_call_state: callStateSchema.nullable(),
    last_call_caller_id: z.uuid().nullable(),
    last_at: dbDate,
    unread: z.number().int().nonnegative(),
    other_delivered_at: dbDate.nullable(),
    other_read_at: dbDate.nullable(),
  })
  .transform((r) => ({
    conversationId: r.conversation_id,
    other: {
      id: r.other_id,
      name: r.other_name,
      username: r.other_username,
      lang: r.other_lang,
      lastSeenAt: r.other_last_seen_at,
    },
    lastMessage:
      r.last_message_id && r.last_sender_id && r.last_body !== null
        ? {
            id: r.last_message_id,
            senderId: r.last_sender_id,
            body: r.last_body,
            translation: r.last_translation,
          }
        : null,
    lastCall:
      r.last_call_type && r.last_call_state && r.last_call_caller_id
        ? { type: r.last_call_type, state: r.last_call_state, callerId: r.last_call_caller_id }
        : null,
    lastAt: r.last_at,
    unread: r.unread,
    otherDeliveredAt: r.other_delivered_at,
    otherReadAt: r.other_read_at,
  }));

/** One row of a person's chat list. */
export type ConversationSummary = z.output<typeof summarySchema>;

export interface ConversationStore {
  /** The chat between two people, created on first use (one per pair, see open_conversation()). */
  open(userId: string, otherId: string): Promise<string>;
  /** The other person in a chat, or null when `userId` isn't in it (or it doesn't exist). */
  otherMember(conversationId: string, userId: string): Promise<string | null>;
  /** A person's chats, newest activity first. */
  list(userId: string): Promise<ConversationSummary[]>;
  /** Moves a person's delivered (or read) mark forward to `at`; never backward. */
  markSeen(
    conversationId: string,
    userId: string,
    kind: "delivered" | "read",
    at: Date,
  ): Promise<void>;
}

const memberRow = z.object({ user_id: z.uuid() });

export function createSupabaseConversationStore(db: SupabaseAdmin): ConversationStore {
  return {
    async open(userId, otherId) {
      const result = await db.rpc("open_conversation", { p_user: userId, p_other: otherId });
      if (result.error?.message === "BLOCKED") throw new StoreRefusal("BLOCKED");
      return parseValue(z.uuid(), result);
    },

    async otherMember(conversationId, userId) {
      const ids = parseRows(
        memberRow,
        await db
          .from("conversation_members")
          .select("user_id")
          .eq("conversation_id", conversationId),
      ).map((m) => m.user_id);
      if (!ids.includes(userId)) return null;
      return ids.find((id) => id !== userId) ?? null;
    },

    async list(userId) {
      return parseRows(summarySchema, await db.rpc("my_conversations", { p_user: userId }));
    },

    async markSeen(conversationId, userId, kind, at) {
      const iso = at.toISOString();
      const column = kind === "read" ? "last_read_at" : "last_delivered_at";
      const update =
        kind === "read"
          ? { last_read_at: iso, last_delivered_at: iso }
          : { last_delivered_at: iso };
      // Only forward: a late "delivered" after a "read" must not move the mark back.
      const { error } = await db
        .from("conversation_members")
        .update(update)
        .eq("conversation_id", conversationId)
        .eq("user_id", userId)
        .or(`${column}.is.null,${column}.lt.${iso}`);
      check(error);
    },
  };
}
