import { rm, realpath } from "node:fs/promises";
import { resolve, relative, isAbsolute } from "node:path";
const root = await realpath(new URL("..", import.meta.url));
for (const name of [".vite", "out", ".cache"]) {
  const target = resolve(root, name);
  const rel = relative(root, target);
  if (!rel || rel.startsWith("..") || isAbsolute(rel))
    throw new Error("Unsafe clean target");
  await rm(target, { recursive: true, force: true });
}
