import type { FeatureName, Features } from "@samesay/contracts";
import type { AdminStore } from "../../data/admin-store.js";
import type { FeatureStore } from "../../data/feature-store.js";
import type { Logger } from "../../lib/logger.js";

/**
 * What admins can do: flip kill switches, read usage and read the audit log. Every action writes
 * its audit row first; if that write fails the action doesn't happen (503). Who counts as an
 * admin is decided before this, by the route.
 */
export function createAdmin({
  store,
  features,
  onSwitched = () => undefined,
  logger,
}: {
  store: Pick<AdminStore, "audit" | "recentAudit" | "usage">;
  features: FeatureStore;
  /** Runs after a switch flips (drops this server's cached switches). */
  onSwitched?: () => void;
  logger: Logger;
}) {
  return {
    async setFeature(adminId: string, name: FeatureName, enabled: boolean): Promise<Features> {
      await store.audit({ adminId, action: "feature.set", target: name, details: { enabled } });
      await features.set(name, enabled, adminId);
      onSwitched();
      logger.info("feature switched", { adminId, feature: name, enabled });
      return features.all();
    },

    async usage(adminId: string, days: number) {
      await store.audit({ adminId, action: "usage.read", target: null, details: { days } });
      return store.usage(days);
    },

    async audit(adminId: string, limit: number) {
      await store.audit({ adminId, action: "audit.read", target: null, details: { limit } });
      return store.recentAudit(limit);
    },
  };
}

export type Admin = ReturnType<typeof createAdmin>;
