#!/usr/bin/env node
/**
 * Scaffolds a backend feature that follows ARCHITECTURE.md:
 *   src/features/<name>/<name>.ts       use case with injected dependencies
 *   src/features/<name>/<name>.test.ts  colocated test
 * Usage: pnpm new:feature <kebab-case-name>
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { KEBAB, checkFilePath } from "../architecture.js";

const root = path.resolve(import.meta.dirname, "..");
const name = process.argv[2] ?? "";

function fail(message) {
  console.error(`new-feature: ${message}`);
  process.exit(1);
}

if (!KEBAB.test(name)) fail(`name must be kebab-case, e.g. "translate-text" (got "${name}")`);

const pascal = name
  .split("-")
  .map((part) => part[0].toUpperCase() + part.slice(1))
  .join("");
if (!/^[A-Z]/.test(pascal)) fail("name must start with a letter");

const dir = path.join(root, "src", "features", name);
if (existsSync(dir)) fail(`src/features/${name} already exists`);

const files = [
  ["feature.ts.tpl", `${name}.ts`],
  ["feature.test.ts.tpl", `${name}.test.ts`],
];

for (const [, out] of files) {
  const problem = checkFilePath(`src/features/${name}/${out}`);
  if (problem) fail(problem);
}

// Render everything before touching the disk, so a missing template never leaves half a feature.
const rendered = files.map(([template, out]) => {
  const source = readFileSync(path.join(root, "templates", "feature", template), "utf8");
  return [out, source.replaceAll("__PASCAL__", pascal).replaceAll("__KEBAB__", name)];
});

mkdirSync(dir, { recursive: true });
for (const [out, content] of rendered) {
  writeFileSync(path.join(dir, out), content);
  console.log(`created src/features/${name}/${out}`);
}
console.log("Next: write the failing test for the real behaviour, then implement it.");
