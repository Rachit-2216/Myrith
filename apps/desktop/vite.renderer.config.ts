import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
export default defineConfig(({ command }) => ({
  root: resolve("src/renderer"),
  base: "./",
  plugins: [react()],
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
  build: {
    outDir: resolve(".vite/renderer/main_window"),
    emptyOutDir: true,
    sourcemap: false,
    target: "chrome155",
  },
  ...(command === "serve" ? { html: { cspNonce: "myrith-development" } } : {}),
}));
