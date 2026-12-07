import path from "node:path";
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import { LAYERS, checkFilePath } from "./architecture.js";

/**
 * Imports into a forbidden layer, e.g. "../routes/x.js" or "../../data/y.js".
 * Starts at "../": from inside a layer folder, another layer is always at least one level up,
 * so same-folder files like "./config.js" are not mistaken for the config layer.
 */
const layerImport = (layer, target) => ({
  regex: `^(\\.\\./)+${target}(/|\\.js$)`,
  message: `"${layer}" must not import "${target}" (layer rule, see ARCHITECTURE.md).`,
});

/** A feature reaching into another feature: shared code belongs in domain/, lib/, data/ or services/. */
const crossFeatureImports = [
  {
    regex: "^\\.\\./(?!\\.\\./)",
    message:
      "Features must not import other features. Extract shared code (ARCHITECTURE.md, Shared code).",
  },
  {
    regex: "^(\\.\\./)+features/",
    message:
      "Features must not import other features. Extract shared code (ARCHITECTURE.md, Shared code).",
  },
];

const layerRules = Object.entries(LAYERS).map(([layer, forbidden]) => ({
  files: [`src/${layer}/**/*.ts`],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          ...forbidden.map((target) => layerImport(layer, target)),
          ...(layer === "features" ? crossFeatureImports : []),
        ],
      },
    ],
  },
}));

/** Local rule: file naming and placement, from architecture.js. */
const samesay = {
  rules: {
    "file-placement": {
      meta: { type: "problem", schema: [] },
      create(context) {
        return {
          Program(node) {
            const rel = path
              .relative(import.meta.dirname, context.filename)
              .split(path.sep)
              .join("/");
            const problem = checkFilePath(rel);
            if (problem) context.report({ node, message: `${problem} (ARCHITECTURE.md, Naming).` });
          },
        };
      },
    },
  },
};

export default tseslint.config(
  { ignores: ["dist", "coverage"] },
  // No inline eslint-disable comments: rules cannot be switched off file by file.
  { linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: "error" } },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  {
    files: ["src/**/*.ts"],
    plugins: { samesay },
    rules: {
      "samesay/file-placement": "error",
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-expect-error": true, "ts-ignore": true, "ts-nocheck": true, "ts-check": false },
      ],
      "@typescript-eslint/naming-convention": [
        "error",
        { selector: "typeLike", format: ["PascalCase"] },
        { selector: "function", format: ["camelCase"] },
        {
          selector: "variable",
          format: ["camelCase", "UPPER_CASE"],
          leadingUnderscore: "forbid",
        },
        { selector: "parameter", format: ["camelCase"], leadingUnderscore: "allow" },
      ],
    },
  },
  ...layerRules,
  {
    // index.ts here is Vercel's one-line entry point; it sits outside tsconfig (rootDir src).
    files: ["*.js", "*.config.ts", "index.ts", "scripts/**/*.mjs"],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: { globals: { console: "readonly", process: "readonly" } },
  },
);
