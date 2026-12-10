import assert from "node:assert/strict";
import { test } from "node:test";
import { checkFiles } from "./check-architecture.mjs";
import { featureFiles } from "./new-feature.mjs";

const run = (files) => checkFiles(Object.keys(files), (p) => files[p] ?? "");
const feature = (name, extra = {}) => ({
  [`src/features/${name}/`]: "",
  ...Object.fromEntries(
    ["screens", "components", "hooks", "model"].map((f) => [`src/features/${name}/${f}/`, ""]),
  ),
  ...Object.fromEntries(
    Object.entries(featureFiles(name)).map(([p, t]) => [`src/features/${name}/${p}`, t]),
  ),
  ...extra,
});

test("a scaffolded feature passes", () => {
  assert.deepEqual(run(feature("chat")), []);
});

test("features never import each other", () => {
  const files = feature("chat", {
    "src/features/chat/model/send.ts": 'import { x } from "../../calls/index.ts";',
    "src/features/chat/model/send.test.ts": "",
  });
  assert.match(run(files).join("\n"), /imports feature "calls"/);
});

test("routes import a feature through its index only, and stay short", () => {
  const files = {
    ...feature("chat"),
    "app/(main)/chat.tsx":
      'import { X } from "../../src/features/chat/screens/chat-screen.tsx";\n'.repeat(30),
  };
  const problems = run(files).join("\n");
  assert.match(problems, /through its index\.ts only/);
  assert.match(problems, /routes only render a screen/);
});

test("needs colocated tests, kebab-case names and theme colours", () => {
  const problems = run({
    "src/ui/BadName.tsx": 'const c = "#fff";',
    "src/platform/thing.ts": "// eslint-disable-next-line\n",
  }).join("\n");
  assert.match(problems, /BadName\.tsx: use kebab-case/);
  assert.match(problems, /needs a colocated test/);
  assert.match(problems, /raw colour/);
  assert.match(problems, /bypass comments/);
});

test("a feature needs its standard folders and index", () => {
  assert.match(run({ "src/features/x/": "" }).join("\n"), /missing screens\/.*|missing index\.ts/);
});
