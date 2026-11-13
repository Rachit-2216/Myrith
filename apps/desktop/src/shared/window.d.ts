import type { MyrithApi } from "./ipc-contracts";

declare global {
  interface Window {
    readonly myrith?: MyrithApi;
  }
}
export {};
