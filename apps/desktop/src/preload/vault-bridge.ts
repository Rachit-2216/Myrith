import {VAULT_CHANNELS,VAULT_CHANGED,type VaultApi,type UiPreferencesApi,type UiPreferences} from "../shared/vault-api";
import {exactRecord,isVaultRequest,isVaultReply,isVaultStatus,isFileOperationResult,isUiPreferences,vaultInputKeys,vaultFailure} from "../shared/vault-contracts";
import type {VaultReply,VaultStatus} from "../shared/vault-types";
type Invoke=(channel:string,payload:unknown)=>Promise<unknown>;
export type Listen=(channel:string,listener:(payload:unknown)=>void)=>(()=>void);
export function createVaultBridge(invoke:Invoke,listen?:Listen):{vault:VaultApi;ui:UiPreferencesApi}{
  async function call<T>(channel:string,args:unknown[],validate:(data:unknown)=>data is T):Promise<VaultReply<T>>{
    const keys=vaultInputKeys(channel);let payload:Record<string,unknown>={version:1};
    if(keys.length){if(args.length!==1 || !exactRecord(args[0],keys))return vaultFailure("INVALID_REQUEST");payload={version:1,...args[0]};}
    else if(args.length)return vaultFailure("INVALID_REQUEST");
    if(!isVaultRequest(channel,[payload]))return vaultFailure("INVALID_REQUEST");
    try {
      const result=await invoke(channel,payload);if(!isVaultReply(result,validate))return vaultFailure("STORAGE_UNAVAILABLE");
      return result.ok?result:vaultFailure(result.error.code);
    }catch{return vaultFailure("STORAGE_UNAVAILABLE");}
  }
  const vault:VaultApi=Object.freeze({
    getStatus:(...args:unknown[])=>call<VaultStatus>(VAULT_CHANNELS.status,args,isVaultStatus),
    create:(...args:unknown[])=>call(VAULT_CHANNELS.create,args,isVaultStatus),unlock:(...args:unknown[])=>call(VAULT_CHANNELS.unlock,args,isVaultStatus),
    lock:(...args:unknown[])=>call(VAULT_CHANNELS.lock,args,isVaultStatus),
    selectWorkspace:(...args:unknown[])=>args.length===1?call(VAULT_CHANNELS.workspace,[{workspace:args[0]}],isVaultStatus):Promise.resolve(vaultFailure("INVALID_REQUEST")),
    changePassphrase:(...args:unknown[])=>call(VAULT_CHANNELS.passphrase,args,isVaultStatus),setAutoLock:(...args:unknown[])=>call(VAULT_CHANNELS.autoLock,args,isVaultStatus),
    backup:(...args:unknown[])=>call(VAULT_CHANNELS.backup,args,isFileOperationResult),restore:(...args:unknown[])=>call(VAULT_CHANNELS.restore,args,isFileOperationResult),
    subscribe:(listener:(status:VaultStatus)=>void)=>typeof listener==="function" && listen?listen(VAULT_CHANGED,payload=>{if(isVaultStatus(payload))listener(payload);}):()=>undefined,
  });
  const ui:UiPreferencesApi=Object.freeze({get:(...args:unknown[])=>call<UiPreferences>(VAULT_CHANNELS.preferencesGet,args,isUiPreferences),update:(...args:unknown[])=>args.length===1?call(VAULT_CHANNELS.preferencesUpdate,[{patch:args[0]}],isUiPreferences):Promise.resolve(vaultFailure("INVALID_REQUEST"))});
  return {vault,ui};
}
