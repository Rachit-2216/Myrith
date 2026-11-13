import {
  test as base,
  expect,
  _electron,
  type ElectronApplication,
  type Page,
} from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { resolve, relative, isAbsolute } from "node:path";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import AxeBuilder from "@axe-core/playwright";

const require = createRequire(import.meta.url);
const electronPath: string = require("electron");
const appRoot = resolve(import.meta.dirname, "../..");
type Fixtures = {
  desktop: {
    app: ElectronApplication;
    page: Page;
    environment: Record<string, string>;
  };
};
const test = base.extend<Fixtures>({
  // Playwright parses this destructured parameter to discover fixture dependencies.
  // eslint-disable-next-line no-empty-pattern
  desktop: async ({}, use) => {
    const cacheRoot = resolve(appRoot, ".cache");
    const { mkdir } = await import("node:fs/promises");
    await mkdir(cacheRoot, { recursive: true });
    const userData = await mkdtemp(resolve(cacheRoot, "e2e-"));
    const environment = Object.fromEntries(
      Object.entries(process.env).filter(
        (entry): entry is [string, string] =>
          entry[1] !== undefined && entry[0] !== "ELECTRON_RUN_AS_NODE",
      ),
    );
    environment.MYRITH_DEV_USER_DATA = userData;
    // The default executable resolver also installs Playwright's readiness
    // loader. An explicit path skips it and races app startup against CDP.
    const app = await _electron.launch({
      args: [appRoot],
      env: environment,
      timeout: 20_000,
    });
    try {
      const page = await app.firstWindow();
      await page.waitForFunction(() => document.readyState === "complete");
      await expect(
        page.getByRole("button", { name: "Recheck runtime", exact: true }),
      ).toBeVisible();
      await use({ app, page, environment });
    } finally {
      await app.close().catch(() => undefined);
      const child = relative(cacheRoot, userData);
      if (child && !child.startsWith("..") && !isAbsolute(child))
        await rm(userData, { recursive: true, force: true });
    }
  },
});

test("boots bundled production assets offline and keeps privileged APIs isolated", async ({
  desktop,
}) => {
  const { app, page } = desktop;
  expect(
    await app.evaluate(
      () => typeof Reflect.get(globalThis, "__playwright_run"),
    ),
  ).toBe("function");
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.context().setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Recheck runtime", exact: true }),
  ).toBeVisible();
  expect(page.url()).toBe("myrith://app/index.html#/");
  const runtime = await page.evaluate(async () => {
    const api = window.myrith;
    if (!api) throw new Error("Bridge missing");
    return {
      keys: Object.keys(api),
      appKeys: Object.keys(api.app),
      linkKeys: Object.keys(api.links),
      frozen:
        Object.isFrozen(api) &&
        Object.isFrozen(api.app) &&
        Object.isFrozen(api.links),
      node: typeof Reflect.get(window, "process"),
      require: typeof Reflect.get(window, "require"),
      ipc: typeof Reflect.get(window, "ipcRenderer"),
      info: await api.app.getInfo(),
      health: await api.app.getHealth(),
    };
  });
  expect(runtime.keys.sort()).toEqual(["app", "links"]);
  expect(runtime.appKeys.sort()).toEqual(["getHealth", "getInfo"]);
  expect(runtime.linkKeys).toEqual(["open"]);
  expect(runtime.frozen).toBe(true);
  expect([runtime.node, runtime.require, runtime.ipc]).toEqual([
    "undefined",
    "undefined",
    "undefined",
  ]);
  expect(runtime.info).toMatchObject({
    ok: true,
    data: {
      productName: "MYRITH",
      version: "0.1.0-alpha.1",
      environment: "production",
      platform: process.platform,
    },
  });
  expect(runtime.health).toMatchObject({
    ok: true,
    data: { component: "desktopRuntime", status: "ready" },
  });
  const preferences = await app.evaluate(({ BrowserWindow }) => {
    const contents = BrowserWindow.getAllWindows()[0]?.webContents;
    if (!contents) throw new Error("Main window missing");
    const getter: unknown = Reflect.get(contents, "getLastWebPreferences");
    if (typeof getter !== "function")
      throw new Error("Electron preference inspection unavailable");
    return Reflect.apply(getter, contents, []);
  });
  expect(preferences).toMatchObject({
    contextIsolation: true,
    sandbox: true,
    nodeIntegration: false,
    webSecurity: true,
    webviewTag: false,
    allowRunningInsecureContent: false,
  });
  const devToolsOpened = await app.evaluate(({ BrowserWindow }) => {
    const contents = BrowserWindow.getAllWindows()[0]?.webContents;
    if (!contents) throw new Error("Main window missing");
    contents.openDevTools();
    return contents.isDevToolsOpened();
  });
  expect(devToolsOpened).toBe(false);
  await page
    .getByRole("button", { name: "Recheck runtime", exact: true })
    .click();
  expect(errors).toEqual([]);
});

