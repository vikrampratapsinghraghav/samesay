import type { FeatureName, Features } from "@samesay/contracts";
import type { FeatureStore } from "../../data/feature-store.js";
import { ServiceUnavailableError } from "../../errors/app-error.js";
import { withTimeout } from "../../lib/timeout.js";

/** A flipped switch reaches every server within this long. */
const CACHE_MS = 15_000;
const READ_TIMEOUT_MS = 5_000;

/**
 * Which features are on (`feature_switches`), read at most once per 15 s per server. Deny when
 * unsure: a read that fails or times out is 503 and isn't cached, so the next request tries again.
 */
export function createKillSwitches({
  store,
  now,
}: {
  store: Pick<FeatureStore, "all">;
  now: () => Date;
}) {
  let cached: { features: Features; at: number } | null = null;

  async function current(): Promise<Features> {
    const at = now().getTime();
    if (cached && at - cached.at < CACHE_MS) return cached.features;
    try {
      const features = await withTimeout(store.all(), READ_TIMEOUT_MS);
      cached = { features, at };
      return features;
    } catch (err) {
      throw new ServiceUnavailableError(undefined, { cause: err });
    }
  }

  return {
    current,
    /** Rejects with 503 when the switches can't be read. */
    isOn: async (name: FeatureName): Promise<boolean> => (await current())[name],
    /** Drops the cached switches, so this server sees a flip at once. */
    forget: () => {
      cached = null;
    },
  };
}

export type KillSwitches = ReturnType<typeof createKillSwitches>;
