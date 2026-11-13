import {
  CHANNELS,
  errorReply,
  isAppInfo,
  isHealth,
  isRequest,
  type AppInfo,
  type Channel,
  type Reply,
  type RuntimePlatform,
} from "../shared/ipc-contracts";
import {
  allowedExternalUrl,
  isTrustedSender,
  type RuntimeContents,
  type RuntimeEvent,
} from "./policy";

interface RuntimeServices {
  currentContents(): RuntimeContents | null;
  devServerUrl: string;
  getVersion(): string;
  platform: RuntimePlatform;
  arch: string;
  versions: { electron?: string; chrome?: string; node?: string };
  now(): Date;
  openExternal(url: string): Promise<void>;
  logEvent(code: "RUNTIME_REQUEST_FAILED"): void;
}
export type RuntimeHandler = (
  event: RuntimeEvent,
  ...args: unknown[]
) => Promise<Reply<unknown>>;
export function createRuntimeHandlers(
  services: RuntimeServices,
): Record<Channel, RuntimeHandler> {
  function handler(channel: Channel): RuntimeHandler {
    return async (event, ...args) => {
      try {
        if (
          !isTrustedSender(
            event,
            services.currentContents(),
            services.devServerUrl,
          )
        )
          return errorReply("FORBIDDEN");
        if (!isRequest(channel, args)) return errorReply("INVALID_REQUEST");
        if (channel === CHANNELS.getInfo) {
          const data: AppInfo = {
            productName: "MYRITH",
            version: services.getVersion(),
            platform: services.platform,
            arch: services.arch,
            environment: services.devServerUrl ? "development" : "production",
            runtime: {
              electron: services.versions.electron ?? "",
              chromium: services.versions.chrome ?? "",
              node: services.versions.node ?? "",
            },
          };
          if (isAppInfo(data)) return { ok: true, data };
          services.logEvent("RUNTIME_REQUEST_FAILED");
          return errorReply("INTERNAL_ERROR");
        }
        if (channel === CHANNELS.getHealth) {
          const data = {
            component: "desktopRuntime" as const,
            status: "ready" as const,
            checkedAt: services.now().toISOString(),
          };
          if (isHealth(data)) return { ok: true, data };
          services.logEvent("RUNTIME_REQUEST_FAILED");
          return errorReply("INTERNAL_ERROR");
        }
        const url = allowedExternalUrl((args[0] as { target: unknown }).target);
        if (!url) return errorReply("INVALID_REQUEST");
        await services.openExternal(url);
        return { ok: true, data: null };
      } catch {
        services.logEvent("RUNTIME_REQUEST_FAILED");
        return errorReply("INTERNAL_ERROR");
      }
    };
  }
  return {
    [CHANNELS.getInfo]: handler(CHANNELS.getInfo),
    [CHANNELS.getHealth]: handler(CHANNELS.getHealth),
    [CHANNELS.openLink]: handler(CHANNELS.openLink),
  };
}
export function registerRuntimeIpc(
  ipc: { handle(channel: string, handler: RuntimeHandler): void },
  handlers: Record<Channel, RuntimeHandler>,
): void {
  for (const channel of Object.values(CHANNELS))
    ipc.handle(channel, handlers[channel]);
}
