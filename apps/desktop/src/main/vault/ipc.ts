import type { RuntimeContents,RuntimeEvent } from "../policy";
import {isTrustedSender} from "../policy";
import {VAULT_CHANNELS} from "../../shared/vault-api";
import {isVaultRequest,vaultFailure} from "../../shared/vault-contracts";
import {VaultError,type VaultReply,type VaultSession} from "../../shared/vault-types";
import type {UiPreferencePatch} from "../../shared/vault-api";
import type {VaultController} from "./controller";
import type {UiPreferenceStore} from "./preferences";
type Services={controller:VaultController;preferences:UiPreferenceStore;currentContents:()=>RuntimeContents|null;devServerUrl:string;chooseBackup:()=>Promise<string|undefined>;chooseRestore:()=>Promise<string|undefined>;confirmRestore:()=>Promise<boolean>};
export type VaultHandler=(event:RuntimeEvent,...args:unknown[])=>Promise<VaultReply<unknown>>;
export function createVaultHandlers(services:Services):Record<string,VaultHandler>{
  const handlers:Record<string,VaultHandler>={};
  for(const channel of Object.values(VAULT_CHANNELS))handlers[channel]=async(event,...args)=>{
    if(!isTrustedSender(event,services.currentContents(),services.devServerUrl))return vaultFailure("OPERATION_NOT_AUTHORIZED");
    if(!isVaultRequest(channel,args))return vaultFailure("INVALID_REQUEST");
    const p=args[0] as Record<string,unknown>;const c=services.controller;
    try {
      switch(channel){
        case VAULT_CHANNELS.status:return {ok:true,data:c.status()};
        case VAULT_CHANNELS.create:await c.create(p.name as string,p.passphrase as string);break;
        case VAULT_CHANNELS.unlock:await c.unlock(p.passphrase as string);break;
        case VAULT_CHANNELS.lock:await c.lock();break;
        case VAULT_CHANNELS.workspace:if(p.workspace==="demo")await c.enterDemo();else await c.enterPersonal();break;
        case VAULT_CHANNELS.passphrase:await c.changePassphrase(p.session as VaultSession,p.oldPassphrase as string,p.newPassphrase as string);break;
        case VAULT_CHANNELS.autoLock:await c.setAutoLock(p.session as VaultSession,p.minutes as number);break;
        case VAULT_CHANNELS.backup:{
          // Check before opening a native dialog and again inside the controller.
          const session=c.session();const requested=p.session as VaultSession;
          if(session.epoch!==requested.epoch || session.profileId!==requested.profileId)throw new VaultError("OPERATION_NOT_AUTHORIZED");
          const path=await services.chooseBackup();if(!path)return {ok:true,data:{cancelled:true,status:c.status()}};
          await c.backupTo(requested,path,p.passphrase as string);return {ok:true,data:{cancelled:false,status:c.status()}};
        }
        case VAULT_CHANNELS.restore:{
          if(c.status().state==="UNLOCKED")throw new VaultError("OPERATION_NOT_AUTHORIZED");
          const path=await services.chooseRestore();if(!path)return {ok:true,data:{cancelled:true,status:c.status()}};
          const confirmed=c.status().hasVault?await services.confirmRestore():false;
          if(c.status().hasVault && !confirmed)return {ok:true,data:{cancelled:true,status:c.status()}};
          await c.restoreFrom(path,p.backupPassphrase as string,p.newPassphrase as string,confirmed);return {ok:true,data:{cancelled:false,status:c.status()}};
        }
        case VAULT_CHANNELS.preferencesGet:return {ok:true,data:services.preferences.get()};
        case VAULT_CHANNELS.preferencesUpdate:return {ok:true,data:await services.preferences.update(p.patch as UiPreferencePatch)};
      }
      return {ok:true,data:c.status()};
    }catch(error){return vaultFailure(error instanceof VaultError?error.code:"STORAGE_UNAVAILABLE");}
  };
  return handlers;
}
