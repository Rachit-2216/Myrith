import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";
export default defineConfig(({ command }) => ({
  root: resolve("src/renderer"),
  base: "./",
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "external-react-aria-press-style",
      // Vite replaces source stylesheet tags during bundling. Retain the pinned
      // library's style marker so it uses our external touch rule under strict CSP.
      transformIndexHtml: {
        order: "post",
        handler: (html: string) =>
          html.replace(
            '<link rel="stylesheet" crossorigin',
            '<link id="react-aria-pressable-style" rel="stylesheet" crossorigin',
          ),
      },
    },
  ],
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
  build: {
    outDir: resolve(".vite/renderer/main_window"),
    emptyOutDir: true,
    sourcemap: false,
    target: "chrome155",
  },
  ...(command === "serve" ? { html: { cspNonce: "myrith-development" } } : {}),
}));
