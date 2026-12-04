import { z } from "zod";
import { check, parseRows } from "./postgrest.js";
import { StoreRefusal } from "./store-refusal.js";
import type { SupabaseAdmin } from "./supabase-client.js";

const deviceRowSchema = z
  .object({
    token: z.string(),
    user_id: z.uuid(),
    device_id: z.string(),
    platform: z.enum(["ios", "android"]),
    kind: z.enum(["voip", "apns", "fcm"]),
    environment: z.enum(["sandbox", "production"]),
    updated_at: z.string(),
  })
  .transform((r) => ({
    token: r.token,
    userId: r.user_id,
    deviceId: r.device_id,
    platform: r.platform,
    kind: r.kind,
    environment: r.environment,
  }));

/** A phone that can be rung: one app install's push token. */
export type DeviceToken = z.output<typeof deviceRowSchema>;

export interface DeviceStore {
  /**
   * Saves this install's token for the person, in one transaction (`register_device()`): a token
   * registered to another account moves only when the same install (device id) asks, e.g. a new
   * sign-in on that phone, otherwise it refuses (TOKEN_TAKEN); a new token replaces the install's old one; each
   * person keeps their 5 most recent phones. A deleted account is refused (NO_PROFILE).
   */
  register(device: DeviceToken): Promise<void>;
  /** Forgets one of the person's own tokens (sign-out). */
  remove(userId: string, token: string): Promise<void>;
  /** The person's phones, newest first. */
  forUser(userId: string): Promise<DeviceToken[]>;
  /** Forgets a token Apple or Google said is no longer valid. */
  drop(token: string): Promise<void>;
}

export function createSupabaseDeviceStore(db: SupabaseAdmin): DeviceStore {
  const table = () => db.from("device_tokens");
  return {
    async register(d) {
      const { error } = await db.rpc("register_device", {
        p_user: d.userId,
        p_token: d.token,
        p_device_id: d.deviceId,
        p_platform: d.platform,
        p_kind: d.kind,
        p_environment: d.environment,
      });
      if (error?.message === "TOKEN_TAKEN" || error?.message === "NO_PROFILE") {
        throw new StoreRefusal(error.message);
      }
      check(error);
    },

    async remove(userId, token) {
      check((await table().delete().eq("user_id", userId).eq("token", token)).error);
    },

    async forUser(userId) {
      return parseRows(
        deviceRowSchema,
        await table().select("*").eq("user_id", userId).order("updated_at", { ascending: false }),
      );
    },

    async drop(token) {
      check((await table().delete().eq("token", token)).error);
    },
  };
}
