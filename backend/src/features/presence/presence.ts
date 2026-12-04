import type { ProfileStore } from "../../data/profile-store.js";
import type { Logger } from "../../lib/logger.js";

/** A person's last-seen time is written at most this often (the database also refuses sooner). */
const EVERY_MS = 60_000;

/**
 * Records that a person used the app (`profiles.last_seen_at`), at most once a minute per person
 * per server. Fire and forget: it never throws, rejects or holds up the request; a failed write
 * is a warning.
 */
export function createPresence({
  profiles,
  now,
  logger,
}: {
  profiles: Pick<ProfileStore, "touchLastSeen">;
  now: () => Date;
  logger: Logger;
}) {
  const lastWrite = new Map<string, number>();

  // Drops entries older than the window, so the map only holds people active in the last minute.
  const forgetOld = (at: number) => {
    for (const [id, when] of lastWrite) {
      if (at - when >= EVERY_MS) lastWrite.delete(id);
    }
  };

  return (userId: string): void => {
    const at = now().getTime();
    const previous = lastWrite.get(userId);
    if (previous !== undefined && at - previous < EVERY_MS) return;
    forgetOld(at);
    lastWrite.set(userId, at);
    profiles.touchLastSeen(userId).catch((err: unknown) => {
      logger.warn("last seen not recorded", {
        userId,
        error: err instanceof Error ? err.message : String(err),
      });
    });
  };
}
