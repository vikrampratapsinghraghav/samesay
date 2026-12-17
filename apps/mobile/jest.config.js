const path = require("node:path");

// One copy of React and the query client, as in metro.config.js: packages/core would otherwise
// load its own dev copies.
const single = (name) => path.dirname(require.resolve(`${name}/package.json`));

/** @type {import('jest').Config} */
module.exports = {
  preset: "jest-expo/ios",
  // Screen tests render the whole app; CI runners are several times slower than a laptop.
  testTimeout: 20_000,
  // Find tests by walking the folders: a broken watchman install made jest find none and pass.
  watchman: false,
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  testMatch: ["<rootDir>/src/**/*.test.{ts,tsx}", "<rootDir>/app/**/*.test.{ts,tsx}"],
  moduleNameMapper: {
    "^react$": single("react"),
    "^react/(.*)$": `${single("react")}/$1`,
    "^@tanstack/react-query$": single("@tanstack/react-query"),
  },
  // pnpm keeps packages under node_modules/.pnpm; these ship untranspiled code.
  transformIgnorePatterns: [
    "node_modules/(?!(.pnpm/[^/]+/node_modules/)?((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|@samesay/.*|@livekit/.*|livekit-client|standard-navigation))",
  ],
  collectCoverageFrom: ["src/**/*.{ts,tsx}", "!src/**/index.ts", "!src/**/*.test.{ts,tsx}"],
  coverageThreshold: {
    // mobile-architecture.md §4 asks 80% lines on model logic; the whole of src meets it, so
    // gate everything (a per-folder glob also fails while no feature has model files yet).
    global: { lines: 80 },
  },
};
