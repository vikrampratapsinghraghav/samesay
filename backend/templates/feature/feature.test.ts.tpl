import { describe, expect, it } from "vitest";
import { create__PASCAL__ } from "./__KEBAB__.js";

describe("create__PASCAL__", () => {
  const now = () => new Date("2026-01-01T00:00:00Z");

  it("handles a valid input", async () => {
    const run = create__PASCAL__({ now });
    expect(await run({ id: "a1" })).toEqual({ id: "a1", handledAt: "2026-01-01T00:00:00.000Z" });
  });
});
