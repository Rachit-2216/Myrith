import type { BrowserWindowConstructorOptions } from "electron";

interface FocusableWindow {
  isDestroyed(): boolean;
  isMinimized(): boolean;
  restore(): void;
  show(): void;
  focus(): void;
}
export function focusExistingWindow(window: FocusableWindow | null): boolean {
  if (!window || window.isDestroyed()) return false;
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
  return true;
}
export function claimSingleInstance(application: {
  requestSingleInstanceLock(): boolean;
  quit(): void;
}): boolean {
  if (application.requestSingleInstanceLock()) return true;
  application.quit();
  return false;
}
export function secureWindowOptions(
  preload: string,
  icon: string,
  development: boolean,
): BrowserWindowConstructorOptions {
  return {
    title: "MYRITH",
    width: 1360,
    height: 900,
    minWidth: 980,
    minHeight: 680,
    frame: true,
    show: false,
    icon,
    backgroundColor: "#252B30",
    autoHideMenuBar: true,
    webPreferences: {
      preload,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      webviewTag: false,
      allowRunningInsecureContent: false,
      devTools: development,
      navigateOnDragDrop: false,
      spellcheck: false,
    },
  };
}
