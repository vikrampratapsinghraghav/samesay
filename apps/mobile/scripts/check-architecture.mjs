#!/usr/bin/env node
/**
 * Checks the structure rules ESLint can't see (rules: architecture.mjs, docs: ARCHITECTURE.md).
 * A failure means fix the code, not the rule.
 *   - kebab-case files and folders; Expo Router names only under app/
 *   - every source file has a colocated test
 *   - files ≤ MAX_FILE_LINES; routes ≤ MAX_ROUTE_LINES and only import a feature's index
 *   - a feature never imports another feature, and others import a feature only through its index
 *   - raw colours only in src/ui/theme; no lint or type bypass comments
 *   - every feature has the standard folders and an index.ts
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BYPASS_COMMENT,
  COLOURS_ALLOWED_IN,
  FEATURE_FOLDERS,
  KEBAB,
  MAX_FILE_LINES,
  MAX_ROUTE_LINES,
  NO_TEST_NEEDED,
  RAW_COLOUR,
  ROUTE_DIR,
  ROUTE_FILE,
  SOURCE_FILE,
} from "../architecture.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

/** All files under a folder, as paths relative to apps/mobile with forward slashes. */
function walk(dir) {
  if (!existsSync(join(ROOT, dir))) return [];
  return readdirSync(join(ROOT, dir)).flatMap((name) => {
    const path = `${dir}/${name}`;
    return statSync(join(ROOT, path)).isDirectory() ? [path + "/", ...walk(path)] : [path];
  });
}

const importsOf = (text) =>
  [...text.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)["']([^"']+)["']/g)].map((m) => m[1]);

/** The feature a file belongs to, or null. */
const featureOf = (path) => /^src\/features\/([^/]+)\//.exec(path)?.[1] ?? null;

/** Resolves a relative import against the importing file, as a path relative to apps/mobile. */
function resolve(from, spec) {
  if (!spec.startsWith(".")) return null;
  const parts = from.split("/").slice(0, -1);
  for (const part of spec.split("/")) {
    if (part === "..") parts.pop();
    else if (part !== ".") parts.push(part);
  }
  return parts.join("/");
}

export function checkFiles(files, read) {
  const problems = [];
  const fail = (path, message) => problems.push(`${path}: ${message}`);
  const sources = files.filter((f) => !f.endsWith("/") && /\.tsx?$/.test(f));

  for (const path of files) {
    const parts = path.replace(/\/$/, "").split("/");
    const name = parts.at(-1) ?? "";
    const isDir = path.endsWith("/");
    if (path.startsWith("app/")) {
      if (isDir ? !ROUTE_DIR.test(name) : !ROUTE_FILE.test(name))
        fail(path, "route names are kebab-case, (group), [param], _layout or +not-found");
    } else if (isDir ? !KEBAB.test(name) : /\.tsx?$/.test(name) && !SOURCE_FILE.test(name)) {
      fail(path, "use kebab-case (tests: name.test.ts)");
    }
  }

  for (const path of sources) {
    const text = read(path);
    const lines = text.split("\n").length;
    if (lines > MAX_FILE_LINES) fail(path, `${lines} lines; split it (max ${MAX_FILE_LINES})`);
    if (BYPASS_COMMENT.test(text)) fail(path, "lint/type bypass comments are not allowed");
    if (RAW_COLOUR.test(text) && !COLOURS_ALLOWED_IN.some((dir) => path.startsWith(dir)))
      fail(path, "raw colour; use a theme token from src/ui");

    const isTest = /\.test\.tsx?$/.test(path);
    if (path.startsWith("src/") && !isTest && !NO_TEST_NEEDED.some((re) => re.test(path))) {
      const base = path.replace(/\.tsx?$/, "");
      if (!sources.includes(`${base}.test.ts`) && !sources.includes(`${base}.test.tsx`))
        fail(path, "needs a colocated test (name.test.ts or .tsx)");
    }

    const mine = featureOf(path);
    for (const spec of importsOf(text)) {
      const target = resolve(path, spec);
      if (!target) continue;
      const theirs = featureOf(target + "/");
      if (theirs && mine && theirs !== mine)
        fail(path, `imports feature "${theirs}"; features never import each other`);
      if (theirs && !mine && !/^src\/features\/[^/]+\/index\.ts$/.test(target))
        fail(path, `import feature "${theirs}" through its index.ts only`);
    }

    if (path.startsWith("app/") && lines > MAX_ROUTE_LINES)
      fail(path, `routes only render a screen (max ${MAX_ROUTE_LINES} lines)`);
  }

  const features = new Set(
    files.map((f) => /^src\/features\/([^/]+)\/$/.exec(f)?.[1]).filter(Boolean),
  );
  for (const feature of features) {
    for (const folder of FEATURE_FOLDERS)
      if (!files.includes(`src/features/${feature}/${folder}/`))
        fail(
          `src/features/${feature}`,
          `missing ${folder}/ (create features with pnpm new:feature)`,
        );
    if (!files.includes(`src/features/${feature}/index.ts`))
      fail(`src/features/${feature}`, "missing index.ts (its public API)");
  }
  return problems;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const files = [...walk("app"), ...walk("src")];
  const problems = checkFiles(files, (p) => readFileSync(join(ROOT, p), "utf8"));
  if (problems.length) {
    console.error(`Architecture check failed (${problems.length}):\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }
  console.log(
    `Architecture check passed (${files.length} paths, root ${relative(process.cwd(), ROOT) || "."}${sep})`,
  );
}
