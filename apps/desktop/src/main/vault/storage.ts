import type { SecureTestRecord, SecurityEvent } from "./database";
export interface VaultStorage {
  profileName():Promise<string>;
  readTestRecord(id:string):Promise<SecureTestRecord|undefined>;
  writeTestRecord(record:SecureTestRecord):Promise<void>;
  autoLockMinutes():Promise<number>;
  setAutoLockMinutes(value:number):Promise<void>;
  appendAudit(event:SecurityEvent):Promise<void>;
  audit():Promise<SecurityEvent[]>;
  snapshot(destination:string):Promise<void>;
  integrity():Promise<boolean>;
  setCredential(purpose:string,value:Buffer):Promise<void>;
  getCredential(purpose:string):Promise<Buffer|undefined>;
  deleteCredential(purpose:string):Promise<void>;
  clearCredentials():Promise<void>;
  close():Promise<void>;
}
export type StorageFactory=(path:string,key:Buffer,create:boolean,name?:string)=>Promise<VaultStorage>;
