import { describe, expect, it } from "vitest";
import {
  CHANNELS,
  errorReply,
  isAppInfo,
  isHealth,
  isReply,
  isRequest,
} from "../../src/shared/ipc-contracts";
import { createBridge } from "../../src/preload/bridge";

const info = {
  productName: "MYRITH",
  version: "0.1.0-alpha.1",
  platform: "win32",
  arch: "x64",
  environment: "production",
  runtime: { electron: "45.3.1", chromium: "150", node: "22" },
};

describe("strict IPC contracts", () => {
  it("accepts exactly the versioned request for each named operation", () => {
    expect(isRequest(CHANNELS.getInfo, [{ protocolVersion: 1 }])).toBe(true);
    expect(
      isRequest(CHANNELS.openLink, [
        { protocolVersion: 1, target: "repository" },
      ]),
    ).toBe(true);
    for (const args of [
      [],
      [null],
      [{ protocolVersion: 2 }],
      [{ protocolVersion: 1, target: "website" }],
      [{ protocolVersion: 1 }, null],
    ]) {
      expect(isRequest(CHANNELS.getInfo, args)).toBe(false);
    }
    for (const target of [
      "https://evil.example",
      "__proto__",
      "toString",
      null,
    ])
      expect(
        isRequest(CHANNELS.openLink, [{ protocolVersion: 1, target }]),
      ).toBe(false);
    expect(isRequest("arbitrary-channel", [{ protocolVersion: 1 }])).toBe(
      false,
    );
  });
  it("rejects malformed results and unexpected result fields", () => {
    expect(isAppInfo(info)).toBe(true);
    expect(isAppInfo({ ...info, platform: "other" })).toBe(false);
    expect(isAppInfo({ ...info, env: {} })).toBe(false);
    expect(
      isAppInfo({ ...info, runtime: { ...info.runtime, secret: "no" } }),
    ).toBe(false);
    expect(
      isHealth({
        component: "desktopRuntime",
        status: "ready",
        checkedAt: "2026-11-13T01:02:03.000Z",
      }),
    ).toBe(true);
    expect(
      isHealth({
        component: "desktopRuntime",
        status: "ready",
        checkedAt: "yesterday",
      }),
    ).toBe(false);
    expect(isReply({ ok: true, data: info }, isAppInfo)).toBe(true);
    expect(
      isReply(
        {
          ok: false,
          error: {
            code: "INTERNAL_ERROR",
            message: "Generic",
            retryable: true,
          },
          extra: 1,
        },
        isAppInfo,
      ),
    ).toBe(false);
    expect(
      isReply(
        {
          ok: false,
          error: { code: "UNKNOWN", message: "Generic", retryable: true },
        },
        isAppInfo,
      ),
    ).toBe(false);
  });
});

describe("sandbox preload bridge", () => {
  it("exposes only frozen named operations and sends exact payloads", async () => {
    const sent: unknown[][] = [];
    const api = createBridge(async (...args) => {
      sent.push(args);
      return { ok: true, data: info };
    });
    expect(Object.keys(api)).toEqual(["app", "links", "vault", "ui", "finance", "banking"]);
    expect(
      Object.isFrozen(api) &&
        Object.isFrozen(api.app) &&
        Object.isFrozen(api.links),
    ).toBe(true);
    expect(await api.app.getInfo()).toEqual({ ok: true, data: info });
    expect(sent).toEqual([[CHANNELS.getInfo, { protocolVersion: 1 }]]);
  });
  it("rejects extra arguments before transport", async () => {
    let invoked = false;
    const api = createBridge(async () => {
      invoked = true;
      return null;
    });
    expect(await Reflect.apply(api.app.getInfo, null, ["extra"])).toEqual(
      errorReply("INVALID_REQUEST"),
    );
    expect(
      await Reflect.apply(api.links.open, null, ["website", "extra"]),
    ).toEqual(errorReply("INVALID_REQUEST"));
    expect(
      await Reflect.apply(api.links.open, null, ["https://evil.example"]),
    ).toEqual(errorReply("INVALID_REQUEST"));
    expect(invoked).toBe(false);
  });
  it("normalizes transport failures and malformed replies without leaking details", async () => {
    const failing = createBridge(async () => {
      throw new Error("SECRET_USER_PATH");
    });
    expect(await failing.app.getInfo()).toEqual(
      errorReply("RUNTIME_UNAVAILABLE"),
    );
    const malformed = createBridge(async () => ({
      ok: true,
      data: { ...info, secret: "no" },
    }));
    expect(await malformed.app.getInfo()).toEqual(errorReply("INTERNAL_ERROR"));
    const hostileError = createBridge(async () => ({
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "SECRET_USER_PATH",
        retryable: false,
      },
    }));
    expect(JSON.stringify(await hostileError.app.getInfo())).not.toContain(
      "SECRET_USER_PATH",
    );
  });
});
