import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    // Keep native crypto/SQLite fixtures within the machine's memory budget.
    maxWorkers: 4,
    // These workflows include several durable writes and key derivations;
    // the production worker's own deadline is independent of this test budget.
    testTimeout: 20000,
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
