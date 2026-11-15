import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, stat, mkdir, writeFile } from "node:fs/promises";
import { resolve, relative, isAbsolute, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { listPackage, statFile, extractFile } from "@electron/asar";
import { getCurrentFuseWire, FuseV1Options, FuseState } from "@electron/fuses";
import {isNativeRuntimeFile} from "./native-dependencies.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = resolve(root, "out");
const directory = resolve(process.argv[2] || resolve(out, "MYRITH-win32-x64"));
const child = relative(out, directory);
assert(
  child && !child.startsWith("..") && !isAbsolute(child),
  "Package must be inside the desktop output directory",
);
const executable = resolve(directory, "MYRITH.exe");
const archive = resolve(directory, "resources/app.asar");
assert((await stat(executable)).isFile());
assert((await stat(archive)).isFile());

const files = listPackage(archive)
  .map((file) => file.replaceAll("\\", "/").replace(/^\//, ""))
  .filter((file) => !("files" in statFile(archive, normalize(file))));
assert(files.includes(".vite/build/main.cjs"));
assert(files.includes(".vite/build/preload.cjs"));
assert(files.includes(".vite/build/vault-worker.cjs"));
for(const file of ["node_modules/better-sqlite3-multiple-ciphers/prebuilds/win32-x64.node","node_modules/@node-rs/argon2-win32-x64-msvc/argon2.win32-x64-msvc.node"]){
  assert(files.includes(file),"Missing native security dependency");
  assert(statFile(archive,normalize(file)).unpacked,"Native binding must be unpacked");
  assert((await stat(resolve(directory,"resources/app.asar.unpacked",file))).isFile());
}
assert(files.includes(".vite/renderer/main_window/index.html"));
assert(files.includes("assets/icons/myrith.ico"));
assert(files.includes("assets/third-party-notices.txt"));
for (const file of files) {
  assert(
    file === "package.json" ||
      file.startsWith(".vite/") ||
      file.startsWith("assets/") || isNativeRuntimeFile(file),
    `Unexpected packaged file: ${file}`,
  );
  assert(
    !/(^|\/)(docs|tests|src|local-qa|\.git|\.env)(\/|$)/.test(
      file,
    ),
    `Private/development path in package: ${file}`,
  );
  assert(
    !/\.(map|sqlite|db|key|pem|pfx|ts|tsx)$/.test(file),
    `Development/sensitive file in package: ${file}`,
  );
}
const metadata = JSON.parse(
  extractFile(archive, "package.json").toString("utf8"),
);
const sourceMetadata = JSON.parse(
  await readFile(resolve(root, "package.json"), "utf8"),
);
assert.equal(metadata.version, sourceMetadata.version);
assert.equal(metadata.productName, "MYRITH");
assert.equal(metadata.main, ".vite/build/main.cjs");
const html = extractFile(
  archive,
  normalize(".vite/renderer/main_window/index.html"),
).toString("utf8");
assert(!/<script[^>]+src=["']https?:/i.test(html));
assert(
  !/\b(?:src|href)=["']\//.test(html),
  "Renderer assets must resolve relative to the packaged document",
);
const fuses = await getCurrentFuseWire(executable);
const expected = new Map([
  [FuseV1Options.RunAsNode, FuseState.DISABLE],
  [FuseV1Options.EnableCookieEncryption, FuseState.ENABLE],
  [FuseV1Options.EnableNodeOptionsEnvironmentVariable, FuseState.DISABLE],
  [FuseV1Options.EnableNodeCliInspectArguments, FuseState.DISABLE],
  [FuseV1Options.EnableEmbeddedAsarIntegrityValidation, FuseState.ENABLE],
  [FuseV1Options.OnlyLoadAppFromAsar, FuseState.ENABLE],
  [FuseV1Options.GrantFileProtocolExtraPrivileges, FuseState.DISABLE],
]);
for (const [option, state] of expected)
  assert.equal(fuses[option], state, `Incorrect fuse ${FuseV1Options[option]}`);
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const report = {
  inspectedAt: new Date().toISOString(),
  platform: process.platform,
  version: metadata.version,
  executable,
  archive,
  fileCount: files.length,
  files,
  hashes: {
    executable: sha256(await readFile(executable)),
    archive: sha256(await readFile(archive)),
  },
  fuses: Object.fromEntries(
    [...expected].map(([option]) => [
      FuseV1Options[option],
      fuses[option] === FuseState.ENABLE,
    ]),
  ),
  result: "passed",
};
const reportDirectory = resolve(root, "../../local-qa/desktop-foundation");
await mkdir(reportDirectory, { recursive: true });
await writeFile(
  resolve(reportDirectory, "package-inspection.json"),
  `${JSON.stringify(report, null, 2)}\n`,
);
console.log(
  `Inspected ${files.length} packaged files; metadata, asset paths and security fuses passed.`,
);
