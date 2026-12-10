import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";
import { globalIgnores } from "eslint/config";

export default tseslint.config([
  globalIgnores(["dist"]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs["recommended-latest"],
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
  // Feature boundaries, see CLAUDE.md. A feature's pure model/ files may be imported directly.
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^@/features/[^/]+/(?!model/)",
              message: "Import a feature through its index.ts.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/shared/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^@/(features|app)(/|$)",
              message: "shared/ must not depend on features or app.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/*/model/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: ["react", "zustand", "axios"],
          patterns: [
            { group: ["@cesium/*"], message: "model/ holds pure logic." },
            {
              regex: "^@/features/[^/]+/(?!model/)",
              message: "Import a feature through its index.ts.",
            },
          ],
        },
      ],
    },
  },
]);
