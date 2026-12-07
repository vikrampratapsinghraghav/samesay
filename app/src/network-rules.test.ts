import { describe, expect, it } from "vitest";

/**
 * The network rules (docs/design/08-app.md "Networking"): screens reach the backend only
 * through hooks in api/hooks/. Only api/http.ts calls fetch; only api/ talks to Supabase.
 */
const sources = import.meta.glob<string>(
  ["./app.tsx", "./screens/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "!./**/*.test.*"],
  { query: "?raw", import: "default", eager: true },
);

const RULES: { name: string; pattern: RegExp }[] = [
  { name: "calls fetch", pattern: /\bfetch\(/ },
  { name: "imports Supabase", pattern: /from "(@supabase\/[^"]+|[./]+lib\/supabase\.ts)"/ },
  {
    // Type-only imports are fine: they make no requests.
    name: "imports the request layer",
    pattern: /import (?!type )[^;]*from "[./]+api\/(http|endpoints|supabase-live-events)\.ts"/,
  },
  {
    name: "takes api or live from useServices (use a hook in api/hooks/)",
    pattern: /\{[^}]*\b(api|live)\b[^}]*\}\s*=\s*useServices\(\)/,
  },
];

describe("network rules", () => {
  it("finds the files it checks", () => {
    expect(Object.keys(sources).length).toBeGreaterThan(20);
  });

  it("keeps every request behind a hook", () => {
    const broken = Object.entries(sources).flatMap(([file, text]) =>
      RULES.filter((rule) => rule.pattern.test(text)).map((rule) => `${file} ${rule.name}`),
    );
    expect(broken).toEqual([]);
  });
});
