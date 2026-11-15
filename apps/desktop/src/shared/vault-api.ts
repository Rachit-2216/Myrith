import type { VaultReply, VaultSession, VaultStatus } from "./vault-types";
export type UiPreferences={version:1;theme:"dark"|"light";collapsed:boolean;density:"comfortable"|"compact";locale:"en-IN"|"en-US";language:"auto"|"en"|"hi";shortcuts:Record<string,string>};
export type UiPreferencePatch=Partial<Omit<UiPreferences,"version">>;
export type FileOperationResult={cancelled:boolean;status:VaultStatus};
export interface VaultApi {
  getStatus():Promise<VaultReply<VaultStatus>>;
  create(input:{name:string;passphrase:string}):Promise<VaultReply<VaultStatus>>;
  unlock(input:{passphrase:string}):Promise<VaultReply<VaultStatus>>;
  lock():Promise<VaultReply<VaultStatus>>;
  selectWorkspace(workspace:"demo"|"personal"):Promise<VaultReply<VaultStatus>>;
  changePassphrase(input:{session:VaultSession;oldPassphrase:string;newPassphrase:string}):Promise<VaultReply<VaultStatus>>;
  setAutoLock(input:{session:VaultSession;minutes:number}):Promise<VaultReply<VaultStatus>>;
  backup(input:{session:VaultSession;passphrase:string}):Promise<VaultReply<FileOperationResult>>;
  restore(input:{backupPassphrase:string;newPassphrase:string}):Promise<VaultReply<FileOperationResult>>;
  subscribe(listener:(status:VaultStatus)=>void):()=>void;
}
export interface UiPreferencesApi {
  get():Promise<VaultReply<UiPreferences>>;
  update(patch:UiPreferencePatch):Promise<VaultReply<UiPreferences>>;
}
export const VAULT_CHANNELS={status:"myrith:vault:status",create:"myrith:vault:create",unlock:"myrith:vault:unlock",lock:"myrith:vault:lock",workspace:"myrith:vault:workspace",passphrase:"myrith:vault:passphrase",autoLock:"myrith:vault:auto-lock",backup:"myrith:vault:backup",restore:"myrith:vault:restore",preferencesGet:"myrith:ui:get",preferencesUpdate:"myrith:ui:update"} as const;
export const VAULT_CHANGED="myrith:vault:changed";
