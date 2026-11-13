import { defineConfig } from "vite";
import { builtinModules } from "node:module";
import { resolve } from "node:path";
export default defineConfig({
  build: {
    target: "node22",
    outDir: ".vite/build",
    emptyOutDir: false,
    sourcemap: false,
    lib: {
      entry: resolve("src/main/index.ts"),
      formats: ["cjs"],
      fileName: () => "main.cjs",
    },
    rolldownOptions: {
      external: [
        "electron",
        ...builtinModules,
        ...builtinModules.map((n) => `node:${n}`),
      ],
    },
  },
});
