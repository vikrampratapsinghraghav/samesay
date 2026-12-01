import { z } from "zod";
import { ConflictError, ServiceUnavailableError } from "../errors/app-error.js";
import type { SupabaseAdmin } from "./supabase-client.js";

/** Keep the 5 most recent phones per person; older ones stop ringing. */
const MAX_DEVICES = 5;

const deviceRowSchema = z
  .object({
    token: z.string(),
    user_id: z.uuid(),
    device_id: z.string(),
    platform: z.enum(["ios", "android"]),
    kind: z.enum(["voip", "fcm"]),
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
   * Saves this install's token for the person. A token registered to another account moves only
   * when the same install (device id) asks, e.g. a new sign-in on that phone; otherwise 409.
   */
  register(device: DeviceToken): Promise<void>;
  /** Forgets one of the person's own tokens (sign-out). */
  remove(userId: string, token: string): Promise<void>;
  /** The person's phones, newest first. */
  forUser(userId: string): Promise<DeviceToken[]>;
  /** Forgets a token Apple or Google said is no longer valid. */
  drop(token: string): Promise<void>;
}

function check(error: { message: string } | null): void {
  if (error) throw new ServiceUnavailableError(undefined, { cause: error });
}

export function createSupabaseDeviceStore(db: SupabaseAdmin): DeviceStore {
  const table = () => db.from("device_tokens");
  return {
    async register(d) {
      const owner = await table().select("user_id, device_id").eq("token", d.token).limit(1);
      check(owner.error);
      const owners = z
        .array(z.object({ user_id: z.string(), device_id: z.string() }))
        .safeParse(owner.data);
      if (!owners.success) throw new ServiceUnavailableError(undefined, { cause: owners.error });
      const current = owners.data[0];
      if (current && current.user_id !== d.userId && current.device_id !== d.deviceId) {
        throw new ConflictError("This phone is registered to another account");
      }
      // A new token for the same install replaces the old one.
      check(
        (
          await table()
            .delete()
            .eq("user_id", d.userId)
            .eq("device_id", d.deviceId)
            .neq("token", d.token)
        ).error,
      );
      check(
        (
          await table().upsert(
            {
              token: d.token,
              user_id: d.userId,
              device_id: d.deviceId,
              platform: d.platform,
              kind: d.kind,
              environment: d.environment,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "token" },
          )
        ).error,
      );
      const extra = (await this.forUser(d.userId)).slice(MAX_DEVICES).map((x) => x.token);
      if (extra.length) check((await table().delete().in("token", extra)).error);
    },

    async remove(userId, token) {
      check((await table().delete().eq("user_id", userId).eq("token", token)).error);
    },

    async forUser(userId) {
      const { data, error } = await table()
        .select("*")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false });
      check(error);
      const parsed = z.array(deviceRowSchema).safeParse(data);
      if (!parsed.success) throw new ServiceUnavailableError(undefined, { cause: parsed.error });
      return parsed.data;
    },

    async drop(token) {
      check((await table().delete().eq("token", token)).error);
    },
  };
}
