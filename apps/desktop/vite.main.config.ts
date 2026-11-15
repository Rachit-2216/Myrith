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
      entry: {main:resolve("src/main/index.ts"),"vault-worker":resolve("src/main/vault/worker.ts")},
      formats: ["cjs"],
      fileName: (_format,name) => `${name}.cjs`,
    },
    rolldownOptions: {
      external: [
        "electron",
        "better-sqlite3-multiple-ciphers",
        "@node-rs/argon2",
        ...builtinModules,
        ...builtinModules.map((n) => `node:${n}`),
      ],
    },
  },
});
