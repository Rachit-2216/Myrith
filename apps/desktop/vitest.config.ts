import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    include: [
      "tests/unit/**/*.test.ts",
      "tests/unit/**/*.test.tsx",
      "src/renderer/**/*.test.tsx",
    ],
    environment: "node",
    clearMocks: true,
    restoreMocks: true,
  },
});
