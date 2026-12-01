#!/usr/bin/env node
/**
 * Repo-level structure checks that per-file lint cannot do. Rules come from architecture.js.
 *   - every file under src/ is a known kind, in a known place, named correctly
 *   - every feature source file has a colocated <name>.test.ts
 *   - no comments that switch off lint or type checks
 * Exit code 1 with a list of violations when anything is wrong.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { ALLOWED_OTHER_FILES, BYPASS_COMMENT, checkFilePath } from "../architecture.js";

const root = path.resolve(import.meta.dirname, "..");
const violations = [];

/** Tracked and new (not git-ignored) files under src/, so OS and editor junk never counts. */
function sourceFiles() {
  const out = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", "src"],
    { cwd: root, encoding: "utf8" },
  );
  return out
    .split("\n")
    .filter(Boolean)
    .filter((file) => existsSync(path.join(root, file)))
    .filter((file) => !path.basename(file).startsWith("."));
}

for (const file of sourceFiles()) {
  const full = path.join(root, file);
  const name = path.basename(file);

  if (!name.endsWith(".ts")) {
    if (!ALLOWED_OTHER_FILES.includes(name))
      violations.push(`${file}: only .ts files and README.md belong in src/`);
    continue;
  }

  const placement = checkFilePath(file);
  if (placement) violations.push(`${file}: ${placement}`);

  if (BYPASS_COMMENT.test(readFileSync(full, "utf8"))) {
    violations.push(`${file}: contains a lint/type bypass comment; fix the code instead`);
  }

  const isFeatureSource = file.startsWith("src/features/") && !name.endsWith(".test.ts");
  if (isFeatureSource && !existsSync(full.replace(/\.ts$/, ".test.ts"))) {
    violations.push(`${file}: feature code needs a colocated ${name.replace(/\.ts$/, ".test.ts")}`);
  }
}

if (violations.length > 0) {
  console.error(`Architecture check failed (${violations.length}). See backend/ARCHITECTURE.md.\n`);
  for (const v of violations) console.error(`  ✖ ${v}`);
  process.exit(1);
}
console.log("Architecture check passed.");
