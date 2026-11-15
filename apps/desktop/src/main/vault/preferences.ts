import {join} from "node:path";
import {atomicWrite,readBounded} from "./files";
import {defaultUiPreferences,isUiPreferencePatch,isUiPreferences} from "../../shared/ui-preferences";
import type {UiPreferences,UiPreferencePatch} from "../../shared/vault-api";
import {VaultError} from "../../shared/vault-types";
export class UiPreferenceStore {
  private value:UiPreferences={...defaultUiPreferences,shortcuts:{}};
  private tail:Promise<unknown>=Promise.resolve();
  constructor(private readonly root:string){}
  async initialize(){try{const value:unknown=JSON.parse((await readBounded(join(this.root,"ui-preferences.json"),8192)).toString());if(isUiPreferences(value))this.value=value;}catch{/* Invalid optional UI preferences never unlock or corrupt a vault. */}}
  get():UiPreferences{return {...this.value,shortcuts:{...this.value.shortcuts}};}
  update(patch:UiPreferencePatch):Promise<UiPreferences>{
    if(!isUiPreferencePatch(patch))return Promise.reject(new VaultError("INVALID_REQUEST"));
    const result=this.tail.catch(()=>undefined).then(async()=>{const next={...this.value,...patch};await atomicWrite(join(this.root,"ui-preferences.json"),Buffer.from(JSON.stringify(next)));this.value=next;return this.get();});this.tail=result;return result;
  }
}
