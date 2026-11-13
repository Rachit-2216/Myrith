import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { contentSecurityPolicy } from "./policy";

const MIME: Readonly<Record<string, string>> = Object.freeze({
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
});
export function resolveAssetRequest(
  url: string,
  method: string,
  allowlist: ReadonlySet<string>,
): { relativePath: string; mime: string } | null {
  if (method !== "GET") return null;
  // Electron can retain the client-side hash route in Request.url. It does not
  // select an asset; the origin, path and query before it still require exact checks.
  // Inspect those original bytes: URL parsers normalize dot segments too early.
  const fragmentIndex = url.indexOf("#");
  const documentUrl = fragmentIndex === -1 ? url : url.slice(0, fragmentIndex);
  const match = /^myrith:\/\/app\/([A-Za-z0-9_@./-]+)$/.exec(documentUrl);
  if (!match) return null;
  const relativePath = match[1];
  if (
    !relativePath ||
    relativePath
      .split("/")
      .some((segment) => !segment || segment === "." || segment === "..")
  )
    return null;
  const mime = MIME[path.posix.extname(relativePath)];
  return mime && allowlist.has(relativePath) ? { relativePath, mime } : null;
}
export async function collectAssetAllowlist(
  root: string,
): Promise<ReadonlySet<string>> {
  const files = new Set<string>();
  async function walk(relative: string): Promise<void> {
    for (const entry of await readdir(path.join(root, relative), {
      withFileTypes: true,
    })) {
      // Symlinks and special files never become renderer assets.
      const child = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await walk(child);
      else if (
        entry.isFile() &&
        MIME[path.extname(child)] &&
        (path.extname(child) !== ".html" || child === "index.html")
      )
        files.add(child);
    }
  }
  await walk("");
  if (!files.has("index.html")) throw new Error("RENDERER_ASSETS_MISSING");
  return files;
}
export function createAssetHandler(
  root: string,
  allowlist: ReadonlySet<string>,
  logEvent: (code: "ASSET_READ_FAILED") => void,
): (request: Request) => Promise<Response> {
  const headers = {
    "Content-Security-Policy": contentSecurityPolicy(""),
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  };
  return async (request) => {
    const asset = resolveAssetRequest(request.url, request.method, allowlist);
    if (!asset) return new Response("Not found", { status: 404, headers });
    try {
      const bytes = await readFile(
        path.join(root, ...asset.relativePath.split("/")),
      );
      return new Response(bytes, {
        status: 200,
        headers: { ...headers, "Content-Type": asset.mime },
      });
    } catch {
      logEvent("ASSET_READ_FAILED");
      return new Response("Not found", { status: 404, headers });
    }
  };
}
