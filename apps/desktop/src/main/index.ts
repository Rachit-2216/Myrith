import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  protocol,
  session,
  shell,
  safeStorage,
  powerMonitor,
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
import {VaultController} from "./vault/controller";
import {workerStorageFactory} from "./vault/worker-client";
import {CredentialStore} from "./vault/credentials";
import {UiPreferenceStore} from "./vault/preferences";
import {createVaultHandlers} from "./vault/ipc";
import {createBankingHandlers} from "./banking/ipc";
import {createFinanceHandlers} from "./finance/ipc";
import {qualifyFinancialCore} from "./finance/qualification";
import {VAULT_CHANGED} from "../shared/vault-api";
import {TEST_VAULT_CHANNELS,isTestRequest,type TestSecureRecord} from "../shared/vault-diagnostics";
import {vaultFailure} from "../shared/vault-contracts";
import {VaultError,type VaultSession} from "../shared/vault-types";
import {isTrustedSender} from "./policy";
import {randomBytes} from "node:crypto";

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
let vault:VaultController|undefined;
let vaultQuitStarted=false;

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
      webPreferences: { ...options.webPreferences, session: runtimeSession,
        additionalArguments:!app.isPackaged && process.env.MYRITH_VAULT_TEST_MODE==="1"?["--myrith-vault-test-preload"]:[],
      },
    });
    mainWindow = window;
    window.setMenuBarVisibility(false);
    window.on("closed", () => {
      void vault?.lock();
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
  const testRoot=!app.isPackaged && process.env.MYRITH_DEV_USER_DATA?path.join(process.env.MYRITH_DEV_USER_DATA,"protected-data"):undefined;
  const localData=process.platform==="win32"?process.env.LOCALAPPDATA:undefined;
  const dataRoot=testRoot??(localData && path.isAbsolute(localData) && !localData.startsWith("\\\\")?path.join(localData,app.isPackaged?"MYRITH":"MYRITH-Development","protected-data"):path.join(app.getPath("userData"),"protected-data"));
  const credentials=new CredentialStore({
    available:async()=>process.platform==="win32" && await safeStorage.isAsyncEncryptionAvailable(),
    encrypt:value=>safeStorage.encryptStringAsync(value),
    decrypt:async value=>(await safeStorage.decryptStringAsync(value)).result,
  });
  vault=new VaultController({root:dataRoot,storage:workerStorageFactory(path.join(__dirname,"vault-worker.cjs")),credentials,
    changed:status=>{if(mainWindow && !mainWindow.isDestroyed())mainWindow.webContents.send(VAULT_CHANGED,status);},
  });
  await vault.initialize();
  const preferences=new UiPreferenceStore(dataRoot);await preferences.initialize();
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
  const handlers=createVaultHandlers({controller:vault,preferences,currentContents:()=>mainWindow && !mainWindow.isDestroyed()?mainWindow.webContents:null,devServerUrl,
    chooseBackup:async()=>{const result=await dialog.showSaveDialog(mainWindow!,{title:"Create encrypted MYRITH backup",defaultPath:"MYRITH.myrith-backup",filters:[{name:"Encrypted MYRITH backup",extensions:["myrith-backup"]}],properties:["showOverwriteConfirmation"]});return result.canceled?undefined:result.filePath;},
    chooseRestore:async()=>{const result=await dialog.showOpenDialog(mainWindow!,{title:"Restore encrypted MYRITH backup",filters:[{name:"Encrypted MYRITH backup",extensions:["myrith-backup"]}],properties:["openFile"]});return result.canceled?undefined:result.filePaths[0];},
    confirmRestore:async()=>{const result=await dialog.showMessageBox(mainWindow!,{type:"warning",title:"Replace the active vault?",message:"Restore this backup as your active personal vault?",detail:"The current encrypted vault will be kept as one previous generation for recovery. Older internal rollback generations are removed. Exported backup files are not deleted.",buttons:["Cancel","Restore active vault"],defaultId:0,cancelId:0,noLink:true});return result.response===1;},
  });
  for(const [channel,handler] of Object.entries(handlers))ipcMain.handle(channel,handler);
  for(const [channel,handler] of Object.entries(createBankingHandlers({controller:vault,currentContents:()=>mainWindow && !mainWindow.isDestroyed()?mainWindow.webContents:null,devServerUrl})))ipcMain.handle(channel,handler);
  for(const [channel,handler] of Object.entries(createFinanceHandlers({controller:vault,currentContents:()=>mainWindow && !mainWindow.isDestroyed()?mainWindow.webContents:null,devServerUrl,verifySynthetic:session=>qualifyFinancialCore(vault!,session,workerStorageFactory(path.join(__dirname,"vault-worker.cjs")),credentials)})))ipcMain.handle(channel,handler);
  if(!app.isPackaged && process.env.MYRITH_VAULT_TEST_MODE==="1"){
    for(const channel of Object.values(TEST_VAULT_CHANNELS))ipcMain.handle(channel,async(event,...args:unknown[])=>{
      if(!isTrustedSender(event,mainWindow?.webContents??null,devServerUrl))return vaultFailure("OPERATION_NOT_AUTHORIZED");
      if(!isTestRequest(channel,args))return vaultFailure("INVALID_REQUEST");
      const p=args[0] as {session:VaultSession;record?:TestSecureRecord;id?:string};
      try{
        if(channel===TEST_VAULT_CHANNELS.write){await vault!.writeSecureTestRecord(p.session,p.record!);return {ok:true,data:true};}
        if(channel===TEST_VAULT_CHANNELS.read)return {ok:true,data:await vault!.readSecureTestRecord(p.session,p.id!)??null};
        if(channel===TEST_VAULT_CHANNELS.credential)return {ok:true,data:await vault!.exerciseCredentialForTest(p.session,"synthetic-owned-token-"+randomBytes(16).toString("base64"))};
        await vault!.exerciseDeniedEgressForTest(p.session);return {ok:true,data:true};
      }catch(error){return vaultFailure(error instanceof VaultError?error.code:"STORAGE_UNAVAILABLE");}
    });
  }
  const lockForSystemEvent=()=>{void vault?.lock();};
  powerMonitor.on("suspend",lockForSystemEvent);powerMonitor.on("lock-screen",lockForSystemEvent);powerMonitor.on("resume",lockForSystemEvent);
  const lockTimer=setInterval(()=>{void vault?.tick(powerMonitor.getSystemIdleTime()).catch(()=>undefined);},1000);lockTimer.unref();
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
  app.on("before-quit", (event) => {
    quitting = true;
    if(vault && !vaultQuitStarted){event.preventDefault();vaultQuitStarted=true;void vault.lock().finally(()=>app.quit());}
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
