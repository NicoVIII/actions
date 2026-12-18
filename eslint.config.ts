import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
  { ignores: ["**/dist/**", "docs/**"] },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // A file reads top-down (code-style standard). Escape hatch:
      // `// eslint-disable-next-line <rule> -- <reason>`.
      "@typescript-eslint/no-use-before-define": [
        "error",
        { functions: true, classes: true, variables: true, typedefs: true },
      ],
      complexity: ["error", 10],
      "max-depth": ["error", 3],
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/strict-boolean-expressions": "error",
      eqeqeq: "error",
      // Domain types are mostly unions, so object types are written the same way
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      // node:test runs what describe and test return itself, and fast-check's assert only returns a
      // promise for an asynchronous property
      "@typescript-eslint/no-floating-promises": [
        "error",
        {
          allowForKnownSafeCalls: [
            { from: "package", package: "node:test", name: ["describe", "test", "suite", "it"] },
            { from: "package", package: "fast-check", name: "assert" },
          ],
        },
      ],
    },
  },
);
