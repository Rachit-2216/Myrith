import {describe,expect,it} from "vitest";
import {isVaultRequest,isVaultStatus} from "../../src/shared/vault-contracts";
import {VAULT_CHANNELS} from "../../src/shared/vault-api";
import {isUiPreferencePatch} from "../../src/shared/ui-preferences";
describe("vault IPC boundary",()=>{
  it("rejects generic SQL, keys, extra fields and invalid sessions before services",()=>{
    expect(isVaultRequest(VAULT_CHANNELS.unlock,[{version:1,passphrase:"synthetic passphrase"}])).toBe(true);
    expect(isVaultRequest(VAULT_CHANNELS.unlock,[{version:1,passphrase:"synthetic passphrase",sql:"SELECT * FROM profile"}])).toBe(false);
    expect(isVaultRequest("myrith:vault:query",[{version:1,sql:"SELECT 1"}])).toBe(false);
    expect(isVaultRequest(VAULT_CHANNELS.backup,[{version:1,session:{profileId:"other",epoch:NaN},passphrase:"synthetic passphrase"}])).toBe(false);
    expect(isUiPreferencePatch({theme:"light",apiKey:"synthetic-sensitive"})).toBe(false);
  });
  it("validates independent shortcut property order and excludes secrets from reply shapes",()=>{
    expect(isUiPreferencePatch({shortcuts:{tywin:"Mod+Shift+J",command:"Mod+E"}})).toBe(true);
    expect(isVaultStatus({state:"UNLOCKED",key:"synthetic-key"})).toBe(false);
  });
});
