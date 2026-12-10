import js from "@eslint/js";
import boundaries from "eslint-plugin-boundaries";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";
import { ALLOWED, ELEMENTS, NATIVE_ONLY_IN_PLATFORM } from "./architecture.mjs";

const nativeBan = {
  group: NATIVE_ONLY_IN_PLATFORM.flatMap((name) => [name, `${name}/*`]),
  message:
    "Native libraries are wrapped in src/platform (with a fake); import the adapter instead.",
};

export default tseslint.config(
  {
    ignores: [
      "ios",
      "android",
      ".expo",
      "dist",
      "coverage",
      "plugins/**",
      "*.config.js",
      "*.config.mjs",
      "architecture.mjs",
      "scripts/**",
      "jest.setup.ts",
      "expo-env.d.ts",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  reactHooks.configs.flat["recommended-latest"],
  {
    plugins: { boundaries },
    settings: {
      "boundaries/elements": ELEMENTS,
      "boundaries/include": ["app/**/*", "src/**/*"],
    },
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: "error" },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "max-lines-per-function": ["error", { max: 50, skipBlankLines: true, skipComments: true }],
      "boundaries/dependencies": [
        "error",
        {
          default: "allow",
          policies: Object.entries(ALLOWED).map(([from, to]) => ({
            from: { element: { type: from } },
            disallow: {
              to: {
                element: {
                  types: Object.keys(ALLOWED).filter((t) => t !== from && !to.includes(t)),
                },
              },
            },
          })),
        },
      ],
      "no-restricted-imports": ["error", { patterns: [nativeBan] }],
    },
  },
  {
    // Tests may use longer describe blocks.
    files: ["**/*.test.ts", "**/*.test.tsx"],
    rules: { "max-lines-per-function": "off" },
  },
  {
    files: ["src/platform/**/*"],
    rules: { "no-restricted-imports": "off" },
  },
);
