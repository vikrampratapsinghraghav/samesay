import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { markPlatform } from "./type-scale.ts";

// Read from disk: Vitest blanks CSS imports.
const tokens = readFileSync("src/design/tokens.css", "utf8");

describe("text sizes", () => {
  it("are all relative (rem), so they grow with the phone's text-size setting", () => {
    const sizes = [...tokens.matchAll(/--text-[\w-]+:\s*\d+\s+([^/]+)\//g)].map((m) => m[1]);
    expect(sizes.length).toBeGreaterThan(15);
    for (const size of sizes) expect(size).toMatch(/rem/);
  });
});

describe("markPlatform", () => {
  it("marks iPhone so the root size follows Dynamic Type", () => {
    const root = document.createElement("html");
    markPlatform("ios", root);
    expect(root.classList.contains("ios")).toBe(true);
  });

  it("leaves the web and Android alone (they scale text themselves)", () => {
    const root = document.createElement("html");
    markPlatform("web", root);
    markPlatform("android", root);
    expect(root.classList.length).toBe(0);
  });
});
