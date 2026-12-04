import { z } from "zod";
import { ServiceUnavailableError } from "../errors/app-error.js";
import { dbDate, parseRows, parseValue } from "./postgrest.js";
import { StoreRefusal } from "./store-refusal.js";
import type { SupabaseAdmin } from "./supabase-client.js";

const STATUSES = ["pending", "done", "failed", "none"] as const;
type TranslationStatus = (typeof STATUSES)[number];

const messageRowSchema = z
  .object({
    id: z.uuid(),
    conversation_id: z.uuid(),
    sender_id: z.uuid(),
    client_id: z.uuid(),
    body: z.string(),
    lang: z.string(),
    translation: z.string().nullable(),
    translation_lang: z.string().nullable(),
    translation_status: z.enum(STATUSES),
    created_at: dbDate,
  })
  .transform((r) => ({
    id: r.id,
    conversationId: r.conversation_id,
    senderId: r.sender_id,
    clientId: r.client_id,
    body: r.body,
    lang: r.lang,
    translation: r.translation,
    translationLang: r.translation_lang,
    translationStatus: r.translation_status,
    createdAt: r.created_at,
  }));

/** A message as stored in the `messages` table. */
export type StoredMessage = z.output<typeof messageRowSchema>;

interface NewMessage {
  conversationId: string;
  senderId: string;
  clientId: string;
  body: string;
  lang: string;
  translationStatus: "pending" | "none";
}

export interface MessageStore {
  /**
   * Saves a message; the same sender and client id again returns the first one (`created: false`).
   * Refuses BLOCKED when either person blocked the other, or the other account is deleted.
   */
  insert(message: NewMessage): Promise<{ message: StoredMessage; created: boolean }>;
  /** One message by id, or null. */
  find(id: string): Promise<StoredMessage | null>;
  /** The message a sender saved under this client id in this chat, or null. */
  findByClient(
    conversationId: string,
    senderId: string,
    clientId: string,
  ): Promise<StoredMessage | null>;
  /** Messages pending since before `before` become `failed` (`fail_stale_translations()`). */
  failStale(before: Date): Promise<number>;
  /** Moves a `failed` message back to `pending` for another try; null when it wasn't failed. */
  retry(id: string): Promise<StoredMessage | null>;
  /** Records the translation outcome of a message still pending. */
  setTranslation(
    id: string,
    outcome:
      | { status: "done"; translation: string; translationLang: string }
      | { status: Exclude<TranslationStatus, "done" | "pending"> },
  ): Promise<StoredMessage | null>;
  /**
   * A page of a chat's messages: newest first before `before` (or now), or oldest first after
   * `after` (catching up after a reconnect).
   */
  page(
    conversationId: string,
    cursor: { before?: Date; after?: Date; limit: number },
  ): Promise<StoredMessage[]>;
}

export function createSupabaseMessageStore(db: SupabaseAdmin): MessageStore {
  const table = () => db.from("messages");
  return {
    async insert(m) {
      const result = await table()
        .upsert(
          {
            conversation_id: m.conversationId,
            sender_id: m.senderId,
            client_id: m.clientId,
            body: m.body,
            lang: m.lang,
            translation_status: m.translationStatus,
          },
          { onConflict: "conversation_id,sender_id,client_id", ignoreDuplicates: true },
        )
        .select("*");
      if (result.error?.message === "BLOCKED") throw new StoreRefusal("BLOCKED");
      const inserted = parseRows(messageRowSchema, result)[0];
      if (inserted) return { message: inserted, created: true };
      // Already there: a resend of the same message.
      const existing = await this.findByClient(m.conversationId, m.senderId, m.clientId);
      if (!existing) throw new ServiceUnavailableError();
      return { message: existing, created: false };
    },

    async find(id) {
      return (
        parseRows(messageRowSchema, await table().select("*").eq("id", id).limit(1))[0] ?? null
      );
    },

    async failStale(before) {
      return parseValue(
        z.number().int().nonnegative(),
        await db.rpc("fail_stale_translations", { p_before: before.toISOString() }),
      );
    },

    async retry(id) {
      return (
        parseRows(
          messageRowSchema,
          await table()
            .update({ translation_status: "pending" })
            .eq("id", id)
            .eq("translation_status", "failed")
            .select("*"),
        )[0] ?? null
      );
    },

    async findByClient(conversationId, senderId, clientId) {
      const rows = parseRows(
        messageRowSchema,
        await table()
          .select("*")
          .eq("conversation_id", conversationId)
          .eq("sender_id", senderId)
          .eq("client_id", clientId)
          .limit(1),
      );
      return rows[0] ?? null;
    },

    async setTranslation(id, outcome) {
      const update =
        outcome.status === "done"
          ? {
              translation_status: "done",
              translation: outcome.translation,
              translation_lang: outcome.translationLang,
            }
          : { translation_status: outcome.status };
      return (
        parseRows(
          messageRowSchema,
          await table().update(update).eq("id", id).eq("translation_status", "pending").select("*"),
        )[0] ?? null
      );
    },

    async page(conversationId, { before, after, limit }) {
      let query = table().select("*").eq("conversation_id", conversationId);
      if (after) {
        query = query
          .gt("created_at", after.toISOString())
          .order("created_at", { ascending: true });
      } else {
        if (before) query = query.lt("created_at", before.toISOString());
        query = query.order("created_at", { ascending: false });
      }
      return parseRows(messageRowSchema, await query.limit(limit));
    },
  };
}
