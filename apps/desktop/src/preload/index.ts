import { contextBridge, ipcRenderer } from "electron";
import { createBridge } from "./bridge";

if (process.isMainFrame) {
  contextBridge.exposeInMainWorld(
    "myrith",
    createBridge((channel, payload) => ipcRenderer.invoke(channel, payload)),
  );
}
