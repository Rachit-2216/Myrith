import { describe, expect, it } from "vitest";
import { CHANNELS, errorReply } from "../../src/shared/ipc-contracts";
import {
  createRuntimeHandlers,
  registerRuntimeIpc,
} from "../../src/main/runtime-service";
import {
  claimSingleInstance,
  focusExistingWindow,
  secureWindowOptions,
} from "../../src/main/window-lifecycle";

function fixture() {
  const frame = { url: "myrith://app/index.html#/" };
  const contents = { mainFrame: frame, isDestroyed: () => false };
  const calls: string[] = [];
  const handlers = createRuntimeHandlers({
    currentContents: () => contents,
    devServerUrl: "",
    getVersion: () => "0.1.0-alpha.1",
    platform: "win32",
    arch: "x64",
    versions: { electron: "45", chrome: "150", node: "22" },
    now: () => new Date("2026-11-13T01:02:03.000Z"),
    openExternal: async (url) => {
      calls.push(url);
    },
    logEvent: () => {},
  });
  return {
    frame,
    contents,
    calls,
    handlers,
    event: { sender: contents, senderFrame: frame },
  };
}

describe("runtime service and real IPC registration adapter", () => {
  it("returns authoritative app version and health through separate channels", async () => {
    const { handlers, event } = fixture();
    const info = await handlers[CHANNELS.getInfo](event, {
      protocolVersion: 1,
    });
    expect(info).toMatchObject({
      ok: true,
      data: {
        productName: "MYRITH",
        version: "0.1.0-alpha.1",
        environment: "production",
      },
    });
    expect(
      await handlers[CHANNELS.getHealth](event, { protocolVersion: 1 }),
    ).toEqual({
      ok: true,
      data: {
        component: "desktopRuntime",
        status: "ready",
        checkedAt: "2026-11-13T01:02:03.000Z",
      },
    });
  });
  it("rejects untrusted senders and malformed requests before side effects", async () => {
    const { handlers, event, calls } = fixture();
    expect(
      await handlers[CHANNELS.openLink](
        { ...event, senderFrame: { ...event.senderFrame } },
        { protocolVersion: 1, target: "website" },
      ),
    ).toEqual(errorReply("FORBIDDEN"));
    expect(
      await handlers[CHANNELS.openLink](event, {
        protocolVersion: 1,
        target: "website",
        url: "https://evil.example",
      }),
    ).toEqual(errorReply("INVALID_REQUEST"));
    expect(
      await handlers[CHANNELS.openLink](
        event,
        { protocolVersion: 1, target: "website" },
        "extra",
      ),
    ).toEqual(errorReply("INVALID_REQUEST"));
    expect(calls).toEqual([]);
    expect(
      await handlers[CHANNELS.openLink](event, {
        protocolVersion: 1,
        target: "website",
      }),
    ).toEqual({ ok: true, data: null });
    expect(calls).toEqual(["https://myrith.vercel.app/"]);
  });
  it("registers only named channels with the IPC implementation", () => {
    const { handlers } = fixture();
    const channels: string[] = [];
    registerRuntimeIpc(
      {
        handle: (channel) => {
          channels.push(channel);
        },
      },
      handlers,
    );
    expect(channels).toEqual(Object.values(CHANNELS));
  });
  it("normalizes internal errors and never sends an exception to the renderer", async () => {
    const { event, contents } = fixture();
    const codes: string[] = [];
    const handlers = createRuntimeHandlers({
      currentContents: () => contents,
      devServerUrl: "",
      getVersion: () => {
        throw new Error("secret-path");
      },
      platform: "win32",
      arch: "x64",
      versions: {},
      now: () => new Date(),
      openExternal: async () => {},
      logEvent: (code) => codes.push(code),
    });
    expect(
      await handlers[CHANNELS.getInfo](event, { protocolVersion: 1 }),
    ).toEqual(errorReply("INTERNAL_ERROR"));
    expect(codes).toEqual(["RUNTIME_REQUEST_FAILED"]);
  });
});

describe("single-instance window lifecycle", () => {
  it("quits the second process when the application lock belongs to the first", () => {
    let quits = 0;
    expect(
      claimSingleInstance({
        requestSingleInstanceLock: () => false,
        quit: () => {
          quits++;
        },
      }),
    ).toBe(false);
    expect(quits).toBe(1);
    expect(
      claimSingleInstance({
        requestSingleInstanceLock: () => true,
        quit: () => {
          quits++;
        },
      }),
    ).toBe(true);
    expect(quits).toBe(1);
  });
  it("configures a native, sandboxed window and keeps production DevTools disabled", () => {
    const options = secureWindowOptions("preload.cjs", "myrith.ico", false);
    expect(options).toMatchObject({
      width: 1360,
      height: 900,
      minWidth: 980,
      minHeight: 680,
      show: false,
      frame: true,
      title: "MYRITH",
      backgroundColor: "#252B30",
    });
    expect(options.webPreferences).toMatchObject({
      preload: "preload.cjs",
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      nodeIntegration: false,
      nodeIntegrationInSubFrames: false,
      webviewTag: false,
      allowRunningInsecureContent: false,
      devTools: false,
    });
    expect(
      secureWindowOptions("preload.cjs", "myrith.ico", true).webPreferences
        ?.devTools,
    ).toBe(true);
  });
  it("restores a minimized existing window before showing and focusing it", () => {
    const calls: string[] = [];
    const window = {
      isDestroyed: () => false,
      isMinimized: () => true,
      restore: () => calls.push("restore"),
      show: () => calls.push("show"),
      focus: () => calls.push("focus"),
    };
    expect(focusExistingWindow(window)).toBe(true);
    expect(calls).toEqual(["restore", "show", "focus"]);
    expect(focusExistingWindow(null)).toBe(false);
    expect(focusExistingWindow({ ...window, isDestroyed: () => true })).toBe(
      false,
    );
  });
});
