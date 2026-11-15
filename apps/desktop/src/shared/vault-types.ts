export type VaultState = "NOT_INITIALIZED" | "INITIALIZING" | "LOCKED" | "UNLOCKING" | "UNLOCKED" | "LOCKING" | "ERROR" | "RECOVERY_REQUIRED";
export type WorkspaceKind = "welcome" | "demo" | "personal";
export type VaultSession = { profileId:string; epoch:number };
export type VaultErrorCode = "VAULT_NOT_INITIALIZED" | "VAULT_LOCKED" | "UNLOCK_FAILED" | "INVALID_PASSPHRASE" | "VAULT_CORRUPTED" | "STORAGE_UNAVAILABLE" | "CREDENTIAL_STORE_UNAVAILABLE" | "BACKUP_FAILED" | "RESTORE_FAILED" | "OPERATION_NOT_AUTHORIZED" | "NETWORK_POLICY_DENIED" | "UNSUPPORTED_FORMAT_VERSION" | "INVALID_REQUEST" | "BUSY" | "THROTTLED";
export type SafeSecurityEvent = { event:string; at:string };
export type VaultStatus = {
  state:VaultState; workspace:WorkspaceKind; epoch:number; revision:number; hasVault:boolean;
  profile:{id:string;label:string}|null; autoLockMinutes:number; retryAfter:number;
  credentialProtection:boolean; lastBackupAt:string|null; events:SafeSecurityEvent[];
};
export class VaultError extends Error {
  constructor(readonly code:VaultErrorCode){super(code);this.name="VaultError";}
}
export type VaultReply<T>={ok:true;data:T}|{ok:false;error:{code:VaultErrorCode;message:string}};
export const vaultErrorMessages:Record<VaultErrorCode,string>={
  VAULT_NOT_INITIALIZED:"Create or restore a local vault first.",VAULT_LOCKED:"Your vault is locked. Unlock it to continue.",UNLOCK_FAILED:"The vault could not be unlocked. Check your passphrase and try again.",
  INVALID_PASSPHRASE:"Use a passphrase of 12 to 1024 characters, with at most 4096 UTF-8 bytes.",VAULT_CORRUPTED:"Protected storage could not be verified. Use a valid encrypted backup to recover.",STORAGE_UNAVAILABLE:"Local storage is unavailable. Your existing vault has not been replaced.",
  CREDENTIAL_STORE_UNAVAILABLE:"Operating-system credential protection is unavailable. No secret was saved.",BACKUP_FAILED:"The encrypted backup could not be completed.",RESTORE_FAILED:"The backup could not be verified or restored. Your existing vault is preserved.",
  OPERATION_NOT_AUTHORIZED:"This operation is not authorized for the current workspace.",NETWORK_POLICY_DENIED:"This data is not permitted to leave MYRITH through that destination.",UNSUPPORTED_FORMAT_VERSION:"This storage format requires a supported version of MYRITH.",INVALID_REQUEST:"The request was not recognized.",BUSY:"A vault operation is already in progress. Please wait.",THROTTLED:"Wait briefly before trying your passphrase again.",
};
