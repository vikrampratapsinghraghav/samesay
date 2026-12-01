import { z } from "zod";
import { ServiceUnavailableError } from "../errors/app-error.js";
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
  /** Someone by exact username (lowercase), or null. Never a phone number or voice id. */
  findByUsername(username: string): Promise<Person | null>;
}

export interface Person {
  id: string;
  name: string;
  username: string;
  lang: string;
}

const nameRows = z.array(z.object({ display_name: z.string() }));
const personRows = z.array(
  z.object({ id: z.uuid(), display_name: z.string(), username: z.string(), lang: z.string() }),
);
const languageRows = z.array(
  z.object({
    id: z.string(),
    lang: z.string(),
    voice_id: z.string().nullable(),
    is_guest: z.boolean(),
  }),
);

export function createSupabaseProfileStore(db: SupabaseAdmin): ProfileStore {
  return {
    async displayName(userId) {
      const { data, error } = await db
        .from("profiles")
        .select("display_name")
        .eq("id", userId)
        .limit(1);
      if (error) throw new ServiceUnavailableError(undefined, { cause: error });
      const parsed = nameRows.safeParse(data);
      if (!parsed.success) throw new ServiceUnavailableError(undefined, { cause: parsed.error });
      return parsed.data[0]?.display_name ?? null;
    },

    async languages(userIds) {
      const { data, error } = await db
        .from("profiles")
        .select("id, lang, voice_id, is_guest")
        .in("id", [...userIds]);
      if (error) throw new ServiceUnavailableError(undefined, { cause: error });
      const parsed = languageRows.safeParse(data);
      if (!parsed.success) throw new ServiceUnavailableError(undefined, { cause: parsed.error });
      return parsed.data.map((r) => ({
        userId: r.id,
        lang: r.lang,
        voiceId: r.voice_id,
        isGuest: r.is_guest,
      }));
    },

    async translatedSecondsToday(userId) {
      const { data, error } = await db.rpc("translated_seconds_today", { p_user: userId });
      if (error) throw new ServiceUnavailableError(undefined, { cause: error });
      const parsed = z.number().int().nonnegative().safeParse(data);
      if (!parsed.success) throw new ServiceUnavailableError(undefined, { cause: parsed.error });
      return parsed.data;
    },

    async findByUsername(username) {
      const { data, error } = await db
        .from("profiles")
        .select("id, display_name, username, lang")
        .eq("username", username.toLowerCase())
        .limit(1);
      if (error) throw new ServiceUnavailableError(undefined, { cause: error });
      const parsed = personRows.safeParse(data);
      if (!parsed.success) throw new ServiceUnavailableError(undefined, { cause: parsed.error });
      const row = parsed.data[0];
      return row
        ? { id: row.id, name: row.display_name, username: row.username, lang: row.lang }
        : null;
    },
  };
}
