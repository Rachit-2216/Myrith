import js from "@eslint/js";
import tseslint from "typescript-eslint";
export default tseslint.config(
  { ignores: [".vite/**", "out/**", "test-results/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["src/renderer/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "electron",
                "electron/*",
                "node:*",
                "../main/*",
                "../../main/*",
                "../preload/*",
                "../../preload/*",
              ],
              message:
                "Renderer code uses only the typed myrith preload bridge.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["tools/*.mjs"],
    languageOptions: {
      globals: {
        console: "readonly",
        process: "readonly",
        Buffer: "readonly",
        URL: "readonly",
      },
    },
  },
);
