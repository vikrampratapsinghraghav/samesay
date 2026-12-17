import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const config = readFileSync(new URL("../app.config.ts", import.meta.url), "utf8");

// App Store Connect refuses an update that drops a device family the live version supports
// (QA1623). The Capacitor app it replaces ran on iPhone and iPad.
test("the app keeps supporting iPad, as the live App Store version does", () => {
  assert.match(config, /supportsTablet:\s*true/);
});
