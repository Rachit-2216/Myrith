/** Versioned, structured-clone-only boundary shared by preload and main. */
export const CHANNELS = Object.freeze({
  getInfo: "myrith:app:get-info",
  getHealth: "myrith:app:get-health",
  openLink: "myrith:links:open",
} as const);

export type Channel = (typeof CHANNELS)[keyof typeof CHANNELS];
export type ExternalLinkTarget = "website" | "repository";
export type RuntimeEnvironment = "development" | "production";
export type RuntimePlatform = "win32" | "darwin" | "linux";
export type ISODate = string;
export interface AppInfo {
  productName: "MYRITH";
  version: string;
  platform: RuntimePlatform;
  arch: string;
  environment: RuntimeEnvironment;
  runtime: { electron: string; chromium: string; node: string };
}
export interface RuntimeHealth {
  component: "desktopRuntime";
  status: "ready";
  checkedAt: ISODate;
}
export type ErrorCode =
  "INVALID_REQUEST" | "FORBIDDEN" | "RUNTIME_UNAVAILABLE" | "INTERNAL_ERROR";
export type Reply<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: { code: ErrorCode; message: string; retryable: boolean };
    };
export interface MyrithApi {
  readonly banking?: import('./banking-api').BankingApi;
  readonly finance?: import('./finance-api').FinanceApi;
  readonly vault?: import("./vault-api").VaultApi;
  readonly ui?: import("./vault-api").UiPreferencesApi;
  readonly vaultDiagnostics?: import("./vault-diagnostics").VaultDiagnostics;
  readonly app: {
    readonly getInfo: () => Promise<Reply<AppInfo>>;
    readonly getHealth: () => Promise<Reply<RuntimeHealth>>;
  };
  readonly links: {
    readonly open: (target: ExternalLinkTarget) => Promise<Reply<null>>;
  };
}

const ERRORS: Record<ErrorCode, { message: string; retryable: boolean }> = {
  INVALID_REQUEST: {
    message: "The request was not recognized.",
    retryable: false,
  },
  FORBIDDEN: { message: "This request is not allowed.", retryable: false },
  RUNTIME_UNAVAILABLE: {
    message: "The desktop runtime is unavailable. Please try again.",
    retryable: true,
  },
  INTERNAL_ERROR: {
    message: "MYRITH could not complete the request. Please try again.",
    retryable: true,
  },
};
export function errorReply(
  code: ErrorCode,
): Extract<Reply<never>, { ok: false }> {
  return { ok: false, error: { code, ...ERRORS[code] } };
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function exact(
  value: unknown,
  keys: readonly string[],
): value is Record<string, unknown> {
  return (
    record(value) &&
    Reflect.ownKeys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  );
}
function nonempty(value: unknown): value is string {
  return (
    typeof value === "string" && value.trim().length > 0 && value.length <= 200
  );
}
export function isLinkTarget(value: unknown): value is ExternalLinkTarget {
  return value === "website" || value === "repository";
}
export function isRequest(channel: string, args: readonly unknown[]): boolean {
  if (args.length !== 1) return false;
  const payload = args[0];
  if (channel === CHANNELS.openLink)
    return (
      exact(payload, ["protocolVersion", "target"]) &&
      payload.protocolVersion === 1 &&
      isLinkTarget(payload.target)
    );
  if (channel === CHANNELS.getInfo || channel === CHANNELS.getHealth)
    return exact(payload, ["protocolVersion"]) && payload.protocolVersion === 1;
  return false;
}
export function isAppInfo(value: unknown): value is AppInfo {
  if (
    !exact(value, [
      "productName",
      "version",
      "platform",
      "arch",
      "environment",
      "runtime",
    ])
  )
    return false;
  return (
    value.productName === "MYRITH" &&
    nonempty(value.version) &&
    nonempty(value.arch) &&
    (value.platform === "win32" ||
      value.platform === "darwin" ||
      value.platform === "linux") &&
    (value.environment === "development" ||
      value.environment === "production") &&
    exact(value.runtime, ["electron", "chromium", "node"]) &&
    nonempty(value.runtime.electron) &&
    nonempty(value.runtime.chromium) &&
    nonempty(value.runtime.node)
  );
}
export function isHealth(value: unknown): value is RuntimeHealth {
  if (
    !exact(value, ["component", "status", "checkedAt"]) ||
    value.component !== "desktopRuntime" ||
    value.status !== "ready" ||
    typeof value.checkedAt !== "string"
  )
    return false;
  const timestamp = Date.parse(value.checkedAt);
  return (
    Number.isFinite(timestamp) &&
    new Date(timestamp).toISOString() === value.checkedAt
  );
}
export function isReply<T>(
  value: unknown,
  validateData: (data: unknown) => data is T,
): value is Reply<T> {
  if (!record(value)) return false;
  if (value.ok === true)
    return exact(value, ["ok", "data"]) && validateData(value.data);
  if (
    value.ok !== false ||
    !exact(value, ["ok", "error"]) ||
    !exact(value.error, ["code", "message", "retryable"])
  )
    return false;
  return (
    typeof value.error.code === "string" &&
    Object.hasOwn(ERRORS, value.error.code) &&
    nonempty(value.error.message) &&
    typeof value.error.retryable === "boolean"
  );
}
export function isNull(value: unknown): value is null {
  return value === null;
}
