import { defineConfig } from "vite";
import { builtinModules } from "node:module";
import { resolve } from "node:path";
export default defineConfig({
  build: {
    target: "node22",
    outDir: ".vite/build",
    emptyOutDir: false,
    sourcemap: false,
    rolldownOptions: {
      input: resolve("src/preload/index.ts"),
      external: [
        "electron",
        ...builtinModules,
        ...builtinModules.map((n) => `node:${n}`),
      ],
      output: {
        format: "cjs",
        codeSplitting: false,
        entryFileNames: "preload.cjs",
        chunkFileNames: "preload.cjs",
      },
    },
  },
});
