import { contextBridge, ipcRenderer } from "electron";
import { createBridge } from "./bridge";

if (process.isMainFrame) {
  contextBridge.exposeInMainWorld(
    "myrith",
    createBridge((channel, payload) => ipcRenderer.invoke(channel, payload),(channel,listener)=>{
      const handler=(_event:Electron.IpcRendererEvent,payload:unknown)=>listener(payload);
      ipcRenderer.on(channel,handler);return ()=>{ipcRenderer.removeListener(channel,handler);};
    },process.argv.includes("--myrith-vault-test-preload")),
  );
}
