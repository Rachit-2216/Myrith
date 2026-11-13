const CATEGORIES = Object.freeze({
  RUNTIME_READY: "DEVELOPMENT",
  NAVIGATION_BLOCKED: "WARNING",
  POPUP_BLOCKED: "WARNING",
  WEBVIEW_BLOCKED: "WARNING",
  DOWNLOAD_BLOCKED: "WARNING",
  RUNTIME_REQUEST_FAILED: "ERROR",
  ASSET_READ_FAILED: "ERROR",
  STARTUP_FAILED: "FATAL",
  DEBUG_LAUNCH_REJECTED: "FATAL",
  DOCUMENT_LOAD_FAILED: "FATAL",
  PRELOAD_FAILED: "FATAL",
  RENDERER_FAILED: "FATAL",
  UNHANDLED_FAILURE: "FATAL",
} as const);

export type RuntimeLogCode = keyof typeof CATEGORIES;
export type FatalRuntimeLogCode = {
  [Code in RuntimeLogCode]: (typeof CATEGORIES)[Code] extends "FATAL"
    ? Code
    : never;
}[RuntimeLogCode];
export type RuntimeLog = (code: RuntimeLogCode) => void;
interface LogSink {
  debug(line: string): void;
  warn(line: string): void;
  error(line: string): void;
}

/** No message, exception or metadata parameter: sensitive context cannot enter the log. */
export function createRuntimeLogger(
  development: boolean,
  sink: LogSink = console,
): RuntimeLog {
  return (code) => {
    if (typeof code !== "string" || !Object.hasOwn(CATEGORIES, code)) return;
    const category = CATEGORIES[code];
    if (category === "DEVELOPMENT" && !development) return;
    const line = `[MYRITH] ${category} ${code}`;
    if (category === "DEVELOPMENT") sink.debug(line);
    else if (category === "WARNING") sink.warn(line);
    else sink.error(line);
  };
}