test("blocks scripts, network, navigation, new windows and permissions in Chromium", async ({
  desktop,
}) => {
  const { app, page } = desktop;
  const checks = await page.evaluate(async () => {
    const violations: string[] = [];
    document.addEventListener("securitypolicyviolation", (event) =>
      violations.push(event.effectiveDirective),
    );
    const script = document.createElement("script");
    script.textContent = "window.__inlineExecuted = true";
    document.head.append(script);
    const style = document.createElement("div");
    style.setAttribute("style", "position: fixed");
    document.body.append(style);
    const inlineStyleBlocked = getComputedStyle(style).position !== "fixed";
    style.remove();
    const popup = window.open("https://example.com", "_blank");
    let networkBlocked = false;
    try {
      await fetch("https://example.com");
    } catch {
      networkBlocked = true;
    }
    const notifications = await navigator.permissions.query({
      name: "notifications",
    });
    await new Promise((resolve) => setTimeout(resolve, 100));
    return {
      violations,
      scriptBlocked: Reflect.get(window, "__inlineExecuted") === undefined,
      inlineStyleBlocked,
      popupBlocked: popup === null,
      networkBlocked,
      notificationState: notifications.state,
    };
  });
  expect(checks.scriptBlocked).toBe(true);
  expect(checks.inlineStyleBlocked).toBe(true);
  expect(checks.popupBlocked).toBe(true);
  expect(checks.networkBlocked).toBe(true);
  expect(checks.notificationState).toBe("denied");
  expect(checks.violations).toContain("script-src-elem");
  expect(checks.violations).toContain("style-src-attr");
  await page.evaluate(() => {
    const link = document.createElement("a");
    link.href = "https://example.com";
    document.body.append(link);
    link.click();
    link.remove();
  });
  await expect.poll(() => page.url()).toBe("myrith://app/index.html#/");
  expect(
    await app.evaluate(
      ({ BrowserWindow }) => BrowserWindow.getAllWindows().length,
    ),
  ).toBe(1);
  await page.evaluate(() => {
    location.hash = "/future-screen";
  });
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Recheck runtime", exact: true }),
  ).toBeVisible();
});

test("validates actual bridge inputs and rejects another window as an IPC sender", async ({
  desktop,
}) => {
  const { app, page } = desktop;
  const invalid = await page.evaluate(async () => {
    const api = window.myrith;
    if (!api) throw new Error("Bridge missing");
    return Promise.all([
      Reflect.apply(api.app.getInfo, null, [{ arbitrary: true }]),
      Reflect.apply(api.links.open, null, ["https://example.com"]),
      Reflect.apply(api.links.open, null, ["website", "extra"]),
    ]);
  });
  for (const reply of invalid)
    expect(reply).toMatchObject({
      ok: false,
      error: { code: "INVALID_REQUEST" },
    });
  const unauthorized = await app.evaluate(async ({ BrowserWindow, app }) => {
    const main = BrowserWindow.getAllWindows()[0];
    if (!main) throw new Error("Main window missing");
    const preload = `${app.getAppPath()}/.vite/build/preload.cjs`;
    const hostile = new BrowserWindow({
      show: false,
      webPreferences: {
        preload,
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        session: main.webContents.session,
      },
    });
    try {
      await hostile.loadURL("myrith://app/index.html#/");
      return await hostile.webContents.executeJavaScript(
        "window.myrith.app.getInfo()",
      );
    } finally {
      hostile.destroy();
    }
  });
  expect(unauthorized).toMatchObject({
    ok: false,
    error: { code: "FORBIDDEN" },
  });
});

test("opens only named external destinations through the OS capability", async ({
  desktop,
}) => {
  const { app, page } = desktop;
  await app.evaluate(({ shell }) => {
    const calls: string[] = [];
    shell.openExternal = async (url) => {
      calls.push(url);
    };
    Object.defineProperty(globalThis, "__myrithExternalCalls", {
      value: calls,
      configurable: true,
    });
  });
  const replies = await page.evaluate(async () => {
    if (!window.myrith) throw new Error("Bridge missing");
    return [
      await window.myrith.links.open("website"),
      await window.myrith.links.open("repository"),
    ];
  });
  expect(replies).toEqual([
    { ok: true, data: null },
    { ok: true, data: null },
  ]);
  expect(
    await app.evaluate(() => Reflect.get(globalThis, "__myrithExternalCalls")),
  ).toEqual([
    "https://myrith.vercel.app/",
    "https://github.com/Rachit-2216/Myrith",
  ]);
});

