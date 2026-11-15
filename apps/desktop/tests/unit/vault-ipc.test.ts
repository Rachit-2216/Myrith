import {describe,expect,it,vi} from "vitest";
import {createVaultHandlers} from "../../src/main/vault/ipc";
import type {VaultController} from "../../src/main/vault/controller";
import type {UiPreferenceStore} from "../../src/main/vault/preferences";
import {VAULT_CHANNELS} from "../../src/shared/vault-api";
import {VaultError} from "../../src/shared/vault-types";

function fixture(){
  const frame={url:"myrith://app/index.html#/"};const contents={mainFrame:frame,isDestroyed:()=>false};
  const session={profileId:"a0b34eb8-1d97-4b53-bfe4-57a39d13294e",epoch:3};
  const controller={status:vi.fn(()=>({state:"LOCKED",hasVault:true})),session:vi.fn(()=>session),unlock:vi.fn(),backupTo:vi.fn(),restoreFrom:vi.fn(),lock:vi.fn()};
  const chooseBackup=vi.fn(async()=>"trusted-path");const chooseRestore=vi.fn(async()=>"trusted-path");const confirmRestore=vi.fn(async()=>false);
  const handlers=createVaultHandlers({controller:controller as unknown as VaultController,preferences:{} as UiPreferenceStore,currentContents:()=>contents,devServerUrl:"",chooseBackup,chooseRestore,confirmRestore});
  return {handlers,controller,contents,frame,event:{sender:contents,senderFrame:frame},session,chooseBackup,chooseRestore,confirmRestore};
}
describe("vault IPC authorization",()=>{
  it("denies other webContents and subframes before executing any service",async()=>{
    const f=fixture();
    for(const event of [{sender:{...f.contents},senderFrame:f.frame},{sender:f.contents,senderFrame:{...f.frame}},{sender:f.contents,senderFrame:null}]){
      expect(await f.handlers[VAULT_CHANNELS.unlock]!(event,{version:1,passphrase:"synthetic"})).toMatchObject({ok:false,error:{code:"OPERATION_NOT_AUTHORIZED"}});
    }
    expect(f.controller.unlock).not.toHaveBeenCalled();
  });
  it("rejects unknown fields, renderer paths and SQL operations",async()=>{
    const f=fixture();
    expect(await f.handlers[VAULT_CHANNELS.backup]!(f.event,{version:1,session:f.session,passphrase:"synthetic passphrase",path:"untrusted"})).toMatchObject({ok:false,error:{code:"INVALID_REQUEST"}});
    expect(f.handlers["myrith:vault:sql"]).toBeUndefined();expect(f.chooseBackup).not.toHaveBeenCalled();
  });
  it("refuses locked and incorrect-profile backup requests before showing a file picker",async()=>{
    const f=fixture();
    expect(await f.handlers[VAULT_CHANNELS.backup]!(f.event,{version:1,session:{...f.session,profileId:"b0b34eb8-1d97-4b53-bfe4-57a39d13294e"},passphrase:"synthetic passphrase"})).toMatchObject({ok:false,error:{code:"OPERATION_NOT_AUTHORIZED"}});
    f.controller.session.mockImplementation(()=>{throw new VaultError("VAULT_LOCKED");});
    expect(await f.handlers[VAULT_CHANNELS.backup]!(f.event,{version:1,session:f.session,passphrase:"synthetic passphrase"})).toMatchObject({ok:false,error:{code:"VAULT_LOCKED"}});expect(f.chooseBackup).not.toHaveBeenCalled();
  });
  it("sanitizes arbitrary service errors and preserves native restore cancellation",async()=>{
    const f=fixture();f.controller.unlock.mockRejectedValue(new Error("SYNTHETIC_PRIVATE_LOG_CANARY"));
    const reply=await f.handlers[VAULT_CHANNELS.unlock]!(f.event,{version:1,passphrase:"synthetic"});expect(JSON.stringify(reply)).not.toContain("SYNTHETIC_PRIVATE");expect(reply).toMatchObject({ok:false,error:{code:"STORAGE_UNAVAILABLE"}});
    expect(await f.handlers[VAULT_CHANNELS.restore]!(f.event,{version:1,backupPassphrase:"synthetic",newPassphrase:"synthetic new phrase"})).toMatchObject({ok:true,data:{cancelled:true}});expect(f.controller.restoreFrom).not.toHaveBeenCalled();
  });
});
