import {
  checkResultSchema,
  type CheckResult,
  type DependencyProbe,
  type ReadinessReport,
} from "../domain/readiness.js";
import { TimeoutError, withTimeout } from "../lib/timeout.js";

/** Never passes probe error messages through: they can contain hosts or credentials. */
async function runProbe(probe: DependencyProbe, timeoutMs: number): Promise<CheckResult> {
  try {
    const parsed = checkResultSchema.safeParse(await withTimeout(probe.check(), timeoutMs));
    return parsed.success ? parsed.data : { ok: false, detail: "invalid result" };
  } catch (err) {
    return { ok: false, detail: err instanceof TimeoutError ? "timeout" : "error" };
  }
}

/** Ready only when there is at least one probe and every probe explicitly reports ok. */
export async function checkReadiness(
  probes: readonly DependencyProbe[],
  timeoutMs: number,
): Promise<ReadinessReport> {
  const results = await Promise.all(
    probes.map(async (p) => [p.name, await runProbe(p, timeoutMs)] as const),
  );
  const ready = results.length > 0 && results.every(([, r]) => r.ok);
  return { status: ready ? "ready" : "not_ready", checks: Object.fromEntries(results) };
}
