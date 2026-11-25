import js from "@eslint/js";
import tseslint from "typescript-eslint";

/**
 * Layer rules (see ARCHITECTURE.md). Each entry lists the folders a layer must NOT import.
 * Imports only go downward: routes → features → domain; features → data/services interfaces.
 */
const APP_LEVEL = ["routes", "features", "middleware", "app"];
const LAYERS = {
  routes: ["data", "services", "config", "app"],
  middleware: ["routes", "features", "data", "services", "config", "app"],
  features: ["routes", "middleware", "config", "app"],
  domain: [...APP_LEVEL, "data", "services", "config", "errors"],
  data: [...APP_LEVEL, "domain", "services"],
  services: [...APP_LEVEL, "domain", "data"],
  errors: [...APP_LEVEL, "domain", "data", "services", "config"],
  lib: [...APP_LEVEL, "domain", "data", "services", "config", "errors"],
  config: [...APP_LEVEL, "domain", "data", "services", "errors"],
};

const layerRules = Object.entries(LAYERS).map(([layer, forbidden]) => ({
  files: [`src/${layer}/**/*.ts`],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: forbidden.map((target) => ({
          regex: `^\\.{1,2}/(\\.\\./)*${target}(/|\\.js$)`,
          message: `"${layer}" must not import "${target}" (layer rule, see ARCHITECTURE.md).`,
        })),
      },
    ],
  },
}));

export default tseslint.config(
  { ignores: ["dist", "coverage"] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  ...layerRules,
  {
    files: ["*.js", "*.config.ts"],
    ...tseslint.configs.disableTypeChecked,
  },
);
