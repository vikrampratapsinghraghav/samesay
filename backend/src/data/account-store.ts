import { z } from "zod";
import { check, dbDate, parseRows } from "./postgrest.js";
import { StoreRefusal } from "./store-refusal.js";
import type { SupabaseAdmin } from "./supabase-client.js";

const accountRow = z
  .object({
    id: z.uuid(),
    display_name: z.string(),
    username: z.string(),
    lang: z.string(),
    is_guest: z.boolean(),
    has_voice: z.boolean(),
    phone: z.string().nullable(),
    username_changed_at: dbDate.nullable(),
  })
  .transform((r) => ({
    id: r.id,
    name: r.display_name,
    username: r.username,
    lang: r.lang,
    isGuest: r.is_guest,
    hasVoice: r.has_voice,
    phone: r.phone,
    usernameChangedAt: r.username_changed_at,
  }));

/** Your own profile: only ever returned to you. */
export type Account = z.output<typeof accountRow>;

export interface AccountStore {
  /** Your profile with phone number and flags (`my_profile()`), or null without one. */
  me(userId: string): Promise<Account | null>;
  /** Saves a new display name and/or language. */
  update(userId: string, changes: { name?: string; lang?: string }): Promise<void>;
  /** Who has this exact (lowercase) username, or null. */
  usernameOwner(username: string): Promise<string | null>;
  /**
   * Changes the username in one locked step (`set_username()`). Refuses (`StoreRefusal`)
   * USERNAME_TAKEN, TOO_SOON (changed in the last 30 days), USERNAME_INVALID or NO_PROFILE.
   */
  setUsername(userId: string, username: string): Promise<void>;
  /**
   * Deletes the account in one transaction (`delete_account()`): the messages they sent, push
   * tokens and the auth user go; the profile stays blank as "Deleted account". A repeat does nothing.
   */
  remove(userId: string): Promise<void>;
}

const usernameRefusal = z.enum(["USERNAME_TAKEN", "TOO_SOON", "USERNAME_INVALID", "NO_PROFILE"]);

export function createSupabaseAccountStore(db: SupabaseAdmin): AccountStore {
  return {
    async me(userId) {
      return parseRows(accountRow, await db.rpc("my_profile", { p_user: userId }))[0] ?? null;
    },

    async update(userId, { name, lang }) {
      const { error } = await db
        .from("profiles")
        .update({
          ...(name !== undefined ? { display_name: name } : {}),
          ...(lang !== undefined ? { lang } : {}),
        })
        .eq("id", userId)
        .is("deleted_at", null);
      check(error);
    },

    async usernameOwner(username) {
      const rows = parseRows(
        z.object({ id: z.uuid() }),
        await db.from("profiles").select("id").eq("username", username).limit(1),
      );
      return rows[0]?.id ?? null;
    },

    async setUsername(userId, username) {
      const { error } = await db.rpc("set_username", { p_user: userId, p_username: username });
      const refusal = usernameRefusal.safeParse(error?.message);
      if (refusal.success) throw new StoreRefusal(refusal.data);
      check(error);
    },

    async remove(userId) {
      const { error } = await db.rpc("delete_account", { p_user: userId });
      check(error);
    },
  };
}
