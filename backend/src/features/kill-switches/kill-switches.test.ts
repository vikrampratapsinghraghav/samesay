import type { Features } from "@samesay/contracts";
import { describe, expect, it } from "vitest";
import { ServiceUnavailableError } from "../../errors/app-error.js";
import { createKillSwitches } from "./kill-switches.js";

const ALL_ON: Features = { calls: true, translation: true, voiceCloning: true };

function setup(read: () => Promise<Features> = () => Promise.resolve(ALL_ON)) {
  let clock = new Date("2026-12-03T10:00:00Z");
  let reads = 0;
  const switches = createKillSwitches({
    store: {
      all: () => {
        reads++;
        return read();
      },
    },
    now: () => clock,
  });
  return {
    switches,
    reads: () => reads,
    tick: (ms: number) => {
      clock = new Date(clock.getTime() + ms);
    },
  };
}

describe("kill switches", () => {
  it("says which features are on", async () => {
    const { switches } = setup(() => Promise.resolve({ ...ALL_ON, calls: false }));
    await expect(switches.current()).resolves.toEqual({ ...ALL_ON, calls: false });
    await expect(switches.isOn("calls")).resolves.toBe(false);
    await expect(switches.isOn("translation")).resolves.toBe(true);
  });

  it("reads the database at most once per 15 seconds", async () => {
    const { switches, reads, tick } = setup();
    await switches.current();
    tick(14_000);
    await switches.isOn("calls");
    expect(reads()).toBe(1);
    tick(2_000);
    await switches.current();
    expect(reads()).toBe(2);
  });

  it("a failed read is 503, never a guess, and isn't cached", async () => {
    let fail = true;
    const { switches, reads } = setup(() =>
      fail ? Promise.reject(new Error("db down")) : Promise.resolve(ALL_ON),
    );
    await expect(switches.current()).rejects.toThrow(ServiceUnavailableError);
    fail = false;
    await expect(switches.isOn("calls")).resolves.toBe(true);
    expect(reads()).toBe(2);
  });

  it("forget() makes the next read fresh (after an admin flips a switch)", async () => {
    const { switches, reads } = setup();
    await switches.current();
    switches.forget();
    await switches.current();
    expect(reads()).toBe(2);
  });
});
