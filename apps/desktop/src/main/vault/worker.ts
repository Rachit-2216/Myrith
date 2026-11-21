import { parentPort, workerData } from "node:worker_threads";
import { VaultDatabase, type SecureTestRecord, type SecurityEvent } from "./database";
import {FinanceError,type FinanceOperation,type DataClassification} from "@myrith/finance-core";

if(!parentPort)throw new Error("Storage worker requires a parent");
const port=parentPort;
const key=Buffer.from(workerData.key as Uint8Array);
let database:VaultDatabase;
try {
  database=new VaultDatabase(workerData.path as string,key,workerData.create as boolean,workerData.name as string,workerData.profileId as string|undefined,workerData.classification as DataClassification);
  port.postMessage({id:0,ok:true});
} catch {port.postMessage({id:0,ok:false});port.close();}
finally {key.fill(0); (workerData.key as Uint8Array).fill(0);}
port.on("message",(message:{id:number;operation:string;args:unknown[]})=>{
  try {
    let result:unknown;
    const a=message.args;
    switch(message.operation) {
      case "schemaVersion":result=database.schemaVersion();break;
      case "upgradeBanking":database.upgradeBanking(a[0] as string,a[1] as DataClassification);break;
      case "upgradeFinance":database.upgradeFinance(a[0] as string,a[1] as DataClassification);break;
      case "banking":result=database.banking(a[0] as "command"|"query",a[1]);break;
      case "finance":result=database.finance(a[0] as FinanceOperation,a[1]);break;
      case "profileName":result=database.profileName();break;
      case "readTestRecord":result=database.readTestRecord(a[0] as string);break;
      case "writeTestRecord":database.writeTestRecord(a[0] as SecureTestRecord);break;
      case "autoLockMinutes":result=database.autoLockMinutes();break;
      case "setAutoLockMinutes":database.setAutoLockMinutes(a[0] as number);break;
      case "appendAudit":database.appendAudit(a[0] as SecurityEvent);break;
      case "audit":result=database.audit();break;
      case "snapshot":database.snapshot(a[0] as string);break;
      case "integrity":result=database.integrity();break;
      case "setCredential":{const value=Buffer.from(a[1] as Uint8Array);try{database.setCredential(a[0] as string,value);}finally{value.fill(0);(a[1] as Uint8Array).fill(0);}break;}
      case "getCredential":result=database.getCredential(a[0] as string);break;
      case "deleteCredential":database.deleteCredential(a[0] as string);break;
      case "clearCredentials":database.clearCredentials();break;
      case "close":database.close();port.postMessage({id:message.id,ok:true});port.close();return;
      default:throw new Error("Unsupported storage operation");
    }
    port.postMessage({id:message.id,ok:true,result});
  } catch(error) {port.postMessage({id:message.id,ok:false,...(error instanceof FinanceError?{financeCode:error.code}:{})});}
});
