import type { SecureTestRecord, SecurityEvent } from "./database";
import type {FinanceOperation,DataClassification} from "@myrith/finance-core";
export interface VaultStorage {
  schemaVersion():Promise<number>;
  upgradeBanking(profileId:string,classification:DataClassification):Promise<void>;
  upgradeFinance(profileId:string,classification:DataClassification):Promise<void>;
  banking(kind:"command"|"query",input:unknown):Promise<unknown>;
  finance(operation:FinanceOperation,input:unknown):Promise<unknown>;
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
export type StorageFactory=(path:string,key:Buffer,create:boolean,name?:string,profileId?:string,classification?:DataClassification)=>Promise<VaultStorage>;
