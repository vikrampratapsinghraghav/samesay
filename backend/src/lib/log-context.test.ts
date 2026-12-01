import { describe, expect, it } from "vitest";
import { addLogContext, logContext, withLogContext } from "./log-context.js";

describe("log context", () => {
  it("fields set for a piece of work are seen inside it, even across awaits", async () => {
    await withLogContext({ requestId: "r1" }, async () => {
      await Promise.resolve();
      addLogContext({ userId: "u1" });
      await new Promise((r) => setTimeout(r, 1));
      expect(logContext()).toEqual({ requestId: "r1", userId: "u1" });
    });
  });

  it("two pieces of work at once don't see each other's fields", async () => {
    const seen: unknown[] = [];
    await Promise.all(
      ["a", "b"].map((id) =>
        withLogContext({ requestId: id }, async () => {
          await new Promise((r) => setTimeout(r, id === "a" ? 5 : 1));
          seen.push(logContext()["requestId"]);
        }),
      ),
    );
    expect(seen.sort()).toEqual(["a", "b"]);
  });

  it("outside any context there are no fields, and adding is a no-op", () => {
    addLogContext({ userId: "u1" });
    expect(logContext()).toEqual({});
  });
});