test("shows recoverable IPC failures and retries without a blank renderer", async ({
  desktop,
}) => {
  const { app, page } = desktop;
  await app.evaluate(({ ipcMain }) =>
    ipcMain.removeHandler("myrith:app:get-health"),
  );
  await page
    .getByRole("button", { name: "Recheck runtime", exact: true })
    .click();
  await expect(page.getByRole("alert")).toBeVisible();
  await app.evaluate(({ ipcMain }) =>
    ipcMain.handle("myrith:app:get-health", () => ({
      ok: true,
      data: {
        component: "desktopRuntime",
        status: "ready",
        checkedAt: new Date().toISOString(),
      },
    })),
  );
  const retry = page
    .getByRole("button", { name: /try again|retry|recheck runtime/i })
    .first();
  await retry.click();
  await expect(
    page.getByRole("button", { name: "Recheck runtime", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("fits native window sizes with working keyboard focus and no clipped page", async ({
  desktop,
}, testInfo) => {
  const { app, page } = desktop;
  const sizes: unknown[] = [];
  // Capture settled UI rather than a low-opacity frame in its arrival animation.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) =>
          Number.isFinite(animation.effect?.getTiming().iterations),
        )
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
  for (const [width, height, label] of [
    [980, 680, "compact"],
    [1360, 900, "standard"],
    [1920, 1080, "large"],
  ] as const) {
    await app.evaluate(
      ({ BrowserWindow }, size) =>
        BrowserWindow.getAllWindows()[0]?.setSize(size.width, size.height),
      { width, height },
    );
    const measured = await app.evaluate(({ BrowserWindow, screen }) => {
      const window = BrowserWindow.getAllWindows()[0];
      if (!window) throw new Error("Main window missing");
      return {
        bounds: window.getBounds(),
        contentBounds: window.getContentBounds(),
        scaleFactor: screen.getDisplayMatching(window.getBounds()).scaleFactor,
      };
    });
    // Windows can round a DIP to a physical pixel at fractional display scales.
    expect(Math.abs(measured.bounds.width - width)).toBeLessThanOrEqual(2);
    expect(Math.abs(measured.bounds.height - height)).toBeLessThanOrEqual(2);
    sizes.push({ requested: { width, height }, label, measured });
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
    await expect(
      page.getByRole("button", { name: "Recheck runtime", exact: true }),
    ).toBeInViewport();
    await page.screenshot({
      path: testInfo.outputPath(`${label}.png`),
      fullPage: true,
    });
  }
  await testInfo.attach("native-window-dimensions", {
    body: Buffer.from(JSON.stringify(sizes, null, 2)),
    contentType: "application/json",
  });
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to workspace" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Recheck runtime", exact: true }),
  ).toBeFocused();
});

test("has no automated WCAG A/AA violations and honors reduced motion", async ({
  desktop,
}) => {
  const { page } = desktop;
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(
    await page
      .locator(".welcome-copy")
      .evaluate((element) => getComputedStyle(element).animationName),
  ).toBe("none");
  // Electron cannot create axe's separate aggregation tab. The app prohibits all
  // subframes, so the supported single-document mode covers its entire UI.
  const accessibility = await new AxeBuilder({ page })
    .setLegacyMode()
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
});

test("handles an actual renderer crash with a redacted recovery dialog and clean exit", async ({
  desktop,
}) => {
  const { app } = desktop;
  let output = "";
  app.process().stdout?.on("data", (chunk) => {
    output += String(chunk);
  });
  app.process().stderr?.on("data", (chunk) => {
    output += String(chunk);
  });
  await app.evaluate(({ dialog }) => {
    dialog.showErrorBox = (title, message) => {
      process.stdout.write(
        `MYRITH_RECOVERY ${JSON.stringify({ title, message })}\n`,
      );
    };
  });
  const exited = new Promise<number | null>((resolveExit) =>
    app.process().once("close", resolveExit),
  );
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]?.webContents.forcefullyCrashRenderer(),
  );
  expect(await exited).toBe(0);
  expect(output).toContain("[MYRITH] FATAL RENDERER_FAILED");
  expect(output).toContain("MYRITH_RECOVERY");
  expect(output).toContain("Close the app and try again.");
});

test("a second launch restores the existing window and closing it exits", async ({
  desktop,
}) => {
  const { app, environment } = desktop;
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]?.minimize(),
  );
  const exitCode = await new Promise<number | null>((resolveExit, reject) => {
    const second = spawn(electronPath, [appRoot], {
      env: environment,
      stdio: "ignore",
      windowsHide: true,
    });
    second.once("error", reject);
    second.once("exit", resolveExit);
  });
  expect(exitCode).toBe(0);
  await expect
    .poll(() =>
      app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()[0]?.isMinimized(),
      ),
    )
    .toBe(false);
  expect(
    await app.evaluate(
      ({ BrowserWindow }) => BrowserWindow.getAllWindows().length,
    ),
  ).toBe(1);
  const exited = new Promise<number | null>((resolveExit) =>
    app.process().once("exit", resolveExit),
  );
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]?.close(),
  );
  expect(await exited).toBe(0);
});
