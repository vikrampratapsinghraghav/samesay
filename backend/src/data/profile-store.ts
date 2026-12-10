import { z } from "zod";
import { check, dbDate, parseRows, parseValue } from "./postgrest.js";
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
  /** Someone by full phone number (E.164), or null. The phone itself is never returned. */
  findByPhone(e164: string): Promise<Person | null>;
  /**
   * People whose name or username starts with `query` (`search_people()`): never the viewer,
   * blocked either way, deleted, guest or placeholder accounts, and never matched by phone.
   */
  search(viewerId: string, query: string, limit: number): Promise<Person[]>;
  /** Records that someone was just seen (`touch_last_seen()`: writes at most once a minute). */
  touchLastSeen(userId: string): Promise<void>;
}

export interface Person {
  id: string;
  name: string;
  username: string;
  lang: string;
  /** When they last used the app; null if never or hidden (deleted account). */
  lastSeenAt: Date | null;
}

const nameRow = z.object({ display_name: z.string() });
const personRow = z
  .object({
    id: z.uuid(),
    display_name: z.string(),
    username: z.string(),
    lang: z.string(),
    last_seen_at: dbDate.nullable(),
  })
  .transform((r): Person => ({
    id: r.id,
    name: r.display_name,
    username: r.username,
    lang: r.lang,
    lastSeenAt: r.last_seen_at,
  }));
const PERSON_COLUMNS = "id, display_name, username, lang, last_seen_at";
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
      return parseRows(
        personRow,
        await db
          .from("profiles")
          .select(PERSON_COLUMNS)
          .in("id", [...ids]),
      );
    },

    async findByUsername(username) {
      const rows = parseRows(
        personRow,
        await db
          .from("profiles")
          .select(PERSON_COLUMNS)
          .eq("username", username.toLowerCase())
          .is("deleted_at", null)
          .limit(1),
      );
      return rows[0] ?? null;
    },

    async findByPhone(e164) {
      // auth.users keeps phones as digits without the "+".
      const id = parseValue(
        z.uuid().nullable(),
        await db.rpc("find_profile_by_phone", { p_phone: e164.replace(/^\+/, "") }),
      );
      if (!id) return null;
      const rows = parseRows(
        personRow,
        await db.from("profiles").select(PERSON_COLUMNS).eq("id", id).limit(1),
      );
      return rows[0] ?? null;
    },

    async search(viewerId, query, limit) {
      return parseRows(
        personRow,
        await db.rpc("search_people", { p_viewer: viewerId, p_query: query, p_limit: limit }),
      );
    },

    async touchLastSeen(userId) {
      check((await db.rpc("touch_last_seen", { p_user: userId })).error);
    },
  };
}
