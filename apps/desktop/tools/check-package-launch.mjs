import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer, connect } from "node:net";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout, clearTimeout } from "node:timers";

assert.equal(process.platform, "win32", "This package check targets Windows");
const root = fileURLToPath(new URL("..", import.meta.url));
const executable = resolve(root, "out/MYRITH-win32-x64/MYRITH.exe");
const reservation = createServer();
await new Promise((resolveReady, reject) => {
  reservation.once("error", reject);
  reservation.listen(0, "127.0.0.1", resolveReady);
});
const address = reservation.address();
assert(address && typeof address === "object");
const port = address.port;
await new Promise((resolveClosed, reject) =>
  reservation.close((error) => (error ? reject(error) : resolveClosed())),
);

const child = spawn(executable, [`--remote-debugging-port=${port}`], {
  cwd: resolve(root, "out/MYRITH-win32-x64"),
  stdio: ["ignore", "pipe", "pipe"],
  windowsHide: true,
});
let output = "";
child.stdout.on("data", (chunk) => {
  output += String(chunk);
});
child.stderr.on("data", (chunk) => {
  output += String(chunk);
});
const exitCode = await new Promise((resolveExit, reject) => {
  const timer = setTimeout(() => {
    child.kill();
    reject(new Error("Packaged debug launch failed to terminate"));
  }, 10_000);
  child.once("error", (error) => {
    clearTimeout(timer);
    reject(error);
  });
  child.once("close", (code) => {
    clearTimeout(timer);
    resolveExit(code);
  });
});
assert.equal(
  exitCode,
  1,
  "Packaged debug launches must be rejected before app startup",
);
assert(output.includes("[MYRITH] FATAL DEBUG_LAUNCH_REJECTED"));
const listening = await new Promise((resolveListening) => {
  const socket = connect({ host: "127.0.0.1", port });
  socket.setTimeout(500);
  socket.once("connect", () => {
    socket.destroy();
    resolveListening(true);
  });
  socket.once("error", () => {
    socket.destroy();
    resolveListening(false);
  });
  socket.once("timeout", () => {
    socket.destroy();
    resolveListening(false);
  });
});
assert.equal(
  listening,
  false,
  "Rejected app must not leave a debug listener running",
);
const reportDirectory = resolve(root, "../../local-qa/desktop-foundation");
await mkdir(reportDirectory, { recursive: true });
await writeFile(
  resolve(reportDirectory, "packaged-debug-launch.json"),
  `${JSON.stringify({ checkedAt: new Date().toISOString(), executable, exitCode, fixedRejectionCodeObserved: true, debugListenerAbsent: true, result: "passed" }, null, 2)}\n`,
);
console.log(
  "Hardened Windows executable rejected debugging, exited 1 and left no debug listener.",
);
