#!/usr/bin/env node
/**
 * Scaffolds a feature: src/features/<name>/{screens,components,hooks,model}, a first screen with
 * its test, and index.ts (the feature's public API). Always use it; never hand-make features.
 *   pnpm --filter @samesay/mobile new:feature <kebab-name>
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { FEATURE_FOLDERS, KEBAB } from "../architecture.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const pascal = (name) => name.replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase());

export function featureFiles(name) {
  const Screen = `${pascal(name)}Screen`;
  return {
    [`screens/${name}-screen.tsx`]: `import { Screen, Text } from "../../../ui/index.ts";

export function ${Screen}() {
  return (
    <Screen>
      <Text variant="title">${pascal(name)}</Text>
    </Screen>
  );
}
`,
    [`screens/${name}-screen.test.tsx`]: `import { screen } from "@testing-library/react-native";
import { renderApp } from "../../../app-shell/testing.tsx";
import { ${Screen} } from "./${name}-screen.tsx";

describe("${Screen}", () => {
  it("shows its title", async () => {
    await renderApp(<${Screen} />);
    expect(screen.getByText("${pascal(name)}")).toBeOnTheScreen();
  });
});
`,
    "index.ts": `/** The ${name} feature's public API: routes import only from here. */
export { ${Screen} } from "./screens/${name}-screen.tsx";
`,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const name = process.argv[2] ?? "";
  if (!KEBAB.test(name)) {
    console.error("Usage: pnpm new:feature <kebab-name>");
    process.exit(1);
  }
  const dir = join(ROOT, "src/features", name);
  if (existsSync(dir)) {
    console.error(`src/features/${name} already exists`);
    process.exit(1);
  }
  for (const folder of FEATURE_FOLDERS) {
    mkdirSync(join(dir, folder), { recursive: true });
    if (folder !== "screens") writeFileSync(join(dir, folder, ".gitkeep"), "");
  }
  for (const [path, text] of Object.entries(featureFiles(name)))
    writeFileSync(join(dir, path), text);
  console.log(`Created src/features/${name}. Export new screens and hooks from its index.ts.`);
}
