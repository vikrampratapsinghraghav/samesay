/**
 * Single source of truth for the mobile app's structure (docs: ARCHITECTURE.md). Read by
 * eslint.config.js (eslint-plugin-boundaries + import bans), scripts/check-architecture.mjs and
 * scripts/new-feature.mjs. Change rules here only, and update ARCHITECTURE.md in the same commit.
 *
 *   app/ (routes) → src/features/* → src/ui, src/platform, src/app-shell → @samesay/core
 */

/** Layer elements: where each kind of code lives. `pattern` is relative to apps/mobile. */
export const ELEMENTS = [
  { type: "route", pattern: "app" },
  {
    type: "feature",
    pattern: "src/features/*",
    capture: ["feature"],
  },
  { type: "app-shell", pattern: "src/app-shell" },
  { type: "ui", pattern: "src/ui" },
  { type: "platform", pattern: "src/platform" },
  { type: "config", pattern: "src/config" },
];

/** Which layers each layer may import. Imports only go downward; anything else is an error. */
export const ALLOWED = {
  route: ["feature", "app-shell", "ui"],
  feature: ["ui", "platform", "app-shell", "config"],
  "app-shell": ["ui", "platform", "config"],
  platform: ["config"],
  ui: [],
  config: [],
};

/**
 * Native libraries only src/platform may import: features get them through platform interfaces,
 * which also have fakes for tests (mobile-architecture.md §2).
 */
export const NATIVE_ONLY_IN_PLATFORM = [
  "react-native-callkeep",
  "react-native-voip-push-notification",
  "@livekit/react-native",
  "@livekit/react-native-webrtc",
  "livekit-client",
  "expo-secure-store",
  "expo-notifications",
  "expo-haptics",
  "expo-audio",
  "expo-application",
  "expo-crypto",
  "expo-sharing",
  "@react-native-community/netinfo",
  "@supabase/supabase-js",
];

/** Feature folders every feature has (created by `pnpm new:feature`). */
export const FEATURE_FOLDERS = ["screens", "components", "hooks", "model"];

/** Limits from mobile-architecture.md §5. */
export const MAX_FILE_LINES = 300;

export const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Source files: kebab-case .ts/.tsx, tests as .test.ts(x), declarations as .d.ts. */
export const SOURCE_FILE = /^([a-z0-9]+(?:-[a-z0-9]+)*)(\.test|\.d)?\.tsx?$/;
/** Expo Router route files: also `_layout`, `+not-found`, `[id]` and `(group)` folders. */
export const ROUTE_FILE = /^(_layout|\+not-found|\[[a-z]+\]|[a-z0-9]+(?:-[a-z0-9]+)*)\.tsx$/;
export const ROUTE_DIR = /^(\([a-z]+\)|[a-z0-9]+(?:-[a-z0-9]+)*)$/;
/** A route renders a screen; it never holds logic (mobile-architecture.md §2). */
export const MAX_ROUTE_LINES = 25;

/** Comments that switch off lint or type checks. Never allowed. Matches comment syntax only. */
export const BYPASS_COMMENT =
  /(\/\/|\/\*)[^\n]*?(eslint-disable|eslint-enable|@ts-ignore|@ts-expect-error|@ts-nocheck)/;

/** Raw colours belong in src/ui/theme only (mobile-architecture.md §6). */
export const RAW_COLOUR = /#[0-9a-fA-F]{3,8}\b|rgba?\(/;
export const COLOURS_ALLOWED_IN = ["src/ui/theme/"];

/** Source files that need no colocated test: entry points, types and wiring. */
export const NO_TEST_NEEDED = [/\/index\.ts$/, /\.d\.ts$/, /^src\/config\/.*-types\.ts$/];
