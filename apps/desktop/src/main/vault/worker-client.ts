import { Worker } from "node:worker_threads";
import type { StorageFactory, VaultStorage } from "./storage";
import {FinanceError,FINANCE_ERROR_MESSAGES,type FinanceErrorCode} from "@myrith/finance-core";

/** No dynamic module/SQL request reaches the worker. Its closed operation list
 * is internal to trusted main services, with a bounded queue and timeout. */
export function workerStorageFactory(workerPath:string):StorageFactory {
  return async(path,key,create,name="",profileId,classification="PRIVATE_FINANCIAL")=>{
    const worker=new Worker(workerPath,{workerData:{path,key,create,name,profileId,classification}});
    let sequence=0;
    let closed=false;
    const pending=new Map<number,{resolve:(value:unknown)=>void;reject:(code?:FinanceErrorCode)=>void;timer:ReturnType<typeof setTimeout>}>();
    function rejectAll(){closed=true;for(const p of pending.values()){clearTimeout(p.timer);p.reject();}pending.clear();}
    worker.on("error",rejectAll);
    worker.on("exit",rejectAll);
    worker.on("message",(reply:{id:number;ok:boolean;result?:unknown;financeCode?:FinanceErrorCode})=>{
      const promise=pending.get(reply.id);if(!promise)return;clearTimeout(promise.timer);pending.delete(reply.id);
      if(reply.ok)promise.resolve(reply.result);else promise.reject(reply.financeCode&&Object.hasOwn(FINANCE_ERROR_MESSAGES,reply.financeCode)?reply.financeCode:undefined);
    });
    function request<T>(operation:string,args:unknown[]=[]):Promise<T>{
      if(closed || pending.size>=16)return Promise.reject(new Error("Storage unavailable"));
      const id=++sequence;
      return new Promise<T>((resolve,reject)=>{
        const timer=setTimeout(()=>{rejectAll();void worker.terminate();},15000);
        pending.set(id,{resolve:v=>resolve(v as T),reject:code=>reject(code?new FinanceError(code):new Error("Protected storage operation failed")),timer});
        worker.postMessage({id,operation,args});
      });
    }
    await new Promise<void>((resolve,reject)=>{
      const timer=setTimeout(()=>{rejectAll();void worker.terminate();},15000);
      pending.set(0,{resolve:()=>resolve(),reject:()=>reject(new Error("Protected storage could not open")),timer});
    }).catch(async error=>{await worker.terminate();throw error;});
    const storage:VaultStorage={
      schemaVersion:()=>request("schemaVersion"),upgradeBanking:(profileId,classification)=>request("upgradeBanking",[profileId,classification]),upgradeFinance:(profileId,classification)=>request("upgradeFinance",[profileId,classification]),finance:(operation,input)=>request("finance",[operation,input]),banking:(kind,input)=>request("banking",[kind,input]),
      profileName:()=>request("profileName"),readTestRecord:id=>request("readTestRecord",[id]),writeTestRecord:record=>request("writeTestRecord",[record]),
      autoLockMinutes:()=>request("autoLockMinutes"),setAutoLockMinutes:value=>request("setAutoLockMinutes",[value]),
      appendAudit:event=>request("appendAudit",[event]),audit:()=>request("audit"),snapshot:destination=>request("snapshot",[destination]),integrity:()=>request("integrity"),
      setCredential:(purpose,value)=>request("setCredential",[purpose,value]),getCredential:async purpose=>{const result=await request<Uint8Array|undefined>("getCredential",[purpose]);return result?Buffer.from(result):undefined;},deleteCredential:purpose=>request("deleteCredential",[purpose]),clearCredentials:()=>request("clearCredentials"),
      close:async()=>{try{if(!closed)await request("close");}finally{rejectAll();await worker.terminate();}},
    };
    return storage;
  };
}
