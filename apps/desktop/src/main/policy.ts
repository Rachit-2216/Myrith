import type { RuntimeEnvironment } from "../shared/ipc-contracts";

export const DEVELOPMENT_ORIGIN = "http://127.0.0.1:5173";
export const APPLICATION_URL = "myrith://app/index.html#/";
export const APPLICATION_ID = "io.github.rachit2216.myrith";

export function runtimeEnvironment(
  isPackaged: boolean,
  devServerUrl: string,
): RuntimeEnvironment {
  if (isPackaged || !devServerUrl) return "production";
  if (
    devServerUrl !== DEVELOPMENT_ORIGIN &&
    devServerUrl !== `${DEVELOPMENT_ORIGIN}/`
  )
    throw new Error("INVALID_DEVELOPMENT_ORIGIN");
  return "development";
}
export function isTrustedDocument(url: string, devServerUrl: string): boolean {
  const document = url.split("#", 1)[0];
  return devServerUrl
    ? document === `${DEVELOPMENT_ORIGIN}/` ||
        document === `${DEVELOPMENT_ORIGIN}/index.html`
    : document === "myrith://app/index.html";
}
export interface RuntimeFrame {
  readonly url: string;
}
export interface RuntimeContents {
  readonly mainFrame: RuntimeFrame;
  isDestroyed(): boolean;
}
export interface RuntimeEvent {
  readonly sender: RuntimeContents;
  readonly senderFrame: RuntimeFrame | null;
}
export function isTrustedSender(
  event: RuntimeEvent,
  contents: RuntimeContents | null,
  devServerUrl: string,
): boolean {
  return (
    contents !== null &&
    !contents.isDestroyed() &&
    event.sender === contents &&
    event.senderFrame !== null &&
    event.senderFrame === contents.mainFrame &&
    isTrustedDocument(event.senderFrame.url, devServerUrl)
  );
}
export function allowedExternalUrl(target: unknown): string | null {
  if (target === "website") return "https://myrith.vercel.app/";
  if (target === "repository") return "https://github.com/Rachit-2216/Myrith";
  return null;
}
export function shouldAllowNetwork(url: string, devServerUrl: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.username || parsed.password) return false;
    if (parsed.protocol === "myrith:") return parsed.host === "app";
    return (
      !!devServerUrl &&
      (parsed.origin === DEVELOPMENT_ORIGIN ||
        parsed.origin === "ws://127.0.0.1:5173")
    );
  } catch {
    return false;
  }
}
export function contentSecurityPolicy(devServerUrl: string): string {
  const nonce = devServerUrl ? " 'nonce-myrith-development'" : "";
  return [
    "default-src 'none'",
    `script-src 'self'${nonce}`,
    `style-src 'self'${nonce}`,
    "img-src 'self'",
    "font-src 'self'",
    `connect-src ${devServerUrl ? `${DEVELOPMENT_ORIGIN} ws://127.0.0.1:5173` : "'none'"}`,
    "object-src 'none'",
    "base-uri 'none'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'none'",
    "worker-src 'none'",
    "media-src 'none'",
    "manifest-src 'none'",
  ].join("; ");
}
