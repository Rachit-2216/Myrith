import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  protocol,
  session,
  shell,
  type Session,
  type WebContents,
} from "electron";
import path from "node:path";
import { collectAssetAllowlist, createAssetHandler } from "./asset-protocol";
import { isPackagedDebugLaunchBlocked } from "./debug-launch-policy";
import {
  APPLICATION_ID,
  APPLICATION_URL,
  contentSecurityPolicy,
  isTrustedDocument,
  runtimeEnvironment,
  shouldAllowNetwork,
} from "./policy";
import { createRuntimeHandlers, registerRuntimeIpc } from "./runtime-service";
import { createRuntimeLogger, type FatalRuntimeLogCode } from "./runtime-log";
import {
  claimSingleInstance,
  focusExistingWindow,
  secureWindowOptions,
} from "./window-lifecycle";
import type { RuntimePlatform } from "../shared/ipc-contracts";

declare const MAIN_WINDOW_VITE_DEV_SERVER_URL: string | undefined;
declare const MAIN_WINDOW_VITE_NAME: string;

app.setName("MYRITH");
app.setAppUserModelId(APPLICATION_ID);
let logEvent = createRuntimeLogger(false);

// Reject packaged debug launches before scheme registration, IPC or window creation.
// Unpackaged Electron retains the switches required by development and Playwright.
const debugLaunchBlocked = isPackagedDebugLaunchBlocked(
  app.isPackaged,
  (name) => app.commandLine.hasSwitch(name),
);
if (debugLaunchBlocked) {
  logEvent("DEBUG_LAUNCH_REJECTED");
  app.exit(1);
} else {
  // Scheme privileges must be registered before ready; none bypass browser CSP.
  protocol.registerSchemesAsPrivileged([
    {
      scheme: "myrith",
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
        allowServiceWorkers: false,
      },
    },
  ]);
}

let mainWindow: BrowserWindow | null = null;
let creatingWindow: Promise<void> | null = null;
let runtimeSession: Session;
let devServerUrl = "";
let failing = false;
let quitting = false;
let startup: Promise<void>;

function fail(code: FatalRuntimeLogCode): void {
  if (failing || quitting) return;
  failing = true;
  logEvent(code);
  try {
    dialog.showErrorBox(
      "MYRITH — Unable to start",
      "MYRITH could not open its desktop workspace. Close the app and try again. If the problem continues, reinstall your local build.",
    );
  } finally {
    mainWindow?.destroy();
    app.quit();
  }
}

function secureContents(contents: WebContents): void {
  contents.setWindowOpenHandler(() => {
    logEvent("POPUP_BLOCKED");
    return { action: "deny" };
  });
  contents.on("will-attach-webview", (event) => {
    event.preventDefault();
    logEvent("WEBVIEW_BLOCKED");
  });
  contents.on("will-navigate", (details) => {
    if (
      contents !== mainWindow?.webContents ||
      !isTrustedDocument(details.url, devServerUrl)
    ) {
      details.preventDefault();
      logEvent("NAVIGATION_BLOCKED");
    }
  });
  contents.on("will-frame-navigate", (details) => {
    if (
      !details.isMainFrame ||
      contents !== mainWindow?.webContents ||
      !isTrustedDocument(details.url, devServerUrl)
    ) {
      details.preventDefault();
      logEvent("NAVIGATION_BLOCKED");
    }
  });
  contents.on("will-redirect", (details) => {
    details.preventDefault();
    logEvent("NAVIGATION_BLOCKED");
  });
  contents.on("select-bluetooth-device", (event, _devices, callback) => {
    event.preventDefault();
    callback("");
  });
}

function secureSession(ses: Session): void {
  ses.setPermissionRequestHandler((_contents, _permission, callback) =>
    callback(false),
  );
  ses.setPermissionCheckHandler(() => false);
  ses.setDevicePermissionHandler(() => false);
  ses.setDisplayMediaRequestHandler((_request, callback) => callback(null));
  ses.on("select-usb-device", (event) => event.preventDefault());
  ses.on("select-hid-device", (event) => event.preventDefault());
  ses.on("select-serial-port", (event) => event.preventDefault());
  ses.on("will-download", (event) => {
    event.preventDefault();
    logEvent("DOWNLOAD_BLOCKED");
  });
  ses.webRequest.onBeforeRequest(
    { urls: ["<all_urls>"] },
    (details, callback) => {
      callback({ cancel: !shouldAllowNetwork(details.url, devServerUrl) });
    },
  );
  ses.webRequest.onHeadersReceived((details, callback) => {
    if (details.resourceType !== "mainFrame") {
      callback({});
      return;
    }
    const headers = { ...details.responseHeaders };
    for (const name of Object.keys(headers))
      if (name.toLowerCase() === "content-security-policy")
        delete headers[name];
    callback({
      responseHeaders: {
        ...headers,
        "Content-Security-Policy": [contentSecurityPolicy(devServerUrl)],
        "X-Content-Type-Options": ["nosniff"],
        "Cross-Origin-Opener-Policy": ["same-origin"],
      },
    });
  });
}

