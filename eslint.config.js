// @ts-check
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

const MAX_FUNCTION_LINES = 30;

export default defineConfig(
  { ignores: ["dist/", "coverage/", "node_modules/"] },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ["eslint.config.js"] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "max-lines-per-function": [
        "error",
        { max: MAX_FUNCTION_LINES, skipBlankLines: true, skipComments: true },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "ClassDeclaration",
          message: "No classes (CLAUDE.md rule 3).",
        },
        {
          selector: "ClassExpression",
          message: "No classes (CLAUDE.md rule 3).",
        },
        {
          selector: "ExportDefaultDeclaration",
          message: "Named exports only.",
        },
      ],
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
    },
  },
  {
    // Tool config files must use a default export.
    files: ["*.config.ts", "eslint.config.js"],
    rules: { "no-restricted-syntax": "off" },
  },
  {
    // describe/it callbacks are test tables, not functions to keep small.
    files: ["test/**/*.ts"],
    rules: { "max-lines-per-function": "off" },
  },
);
