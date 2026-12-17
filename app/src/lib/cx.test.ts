import { describe, expect, it } from "vitest";
import { cx } from "./cx.ts";

describe("cx", () => {
  it("joins the class names that are set", () => {
    expect(cx("a", false, undefined, "b", null, "")).toBe("a b");
  });
});
