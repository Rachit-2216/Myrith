import {exactRecord,isVaultSession,isVaultReply,vaultFailure} from "./vault-contracts";
import type {VaultSession,VaultReply} from "./vault-types";
export type TestSecureRecord={id:string;description:string;value:string;createdAt?:string};
export interface VaultDiagnostics {
  write(input:{session:VaultSession;record:Omit<TestSecureRecord,"createdAt">}):Promise<VaultReply<boolean>>;
  read(input:{session:VaultSession;id:string}):Promise<VaultReply<TestSecureRecord|null>>;
  credentialCheck(input:{session:VaultSession}):Promise<VaultReply<boolean>>;
  deniedEgress(input:{session:VaultSession}):Promise<VaultReply<boolean>>;
}
export const TEST_VAULT_CHANNELS={write:"myrith:test-vault:write",read:"myrith:test-vault:read",credential:"myrith:test-vault:credential",egress:"myrith:test-vault:egress"} as const;
const id=(v:unknown)=>typeof v==="string" && /^[a-zA-Z0-9_-]{1,64}$/.test(v);
export function isTestRecord(value:unknown):value is TestSecureRecord {
  if(!value || typeof value!=="object")return false;
  const p=value as Record<string,unknown>;return (exactRecord(p,["id","description","value"]) || exactRecord(p,["id","description","value","createdAt"])) && id(p.id) && typeof p.description==="string" && p.description.length<=1024 && typeof p.value==="string" && p.value.length<=128 && (p.createdAt===undefined || (typeof p.createdAt==="string" && p.createdAt.length<=32));
}
export function isTestRequest(channel:string,args:unknown[]):boolean {
  const keys=channel===TEST_VAULT_CHANNELS.write?["version","session","record"]:channel===TEST_VAULT_CHANNELS.read?["version","session","id"]:["version","session"];
  if(!Object.values(TEST_VAULT_CHANNELS).includes(channel as never) || args.length!==1 || !exactRecord(args[0],keys) || args[0].version!==1 || !isVaultSession(args[0].session))return false;
  return channel===TEST_VAULT_CHANNELS.write?isTestRecord(args[0].record):channel===TEST_VAULT_CHANNELS.read?id(args[0].id):true;
}
export function diagnosticBridge(invoke:(channel:string,payload:unknown)=>Promise<unknown>):VaultDiagnostics {
  async function call<T>(channel:string,input:unknown,validate:(value:unknown)=>value is T):Promise<VaultReply<T>>{
    const payload={version:1,...(input && typeof input==="object"?input:{})};if(!isTestRequest(channel,[payload]))return vaultFailure("INVALID_REQUEST");
    try{const result=await invoke(channel,payload);return isVaultReply(result,validate)?result.ok?result:vaultFailure(result.error.code):vaultFailure("STORAGE_UNAVAILABLE");}catch{return vaultFailure("STORAGE_UNAVAILABLE");}
  }
  const boolean=(v:unknown):v is boolean=>typeof v==="boolean";
  const api:VaultDiagnostics={write:input=>call(TEST_VAULT_CHANNELS.write,input,boolean),read:input=>call(TEST_VAULT_CHANNELS.read,input,(v):v is TestSecureRecord|null=>v===null || isTestRecord(v)),credentialCheck:input=>call(TEST_VAULT_CHANNELS.credential,input,boolean),deniedEgress:input=>call(TEST_VAULT_CHANNELS.egress,input,boolean)};
  return Object.freeze(api);
}
