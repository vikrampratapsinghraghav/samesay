import { z } from "zod";
import { parseRows, parseValue } from "./postgrest.js";
import type { SupabaseAdmin } from "./supabase-client.js";

export interface CallPerson {
  userId: string;
  lang: string;
  voiceId: string | null;
  isGuest: boolean;
}

export interface ProfileStore {
  /** The name shown on the other person's ringing screen; null when there's no profile. */
  displayName(userId: string): Promise<string | null>;
  /** Language, cloned voice and guest flag of the people in a call (server only). */
  languages(userIds: readonly string[]): Promise<CallPerson[]>;
  /** Seconds of translated calls since midnight UTC (finished, plus any still going). */
  translatedSecondsToday(userId: string): Promise<number>;
  /** Several people by id, for lists (call history). Never a phone number or voice id. */
  people(ids: readonly string[]): Promise<Person[]>;
  /** Someone by exact username (lowercase), or null. Never a phone number or voice id. */
  findByUsername(username: string): Promise<Person | null>;
}

export interface Person {
  id: string;
  name: string;
  username: string;
  lang: string;
}

const nameRow = z.object({ display_name: z.string() });
const personRow = z.object({
  id: z.uuid(),
  display_name: z.string(),
  username: z.string(),
  lang: z.string(),
});
const languageRow = z.object({
  id: z.string(),
  lang: z.string(),
  voice_id: z.string().nullable(),
  is_guest: z.boolean(),
});

export function createSupabaseProfileStore(db: SupabaseAdmin): ProfileStore {
  return {
    async displayName(userId) {
      const rows = parseRows(
        nameRow,
        await db.from("profiles").select("display_name").eq("id", userId).limit(1),
      );
      return rows[0]?.display_name ?? null;
    },

    async languages(userIds) {
      const rows = parseRows(
        languageRow,
        await db
          .from("profiles")
          .select("id, lang, voice_id, is_guest")
          .in("id", [...userIds]),
      );
      return rows.map((r) => ({
        userId: r.id,
        lang: r.lang,
        voiceId: r.voice_id,
        isGuest: r.is_guest,
      }));
    },

    async translatedSecondsToday(userId) {
      return parseValue(
        z.number().int().nonnegative(),
        await db.rpc("translated_seconds_today", { p_user: userId }),
      );
    },

    async people(ids) {
      if (ids.length === 0) return [];
      const rows = parseRows(
        personRow,
        await db
          .from("profiles")
          .select("id, display_name, username, lang")
          .in("id", [...ids]),
      );
      return rows.map((r) => ({
        id: r.id,
        name: r.display_name,
        username: r.username,
        lang: r.lang,
      }));
    },

    async findByUsername(username) {
      const row = parseRows(
        personRow,
        await db
          .from("profiles")
          .select("id, display_name, username, lang")
          .eq("username", username.toLowerCase())
          .limit(1),
      )[0];
      return row
        ? { id: row.id, name: row.display_name, username: row.username, lang: row.lang }
        : null;
    },
  };
}
