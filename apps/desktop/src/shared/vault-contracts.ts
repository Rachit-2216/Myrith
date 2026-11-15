import {VAULT_CHANNELS,type FileOperationResult} from "./vault-api";
import {isUiPreferencePatch,isUiPreferences} from "./ui-preferences";
import {vaultErrorMessages,type VaultStatus,type VaultSession,type VaultReply,type VaultErrorCode} from "./vault-types";
const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function exactRecord(value:unknown,keys:readonly string[]):value is Record<string,unknown>{return !!value && typeof value==="object" && !Array.isArray(value) && Reflect.ownKeys(value).length===keys.length && keys.every(k=>Object.hasOwn(value,k));}
const integer=(value:unknown)=>Number.isSafeInteger(value) && (value as number)>=0;
const iso=(value:unknown)=>typeof value==="string" && value.length<=32 && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) && Number.isFinite(Date.parse(value));
export function isVaultSession(value:unknown):value is VaultSession{return exactRecord(value,["profileId","epoch"]) && typeof value.profileId==="string" && idPattern.test(value.profileId) && integer(value.epoch);}
function password(value:unknown,newPassword=false){return typeof value==="string" && value.length<=2048 && Array.from(value).length>=(newPassword?12:1) && Array.from(value).length<=1024 && new TextEncoder().encode(value).length<=4096;}
const requestKeys:Record<string,readonly string[]>={
  [VAULT_CHANNELS.status]:["version"],[VAULT_CHANNELS.lock]:["version"],[VAULT_CHANNELS.preferencesGet]:["version"],
  [VAULT_CHANNELS.create]:["version","name","passphrase"],[VAULT_CHANNELS.unlock]:["version","passphrase"],[VAULT_CHANNELS.workspace]:["version","workspace"],
  [VAULT_CHANNELS.passphrase]:["version","session","oldPassphrase","newPassphrase"],[VAULT_CHANNELS.autoLock]:["version","session","minutes"],
  [VAULT_CHANNELS.backup]:["version","session","passphrase"],[VAULT_CHANNELS.restore]:["version","backupPassphrase","newPassphrase"],[VAULT_CHANNELS.preferencesUpdate]:["version","patch"],
};
export function vaultInputKeys(channel:string){return requestKeys[channel]?.filter(k=>k!=="version")??[];}
export function isVaultRequest(channel:string,args:readonly unknown[]):boolean {
  const keys=requestKeys[channel];if(!keys || args.length!==1 || !exactRecord(args[0],keys) || args[0].version!==1)return false;
  const p=args[0];
  switch(channel){
    // Reject ASCII control bytes in untrusted input.
    // eslint-disable-next-line no-control-regex
    case VAULT_CHANNELS.create:return typeof p.name==="string" && p.name.length<=160 && Array.from(p.name).length<=80 && p.name.trim().length>0 && !/[\x00-\x1f\x7f]/.test(p.name) && password(p.passphrase,true);
    case VAULT_CHANNELS.unlock:return password(p.passphrase);
    case VAULT_CHANNELS.workspace:return p.workspace==="demo" || p.workspace==="personal";
    case VAULT_CHANNELS.passphrase:return isVaultSession(p.session) && password(p.oldPassphrase) && password(p.newPassphrase,true);
    case VAULT_CHANNELS.autoLock:return isVaultSession(p.session) && typeof p.minutes==="number" && [1,5,15,30].includes(p.minutes);
    case VAULT_CHANNELS.backup:return isVaultSession(p.session) && password(p.passphrase,true);
    case VAULT_CHANNELS.restore:return password(p.backupPassphrase) && password(p.newPassphrase,true);
    case VAULT_CHANNELS.preferencesUpdate:return isUiPreferencePatch(p.patch);
    default:return true;
  }
}
const events=["VAULT_CREATED","UNLOCKED","LOCKED","UNLOCK_FAILED","PASSPHRASE_CHANGED","BACKUP_CREATED","BACKUP_RESTORED","CREDENTIAL_CHANGED","CREDENTIAL_REMOVED","EGRESS_DENIED","AUTOLOCK_CHANGED"];
export function isVaultStatus(value:unknown):value is VaultStatus {
  if(!exactRecord(value,["state","workspace","epoch","revision","hasVault","profile","autoLockMinutes","retryAfter","credentialProtection","lastBackupAt","events"]))return false;
  const p=value;
  if(typeof p.state!=="string" || !["NOT_INITIALIZED","INITIALIZING","LOCKED","UNLOCKING","UNLOCKED","LOCKING","ERROR","RECOVERY_REQUIRED"].includes(p.state) || !["welcome","demo","personal"].includes(p.workspace as string) || !integer(p.epoch) || !integer(p.revision) || typeof p.hasVault!=="boolean" || typeof p.credentialProtection!=="boolean" || ![1,5,15,30].includes(p.autoLockMinutes as number) || typeof p.retryAfter!=="number" || !Number.isFinite(p.retryAfter) || p.retryAfter<0 || p.retryAfter>30000 || !(p.lastBackupAt===null || iso(p.lastBackupAt)))return false;
  if(p.profile!==null && !(exactRecord(p.profile,["id","label"]) && typeof p.profile.id==="string" && idPattern.test(p.profile.id) && typeof p.profile.label==="string" && p.profile.label.length>0 && p.profile.label.length<=160))return false;
  if(p.state==="UNLOCKED" && (p.workspace!=="personal" || !p.hasVault || p.profile===null))return false;
  return Array.isArray(p.events) && p.events.length<=200 && p.events.every(e=>exactRecord(e,["event","at"]) && events.includes(e.event as string) && iso(e.at));
}
export function isFileOperationResult(value:unknown):value is FileOperationResult{return exactRecord(value,["cancelled","status"]) && typeof value.cancelled==="boolean" && isVaultStatus(value.status);}
export function vaultFailure<T=never>(code:VaultErrorCode):VaultReply<T>{return {ok:false,error:{code,message:vaultErrorMessages[code]}};}
export function isVaultReply<T>(value:unknown,validate:(data:unknown)=>data is T):value is VaultReply<T>{
  if(exactRecord(value,["ok","data"]) && value.ok===true)return validate(value.data);
  return exactRecord(value,["ok","error"]) && value.ok===false && exactRecord(value.error,["code","message"]) && typeof value.error.code==="string" && Object.hasOwn(vaultErrorMessages,value.error.code);
}
export {isUiPreferences};
