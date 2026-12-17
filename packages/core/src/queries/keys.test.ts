import { describe, expect, it } from "vitest";
import { keys } from "./keys.ts";

describe("keys", () => {
  it("gives each thing its own cache key", () => {
    expect(keys.timeline("c1")).toEqual(["timeline", "c1"]);
    expect(keys.call("x")).toEqual(["call", "x"]);
    expect(keys.person("a")).not.toEqual(keys.personByPhone("a"));
    expect(keys.ticks("c1")[0]).toBe("ticks");
  });
});