async function createMainWindow(): Promise<void> {
  if (quitting || failing) return;
  if (creatingWindow) return creatingWindow;
  if (focusExistingWindow(mainWindow)) return;
  creatingWindow = (async () => {
    const options = secureWindowOptions(
      path.join(__dirname, "preload.cjs"),
      path.join(app.getAppPath(), "assets", "icons", "myrith.ico"),
      !!devServerUrl,
    );
    const window = new BrowserWindow({
      ...options,
      webPreferences: { ...options.webPreferences, session: runtimeSession },
    });
    mainWindow = window;
    window.setMenuBarVisibility(false);
    window.on("closed", () => {
      if (mainWindow === window) mainWindow = null;
    });
    window.webContents.on("preload-error", () => fail("PRELOAD_FAILED"));
    window.webContents.on("render-process-gone", () => fail("RENDERER_FAILED"));
    window.webContents.on(
      "did-fail-load",
      (_event, code, _description, _url, isMainFrame) => {
        if (isMainFrame && code !== -3) fail("DOCUMENT_LOAD_FAILED");
      },
    );
    try {
      await window.loadURL(
        devServerUrl
          ? `${devServerUrl.replace(/\/$/, "")}/#/`
          : APPLICATION_URL,
      );
      if (!window.isDestroyed() && !failing && !quitting) window.show();
    } catch {
      fail("DOCUMENT_LOAD_FAILED");
    }
  })();
  try {
    await creatingWindow;
  } finally {
    creatingWindow = null;
  }
}

async function start(): Promise<void> {
  // Compile-time Vite URL is deliberately unavailable in a production build.
  const configuredDevUrl =
    typeof MAIN_WINDOW_VITE_DEV_SERVER_URL === "string"
      ? MAIN_WINDOW_VITE_DEV_SERVER_URL
      : "";
  const environment = runtimeEnvironment(app.isPackaged, configuredDevUrl);
  devServerUrl = environment === "development" ? configuredDevUrl : "";
  logEvent = createRuntimeLogger(environment === "development");
  Menu.setApplicationMenu(null);
  runtimeSession = session.fromPartition("myrith-runtime");
  secureSession(runtimeSession);
  if (!devServerUrl) {
    const rendererRoot = path.resolve(
      __dirname,
      "..",
      "renderer",
      MAIN_WINDOW_VITE_NAME,
    );
    const allowlist = await collectAssetAllowlist(rendererRoot);
    runtimeSession.protocol.handle(
      "myrith",
      createAssetHandler(rendererRoot, allowlist, logEvent),
    );
  }
  registerRuntimeIpc(
    ipcMain,
    createRuntimeHandlers({
      currentContents: () =>
        mainWindow && !mainWindow.isDestroyed() ? mainWindow.webContents : null,
      devServerUrl,
      getVersion: () => app.getVersion(),
      platform: process.platform as RuntimePlatform,
      arch: process.arch,
      versions: process.versions,
      now: () => new Date(),
      openExternal: (url) => shell.openExternal(url),
      logEvent,
    }),
  );
  await createMainWindow();
  if (!failing && !quitting) logEvent("RUNTIME_READY");
}

// This development-only override supports isolated runtime tests. It is never exposed over IPC.
if (
  !debugLaunchBlocked &&
  !app.isPackaged &&
  process.env.MYRITH_DEV_USER_DATA
) {
  const testUserData = process.env.MYRITH_DEV_USER_DATA;
  if (path.isAbsolute(testUserData)) app.setPath("userData", testUserData);
}

if (!debugLaunchBlocked && claimSingleInstance(app)) {
  app.on("before-quit", () => {
    quitting = true;
  });
  app.on("web-contents-created", (_event, contents) =>
    secureContents(contents),
  );
  app.on(
    "certificate-error",
    (event, _contents, _url, _error, _certificate, callback) => {
      event.preventDefault();
      callback(false);
    },
  );
  app.on("login", (event) => event.preventDefault());
  // A second launch or macOS activation can arrive while assets are still being
  // prepared. Wait for the full bootstrap before creating or showing a window.
  app.on("second-instance", () => {
    void startup.then(createMainWindow).catch(() => fail("STARTUP_FAILED"));
  });
  app.on("activate", () => {
    if (app.isReady())
      void startup.then(createMainWindow).catch(() => fail("STARTUP_FAILED"));
  });
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
  process.on("uncaughtException", () => fail("UNHANDLED_FAILURE"));
  process.on("unhandledRejection", () => fail("UNHANDLED_FAILURE"));
  startup = app
    .whenReady()
    .then(start)
    .catch(() => fail("STARTUP_FAILED"));
}
