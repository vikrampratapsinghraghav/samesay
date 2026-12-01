import {
  checkResultSchema,
  type CheckResult,
  type DependencyProbe,
  type ReadinessReport,
} from "../../domain/readiness.js";
import { TimeoutError, withTimeout } from "../../lib/timeout.js";

/** Never passes probe error messages through: they can contain hosts or credentials. */
async function runProbe(probe: DependencyProbe, timeoutMs: number): Promise<CheckResult> {
  try {
    const parsed = checkResultSchema.safeParse(await withTimeout(probe.check(), timeoutMs));
    return parsed.success ? parsed.data : { ok: false, detail: "invalid result" };
  } catch (err) {
    return { ok: false, detail: err instanceof TimeoutError ? "timeout" : "error" };
  }
}

function assertUniqueNames(probes: readonly DependencyProbe[]) {
  const seen = new Set<string>();
  for (const { name } of probes) {
    if (seen.has(name)) throw new Error(`Duplicate readiness probe: ${name}`);
    seen.add(name);
  }
}

/**
 * Builds the readiness check; throws at startup on duplicate probe names (the report is keyed by name).
 * Ready only when there is at least one probe and every probe explicitly reports ok.
 */
export function createReadinessCheck(probes: readonly DependencyProbe[], timeoutMs: number) {
  assertUniqueNames(probes);
  return async (): Promise<ReadinessReport> => {
    const results = await Promise.all(
      probes.map(async (p) => [p.name, await runProbe(p, timeoutMs)] as const),
    );
    const ready = results.length > 0 && results.every(([, r]) => r.ok);
    return { status: ready ? "ready" : "not_ready", checks: Object.fromEntries(results) };
  };
}
