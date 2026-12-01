import { describe, expect, it } from "vitest";
import { StoreRefusal } from "./store-refusal.js";

describe("store refusal", () => {
  it("carries the database's reason code, never user-facing words", () => {
    const refusal = new StoreRefusal("RING_LIMIT");
    expect(refusal).toBeInstanceOf(Error);
    expect(refusal).toMatchObject({
      name: "StoreRefusal",
      code: "RING_LIMIT",
      message: "RING_LIMIT",
    });
  });
});
