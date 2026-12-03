import { describe, expect, it } from "vitest";
import { createPresence } from "./presence.js";

const T0 = new Date("2026-12-03T10:00:00Z");

function setup(touch: (id: string) => Promise<void> = () => Promise.resolve()) {
  let clock = T0;
  const touched: string[] = [];
  const warnings: Record<string, unknown>[] = [];
  const seen = createPresence({
    profiles: {
      touchLastSeen: (id) => {
        touched.push(id);
        return touch(id);
      },
    },
    now: () => clock,
    logger: {
      debug: () => undefined,
      info: () => undefined,
      warn: (_msg, fields) => warnings.push(fields ?? {}),
      error: () => undefined,
    },
  });
  const tick = (ms: number) => {
    clock = new Date(clock.getTime() + ms);
  };
  return { seen, touched, warnings, tick };
}

describe("createPresence", () => {
  it("records a person as seen", () => {
    const { seen, touched } = setup();
    seen("a");
    expect(touched).toEqual(["a"]);
  });

  it("writes at most once a minute per person", () => {
    const { seen, touched, tick } = setup();
    seen("a");
    tick(30_000);
    seen("a");
    seen("b");
    tick(31_000);
    seen("a");
    expect(touched).toEqual(["a", "b", "a"]);
  });

  it("never throws or rejects when the store fails; it logs a warning with the id only", async () => {
    const { seen, warnings } = setup(() => Promise.reject(new Error("db down")));
    expect(() => {
      seen("a");
    }).not.toThrow();
    await new Promise((r) => setTimeout(r, 0));
    expect(warnings).toEqual([{ userId: "a", error: "db down" }]);
  });

  it("forgets people it hasn't seen for a while, so memory stays small", () => {
    const { seen, touched, tick } = setup();
    for (let i = 0; i < 5; i++) seen(`p${String(i)}`);
    tick(61_000);
    seen("p0");
    expect(touched.filter((id) => id === "p0")).toHaveLength(2);
  });
});
