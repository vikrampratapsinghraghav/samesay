/**
 * Single source of truth for backend structure. Read by eslint.config.js,
 * scripts/check-architecture.mjs and scripts/new-feature.mjs. Change rules here only,
 * and update ARCHITECTURE.md in the same commit.
 */

/** Each layer folder under src/ and the folders it must NOT import. Imports only go downward. */
const APP_LEVEL = ["routes", "features", "middleware", "app"];
export const LAYERS = {
  routes: ["data", "services", "config", "app"],
  middleware: ["routes", "features", "data", "services", "config", "app"],
  features: ["routes", "middleware", "config", "app"],
  domain: [...APP_LEVEL, "data", "services", "config", "errors"],
  data: [...APP_LEVEL, "domain", "services"],
  services: [...APP_LEVEL, "domain", "data"],
  errors: [...APP_LEVEL, "domain", "data", "services", "config"],
  lib: [...APP_LEVEL, "domain", "data", "services", "config", "errors"],
  config: [...APP_LEVEL, "domain", "data", "services", "errors"],
};

/** The only files allowed directly in src/: composition and boot. */
const ROOT_FILES = ["app.ts", "app.test.ts", "index.ts"];

/** Non-TypeScript files allowed anywhere under src/. */
export const ALLOWED_OTHER_FILES = ["README.md"];

export const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TS_FILE = /^([a-z0-9]+(?:-[a-z0-9]+)*)(\.test)?\.ts$/;

/** Comments that switch off lint or type checks. Never allowed in src/. Matches comment syntax only. */
export const BYPASS_COMMENT =
  /(\/\/|\/\*)[^\n]*?(eslint-disable|eslint-enable|@ts-ignore|@ts-expect-error|@ts-nocheck)/;

/**
 * Checks where a source file lives and how it is named.
 * @param {string} relPath path relative to backend/, with forward slashes, e.g. "src/features/x/x.ts"
 * @returns {string | null} a violation message, or null when the path is fine
 */
export function checkFilePath(relPath) {
  const parts = relPath.split("/");
  const file = parts.at(-1) ?? "";
  if (parts[0] !== "src") return null;
  if (!TS_FILE.test(file)) return `"${file}" must be kebab-case, ending in .ts or .test.ts`;
  if (parts.length === 2) {
    return ROOT_FILES.includes(file)
      ? null
      : `"${file}" may not sit in src/; only ${ROOT_FILES.join(", ")} may. Put it in a layer folder`;
  }
  const layer = parts[1] ?? "";
  if (!(layer in LAYERS)) {
    return `"src/${layer}/" is not a layer; use one of: ${Object.keys(LAYERS).join(", ")}`;
  }
  const dirs = parts.slice(2, -1);
  const badDir = dirs.find((d) => !KEBAB.test(d));
  if (badDir) return `folder "${badDir}" must be kebab-case`;
  if (layer === "features" && dirs.length !== 1) {
    return "feature files live exactly one level deep: src/features/<feature-name>/<file>.ts";
  }
  return null;
}
