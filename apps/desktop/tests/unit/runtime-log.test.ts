import { describe, expect, it } from "vitest";
import { createRuntimeLogger } from "../../src/main/runtime-log";

function capture(development: boolean) {
  const lines: string[] = [];
  const logger = createRuntimeLogger(development, {
    debug: (line) => lines.push(`debug:${line}`),
    warn: (line) => lines.push(`warn:${line}`),
    error: (line) => lines.push(`error:${line}`),
  });
  return { logger, lines };
}

describe("fixed-code runtime logging", () => {
  it("distinguishes diagnostics, warnings, application errors and fatal startup errors", () => {
    const { logger, lines } = capture(true);
    logger("RUNTIME_READY");
    logger("NAVIGATION_BLOCKED");
    logger("RUNTIME_REQUEST_FAILED");
    logger("STARTUP_FAILED");
    logger("DEBUG_LAUNCH_REJECTED");
    expect(lines).toEqual([
      "debug:[MYRITH] DEVELOPMENT RUNTIME_READY",
      "warn:[MYRITH] WARNING NAVIGATION_BLOCKED",
      "error:[MYRITH] ERROR RUNTIME_REQUEST_FAILED",
      "error:[MYRITH] FATAL STARTUP_FAILED",
      "error:[MYRITH] FATAL DEBUG_LAUNCH_REJECTED",
    ]);
  });
  it("suppresses development diagnostics in production", () => {
    const { logger, lines } = capture(false);
    logger("RUNTIME_READY");
    logger("ASSET_READ_FAILED");
    expect(lines).toEqual(["error:[MYRITH] ERROR ASSET_READ_FAILED"]);
  });
  it("accepts no arbitrary messages or exception details, including at runtime", () => {
    const { logger, lines } = capture(true);
    Reflect.apply(logger, null, [
      "STARTUP_FAILED",
      new Error("SECRET_PATH_AND_TOKEN"),
    ]);
    for (const value of [
      "SECRET_PATH_AND_TOKEN",
      "__proto__",
      "toString",
      null,
      {},
    ])
      Reflect.apply(logger, null, [value]);
    expect(lines).toEqual(["error:[MYRITH] FATAL STARTUP_FAILED"]);
  });
});
