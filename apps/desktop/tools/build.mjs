import { build } from "vite";
import { rm } from "node:fs/promises";
import { resolve, relative, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("..", import.meta.url));
process.chdir(root);
const output = resolve(root, ".vite/build");
const rel = relative(root, output);
if (!rel || rel.startsWith("..") || isAbsolute(rel))
  throw new Error("Unsafe build target");
await rm(output, { recursive: true, force: true });
const define = {
  MAIN_WINDOW_VITE_DEV_SERVER_URL: JSON.stringify(""),
  MAIN_WINDOW_VITE_NAME: JSON.stringify("main_window"),
};
await build({ configFile: resolve("vite.renderer.config.ts") });
await build({ configFile: resolve("vite.main.config.ts"), define });
await build({ configFile: resolve("vite.preload.config.ts") });
