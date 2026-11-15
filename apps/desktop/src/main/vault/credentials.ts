import type { VaultStorage } from "./storage";
type CredentialDatabase=Pick<VaultStorage,"getCredential"|"setCredential"|"deleteCredential">;
export interface OsSecretBackend {
  available():Promise<boolean>;
  encrypt(value:string):Promise<Buffer>;
  decrypt(value:Buffer):Promise<string>;
}
function validPurpose(purpose:string) {
  return purpose==="synthetic-diagnostic" || /^provider:[a-z0-9][a-z0-9.-]{0,63}:(api-key|refresh-token|access-token|configuration)$/.test(purpose);
}
/** Raw values are only available to trusted internal services, never IPC. */
export class CredentialStore {
  constructor(private readonly backend:OsSecretBackend){}
  async available(){try{return await this.backend.available();}catch{return false;}}
  async store(database:CredentialDatabase,purpose:string,value:string) {
    if(!validPurpose(purpose) || !value.length || Buffer.byteLength(value)>16384)throw new Error("OPERATION_NOT_AUTHORIZED");
    if(!await this.available())throw new Error("CREDENTIAL_STORE_UNAVAILABLE");
    let encrypted:Buffer|undefined;
    try {encrypted=await this.backend.encrypt(value);if(!encrypted.length || encrypted.length>32768)throw new Error();await database.setCredential(purpose,encrypted);}
    catch{throw new Error("CREDENTIAL_STORE_UNAVAILABLE");}finally{encrypted?.fill(0);}
  }
  async retrieveInternal(database:CredentialDatabase,purpose:string) {
    if(!validPurpose(purpose))throw new Error("OPERATION_NOT_AUTHORIZED");
    if(!await this.available())throw new Error("CREDENTIAL_STORE_UNAVAILABLE");
    const encrypted=await database.getCredential(purpose);if(!encrypted)return undefined;
    try{return await this.backend.decrypt(encrypted);}catch{throw new Error("CREDENTIAL_STORE_UNAVAILABLE");}finally{encrypted.fill(0);}
  }
  async exists(database:CredentialDatabase,purpose:string){if(!validPurpose(purpose))throw new Error("OPERATION_NOT_AUTHORIZED");const value=await database.getCredential(purpose);const exists=!!value;value?.fill(0);return exists;}
  async remove(database:CredentialDatabase,purpose:string){if(!validPurpose(purpose))throw new Error("OPERATION_NOT_AUTHORIZED");await database.deleteCredential(purpose);}
}
