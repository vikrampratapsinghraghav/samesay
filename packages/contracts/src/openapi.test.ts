import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildOpenApi } from "./openapi.js";

describe("OpenAPI", () => {
  it("docs/api/openapi.json is up to date (run `pnpm --filter @samesay/contracts openapi`)", () => {
    const file = new URL("../../../docs/api/openapi.json", import.meta.url);
    const committed: unknown = JSON.parse(readFileSync(file, "utf8"));
    expect(committed).toEqual(JSON.parse(JSON.stringify(buildOpenApi())));
  });

  it("describes every live endpoint with sign-in, except health and readiness", () => {
    const doc = buildOpenApi();
    expect(Object.keys(doc.paths)).toEqual(
      expect.arrayContaining(["/api/me", "/api/calls", "/api/features", "/api/admin/usage"]),
    );
    expect(doc.paths["/api/health"]?.get).toMatchObject({ security: [] });
    expect(doc.paths["/api/me"]?.get).not.toHaveProperty("security");
  });
});
