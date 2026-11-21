import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { join, relative, resolve, dirname, basename, isAbsolute, sep } from "node:path";
import { lstat, readdir, unlink, realpath, rm } from "node:fs/promises";
import { VaultError, type VaultSession, type VaultStatus, type VaultState, type WorkspaceKind, type VaultErrorCode } from "../../shared/vault-types";
import { inspectEnvelope, open as decryptEnvelope, seal, validateNewPassphrase, VaultCryptoError, type EncryptedEnvelope } from "./crypto";
import { atomicWrite, privateDirectory, readBounded } from "./files";
import type { StorageFactory, VaultStorage } from "./storage";
import type { SecureTestRecord, SecurityEvent, SecurityEventName } from "./database";
import { CredentialStore } from "./credentials";
import { classifyRecord, EgressPolicy } from "./privacy";
import {FinanceError,type FinanceOperation,type DataClassification} from "@myrith/finance-core";
import {DEMO_BANKING_PROFILE} from '../../shared/banking-api';
import {seedBankingScenario} from '../banking/scenario';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const MAX_DATABASE=32*1024*1024;
const MAX_BACKUP=48*1024*1024;
type Header={format:"myrith-vault";version:1;profileId:string;wrappedKey:EncryptedEnvelope};
type Options={root:string;storage:StorageFactory;credentials:CredentialStore;classification?:DataClassification;harden?:(path:string)=>Promise<void>;now?:()=>number;clock?:()=>number;changed?:(status:VaultStatus)=>void;failpoint?:(point:"manifest"|"header"|"backup"|"upgrade")=>void|Promise<void>};
function object(value:unknown,keys:readonly string[]):value is Record<string,unknown>{return !!value && typeof value==="object" && !Array.isArray(value) && Reflect.ownKeys(value).length===keys.length && keys.every(k=>Object.hasOwn(value,k));}
function exactManifest(value:unknown){return object(value,["version","slot","previousSlot"]) && value.version===1 && typeof value.slot==="string" && uuid.test(value.slot) && (value.previousSlot===null || (typeof value.previousSlot==="string" && uuid.test(value.previousSlot) && value.previousSlot!==value.slot));}
function header(value:unknown):Header {
  if(!object(value,["format","version","profileId","wrappedKey"]) || value.format!=="myrith-vault" || value.version!==1 || typeof value.profileId!=="string" || !uuid.test(value.profileId))throw new VaultError("VAULT_CORRUPTED");
  return {format:"myrith-vault",version:1,profileId:value.profileId,wrappedKey:inspectEnvelope(value.wrappedKey,"key")};
}

/** Sole authority for personal identity, lifecycle, sessions and decrypted keys.
 * Financial operations retain the same authorization boundary as vault work. */
export class VaultController {
  readonly root:string;
  private state:VaultState="NOT_INITIALIZED";
  private workspace:WorkspaceKind="welcome";
  private epoch=0;
  private revision=0;
  private busy=false;
  private pending:Promise<unknown>=Promise.resolve();
  private locking:Promise<void>|undefined;
  private database:VaultStorage|undefined;
  private demoDatabase:VaultStorage|undefined;
  private key:Buffer|undefined;
  private activeSlot:string|undefined;
  private previousSlot:string|undefined;
  private retiredSlots=new Set<string>();
  private manifestFound=false;
  private currentHeader:Header|undefined;
  private displayName="";
  private lockMinutes=5;
  private unlockedAt=0;
  private failures=0;
  private retryAfter=0;
  private osProtection=false;
  private events:SecurityEvent[]=[];
  private deferredEvents:SecurityEvent[]=[];
  private backupAt:string|null=null;
  private readonly now:()=>number;
  private readonly clock:()=>number;
  private readonly harden:(path:string)=>Promise<void>;
  constructor(private readonly options:Options){this.root=options.root;this.now=options.now??Date.now;this.clock=options.clock??options.now??(()=>performance.now());this.harden=options.harden??privateDirectory;}
  private emit(){this.revision++;try{this.options.changed?.(this.status());}catch{/* Observers cannot change a committed security transition. */}}
  status():VaultStatus{return {state:this.state,workspace:this.workspace,epoch:this.epoch,revision:this.revision,hasVault:!!this.activeSlot || this.manifestFound,
    profile:this.currentHeader?{id:this.currentHeader.profileId,label:this.state==="UNLOCKED"?this.displayName:"Personal vault"}:null,
    autoLockMinutes:this.lockMinutes,retryAfter:Math.max(0,this.retryAfter-this.clock()),credentialProtection:this.osProtection,lastBackupAt:this.backupAt,events:this.events.map(e=>({...e}))};}
  private async loadActive(){
    let bytes:Buffer;
    try{bytes=await readBounded(join(this.root,"active.json"),256);}catch(error){
      if((error as NodeJS.ErrnoException).code==="ENOENT" && !this.manifestFound && !this.activeSlot){
        if((await readdir(join(this.root,"slots"))).some(id=>uuid.test(id))){this.manifestFound=true;throw new VaultError("VAULT_CORRUPTED");}
        return;
      }
      throw new VaultError("VAULT_CORRUPTED");
    }
    this.manifestFound=true;
    try {
      const value:unknown=JSON.parse(bytes.toString("utf8"));
      if(!object(value,["version","slot","previousSlot"]) || value.version!==1 || typeof value.slot!=="string" || !uuid.test(value.slot) || !(value.previousSlot===null || (typeof value.previousSlot==="string" && uuid.test(value.previousSlot) && value.previousSlot!==value.slot)))throw new VaultError("VAULT_CORRUPTED");
      this.activeSlot=value.slot;
      this.previousSlot=typeof value.previousSlot==="string"?value.previousSlot:undefined;
      const directory=join(this.root,"slots",value.slot);const info=await lstat(directory);if(info.isSymbolicLink() || !info.isDirectory())throw new VaultError("VAULT_CORRUPTED");
      this.currentHeader=header(JSON.parse((await readBounded(join(directory,"key.json"),8192)).toString("utf8")));
      this.activeSlot=value.slot;
    }catch{throw new VaultError("VAULT_CORRUPTED");}
  }
  async initialize(){
    try {await this.harden(this.root);await this.harden(join(this.root,"slots"));await this.loadActive();await this.cleanupSlots();this.osProtection=await this.options.credentials.available();
      this.state=this.activeSlot?"LOCKED":"NOT_INITIALIZED";this.workspace=this.activeSlot?"personal":"welcome";
    }catch{this.state="RECOVERY_REQUIRED";this.workspace="personal";}this.emit();
  }
  private run<T>(code:VaultErrorCode,task:()=>Promise<T>):Promise<T>{
    if(this.busy)return Promise.reject(new VaultError("BUSY"));this.busy=true;
    const result=task().catch(error=>{if(error instanceof VaultError||error instanceof FinanceError)throw error;throw new VaultError(code);}).finally(()=>{this.busy=false;});
    this.pending=result;return result;
  }
  private checkEpoch(epoch:number){if(epoch!==this.epoch)throw new VaultError("VAULT_LOCKED");}
  private assertSession(session:VaultSession){
    if(this.state!=="UNLOCKED" || this.workspace!=="personal" || !this.database || !this.key)throw new VaultError("VAULT_LOCKED");
    if(session.epoch!==this.epoch || session.profileId!==this.currentHeader?.profileId)throw new VaultError("OPERATION_NOT_AUTHORIZED");
  }
  session():VaultSession {const session={epoch:this.epoch,profileId:this.currentHeader?.profileId??""};this.assertSession(session);return session;}
  private async audit(event:SecurityEventName){
    const entry={event,at:new Date(this.now()).toISOString()};this.events=[entry,...this.events].slice(0,200);
    if(this.database && this.state==="UNLOCKED")await this.database.appendAudit(entry);
    else this.deferredEvents=[...this.deferredEvents,entry].slice(-200);
  }
  private async auditCommitted(event:SecurityEventName){try{await this.audit(event);}catch{this.deferredEvents=[...this.deferredEvents,{event,at:new Date(this.now()).toISOString()}].slice(-200);}}
  private async release(){const database=this.database,demo=this.demoDatabase;this.database=undefined;this.demoDatabase=undefined;this.key?.fill(0);this.key=undefined;this.displayName="";try{if(database)await database.close();}finally{if(demo)await demo.close();}}
  lock():Promise<void>{
    if(this.locking)return this.locking;
    this.epoch++;this.state="LOCKING";this.emit();
    const operation=this.finishLock().finally(()=>{this.locking=undefined;});
    this.locking=operation;return operation;
  }
  private async finishLock(){
    await this.pending.catch(()=>undefined);
    try {
      if(this.database){try{await this.database.appendAudit({event:"LOCKED",at:new Date(this.now()).toISOString()});}catch{this.deferredEvents=[...this.deferredEvents,{event:"LOCKED" as const,at:new Date(this.now()).toISOString()}].slice(-200);}}
      await this.release();await this.loadActive();this.state=this.activeSlot?"LOCKED":"NOT_INITIALIZED";
    }
    catch{this.state="RECOVERY_REQUIRED";}
    this.events=[{event:"LOCKED" as const,at:new Date(this.now()).toISOString()},...this.events].slice(0,200);this.emit();
  }
  async enterDemo(){await this.lock();this.workspace="demo";this.events=[];this.emit();}
  async enterPersonal(){await this.lock();this.workspace="personal";this.emit();}
  private async slot(){
    await this.cleanupSlots();
    const id=randomUUID();const directory=join(this.root,"slots",id);await this.harden(directory);return {id,directory};
  }
  private async removeSlot(id:string){
    if(!uuid.test(id) || id===this.activeSlot || id===this.previousSlot)throw new VaultError("STORAGE_UNAVAILABLE");
    const base=await realpath(join(this.root,"slots"));const candidate=join(base,id);const stat=await lstat(candidate);
    try {
      const committed=JSON.parse((await readBounded(join(this.root,"active.json"),256)).toString()) as {slot?:unknown;previousSlot?:unknown};
      if(!exactManifest(committed))throw new VaultError("STORAGE_UNAVAILABLE");
      if(committed.slot===id || committed.previousSlot===id)throw new VaultError("STORAGE_UNAVAILABLE");
    }catch(error){if((error as NodeJS.ErrnoException).code!=="ENOENT")throw error;}
    if(stat.isSymbolicLink() || !stat.isDirectory() || relative(base,await realpath(candidate))!==id || resolve(candidate)!==join(base,id))throw new VaultError("STORAGE_UNAVAILABLE");
    await rm(candidate,{recursive:true,force:false});
  }
  // Unknown/orphaned slots are recoverable evidence, never garbage. Only a
  // generation explicitly retired by this process's committed restore may go.
  private async cleanupSlots(){for(const id of this.retiredSlots){try{await this.removeSlot(id);this.retiredSlots.delete(id);}catch{/* Preserve encrypted recovery material when cleanup cannot be proved safe. */}}}
  private async commitSlot(id:string,epoch:number){
    await atomicWrite(join(this.root,"active.json"),Buffer.from(JSON.stringify({version:1,slot:id,previousSlot:this.activeSlot??null})),async()=>{this.checkEpoch(epoch);await this.options.failpoint?.("manifest");});
  }
  async create(name:string,passphrase:string){
    if(this.busy)throw new VaultError("BUSY");
    if(this.activeSlot || this.manifestFound || this.state!=="NOT_INITIALIZED")throw new VaultError("OPERATION_NOT_AUTHORIZED");
    if(!validateNewPassphrase(passphrase))throw new VaultError("INVALID_PASSPHRASE");
    // Reject ASCII control bytes in untrusted input.
    // eslint-disable-next-line no-control-regex
    if(!name.trim() || Array.from(name).length>80 || /[\x00-\x1f\x7f]/.test(name))throw new VaultError("INVALID_REQUEST");
    const epoch=++this.epoch;this.state="INITIALIZING";this.workspace="personal";this.emit();
    return this.run("STORAGE_UNAVAILABLE",async()=>{
      const key=randomBytes(32);let database:VaultStorage|undefined;let retained=false;let stagedSlot:string|undefined;
      try {
        const slot=await this.slot();stagedSlot=slot.id;const profileId=randomUUID();
        const wrappedKey=await seal(key,passphrase,"key",profileId);this.checkEpoch(epoch);
        database=await this.options.storage(join(slot.directory,"vault.sqlite"),key,true,name.trim(),profileId,this.options.classification);this.checkEpoch(epoch);
        const metadata:Header={format:"myrith-vault",version:1,profileId,wrappedKey};
        await atomicWrite(join(slot.directory,"key.json"),Buffer.from(JSON.stringify(metadata)));this.checkEpoch(epoch);
        await this.commitSlot(slot.id,epoch);this.activeSlot=slot.id;stagedSlot=undefined;this.currentHeader=metadata;this.checkEpoch(epoch);
        this.database=database;this.key=key;retained=true;this.displayName=name.trim();this.state="UNLOCKED";this.unlockedAt=this.clock();
        await this.audit("VAULT_CREATED");this.emit();
      }catch(error){if(this.database===database){await this.release();retained=false;database=undefined;}if(epoch===this.epoch){this.state="ERROR";this.emit();}throw error;}
      finally{if(!retained){key.fill(0);await database?.close();if(stagedSlot)await this.removeSlot(stagedSlot).catch(()=>undefined);}}
    });
  }
  async unlock(passphrase:string){
    if(this.busy)throw new VaultError("BUSY");
    if(!this.activeSlot || !this.currentHeader)throw new VaultError("VAULT_NOT_INITIALIZED");
    if(this.workspace!=="personal" || !["LOCKED","RECOVERY_REQUIRED"].includes(this.state))throw new VaultError("OPERATION_NOT_AUTHORIZED");
    if(this.clock()<this.retryAfter)throw new VaultError("THROTTLED");
    const epoch=++this.epoch;this.state="UNLOCKING";this.emit();
    return this.run("UNLOCK_FAILED",async()=>{
      let key:Buffer|undefined;let database:VaultStorage|undefined;let retained=false;
      try {
        key=await decryptEnvelope(this.currentHeader!.wrappedKey,passphrase,"key",this.currentHeader!.profileId);this.checkEpoch(epoch);
        const path=join(this.root,"slots",this.activeSlot!,"vault.sqlite");await readBounded(path,MAX_DATABASE);
        try{database=await this.options.storage(path,key,false,"",this.currentHeader!.profileId,this.options.classification);}catch{throw new VaultError("VAULT_CORRUPTED");}
        if(await database.schemaVersion()<3)database=await this.upgradeLegacy(database,key,epoch);
        const name=await database.profileName();const minutes=await database.autoLockMinutes();
        for(const event of this.deferredEvents)await database.appendAudit(event);this.deferredEvents=[];
        const audit=await database.audit();this.checkEpoch(epoch);
        this.key=key;this.database=database;retained=true;this.displayName=name;this.lockMinutes=[1,5,15,30].includes(minutes)?minutes:5;
        this.events=audit;this.backupAt=audit.find(e=>e.event==="BACKUP_CREATED")?.at??null;this.failures=0;this.retryAfter=0;
        this.state="UNLOCKED";this.unlockedAt=this.clock();await this.audit("UNLOCKED");this.emit();
      }catch(error){
        if(this.database===database){await this.release();retained=false;database=undefined;}
        if(epoch===this.epoch){this.failures++;this.retryAfter=this.failures>=3?this.clock()+Math.min(30000,1000*2**Math.min(5,this.failures-3)):0;
          this.state=error instanceof VaultError && error.code==="VAULT_CORRUPTED"?"RECOVERY_REQUIRED":"LOCKED";await this.audit("UNLOCK_FAILED");this.emit();}
        if(error instanceof VaultError)throw error;if(error instanceof VaultCryptoError)throw new VaultError("UNLOCK_FAILED");throw error;
      }finally{if(!retained){key?.fill(0);await database?.close();}}
    });
  }
  private protectedOperation<T>(session:VaultSession,code:VaultErrorCode,operation:(database:VaultStorage)=>Promise<T>){
    this.assertSession(session);return this.run(code,async()=>{this.assertSession(session);const result=await operation(this.database!);this.assertSession(session);return result;});
  }
  async banking(session:VaultSession,kind:"command"|"query",input:unknown){
    if(this.workspace!=="demo")return this.protectedOperation(session,"STORAGE_UNAVAILABLE",db=>db.banking(kind,input));
    const assertDemo=()=>{if(this.workspace!=="demo"||session.epoch!==this.epoch||session.profileId!==DEMO_BANKING_PROFILE||["LOCKING","INITIALIZING","UNLOCKING"].includes(this.state))throw new VaultError("OPERATION_NOT_AUTHORIZED");};
    assertDemo();return this.run("STORAGE_UNAVAILABLE",async()=>{
      assertDemo();
      if(!this.demoDatabase){
        const key=randomBytes(32);let candidate:VaultStorage|undefined;
        try{candidate=await this.options.storage(":memory:",key,true,"Fictional Banking workspace",DEMO_BANKING_PROFILE,"SYNTHETIC");assertDemo();
          await seedBankingScenario((kind,input)=>candidate!.banking(kind,input),'DEMO');assertDemo();this.demoDatabase=candidate;candidate=undefined;
        }finally{key.fill(0);await candidate?.close();}
      }
      const result=await this.demoDatabase.banking(kind,input);assertDemo();return result;
    });
  }
  async finance(session:VaultSession,operation:FinanceOperation,input:unknown){return this.protectedOperation(session,"STORAGE_UNAVAILABLE",db=>db.finance(operation,input));}
  async qualifySynthetic<T>(session:VaultSession,task:(assertCurrent:()=>void)=>Promise<T>){return this.protectedOperation(session,"STORAGE_UNAVAILABLE",()=>task(()=>this.assertSession(session)));}
  private async upgradeLegacy(original:VaultStorage,key:Buffer,epoch:number):Promise<VaultStorage>{
    // A verified encrypted snapshot survives outside the migration candidate.
    // The old generation is never migrated or replaced before manifest commit.
    const profileId=this.currentHeader!.profileId;
    const sourceVersion=await original.schemaVersion();if(![1,2].includes(sourceVersion))throw new Error("Unsupported upgrade source");
    const preserved=join(this.root,"slots",this.activeSlot!,`pre-upgrade-${randomUUID()}.sqlite`);
    await original.snapshot(preserved);this.checkEpoch(epoch);
    const proof=await this.options.storage(preserved,key,false,"",profileId,this.options.classification);
    try{if(await proof.schemaVersion()!==sourceVersion||!await proof.integrity())throw new Error("Invalid preserved generation");}finally{await proof.close();}
    const slot=await this.slot();let candidate:VaultStorage|undefined;let committed=false;
    try{
      await atomicWrite(join(slot.directory,"vault.sqlite"),await readBounded(preserved,MAX_DATABASE));this.checkEpoch(epoch);
      candidate=await this.options.storage(join(slot.directory,"vault.sqlite"),key,false,"",profileId,this.options.classification);
      await this.options.failpoint?.("upgrade");this.checkEpoch(epoch);
      await candidate.upgradeBanking(profileId,this.options.classification??"PRIVATE_FINANCIAL");this.checkEpoch(epoch);
      if(await candidate.schemaVersion()!==3||!await candidate.integrity())throw new Error("Financial upgrade failed");
      await atomicWrite(join(slot.directory,"key.json"),Buffer.from(JSON.stringify(this.currentHeader)));this.checkEpoch(epoch);
      const retired=this.previousSlot;await this.commitSlot(slot.id,epoch);this.previousSlot=this.activeSlot;this.activeSlot=slot.id;committed=true;if(retired)this.retiredSlots.add(retired);
      await original.close();return candidate;
    }finally{if(!committed){await candidate?.close();await this.removeSlot(slot.id).catch(()=>undefined);}}
  }
  async writeSecureTestRecord(session:VaultSession,record:SecureTestRecord){return this.protectedOperation(session,"STORAGE_UNAVAILABLE",db=>db.writeTestRecord(record));}
  async readSecureTestRecord(session:VaultSession,id:string){return this.protectedOperation(session,"STORAGE_UNAVAILABLE",db=>db.readTestRecord(id));}
  async changePassphrase(session:VaultSession,oldPassphrase:string,newPassphrase:string){
    if(!validateNewPassphrase(newPassphrase))throw new VaultError("INVALID_PASSPHRASE");
    return this.protectedOperation(session,"UNLOCK_FAILED",async()=>{
      const verify=await decryptEnvelope(this.currentHeader!.wrappedKey,oldPassphrase,"key",session.profileId);
      try {
        this.assertSession(session);if(!timingSafeEqual(verify,this.key!))throw new VaultError("UNLOCK_FAILED");
        const wrappedKey=await seal(this.key!,newPassphrase,"key",session.profileId);this.assertSession(session);
        const next={...this.currentHeader!,wrappedKey};
        await atomicWrite(join(this.root,"slots",this.activeSlot!,"key.json"),Buffer.from(JSON.stringify(next)),async()=>{this.assertSession(session);await this.options.failpoint?.("header");});
        this.currentHeader=next;await this.auditCommitted("PASSPHRASE_CHANGED");this.emit();
      }finally{verify.fill(0);}
    });
  }
  async setAutoLock(session:VaultSession,minutes:number){return this.protectedOperation(session,"STORAGE_UNAVAILABLE",async db=>{
    if(![1,5,15,30].includes(minutes))throw new VaultError("INVALID_REQUEST");await db.setAutoLockMinutes(minutes);this.lockMinutes=minutes;await this.audit("AUTOLOCK_CHANGED");this.emit();
  });}
  async tick(systemIdleSeconds:number){
    const sessionSeconds=Math.max(0,(this.clock()-this.unlockedAt)/1000);
    const idle=Number.isFinite(systemIdleSeconds) && systemIdleSeconds>=0?Math.min(systemIdleSeconds,sessionSeconds):sessionSeconds;
    if(this.state==="UNLOCKED" && (idle>=this.lockMinutes*60 || sessionSeconds>=3600))await this.lock();
  }
  async backupTo(session:VaultSession,destination:string,passphrase:string){
    if(!validateNewPassphrase(passphrase))throw new VaultError("INVALID_PASSPHRASE");
    return this.protectedOperation(session,"BACKUP_FAILED",async db=>{
      // Native selection is trusted input, but must not overwrite the vault it
      // is backing up. Resolve the parent to cover directory junction aliases.
      const canonical=(path:string)=>process.platform==="win32"?path.toLowerCase():path;
      const parent=canonical(await realpath(dirname(resolve(destination))));
      const storage=canonical(await realpath(this.root));
      const slots=canonical(await realpath(join(this.root,"slots")));
      const fromSlots=relative(slots,parent);
      if((parent===storage && ["active.json","ui-preferences.json"].includes(basename(destination).toLowerCase())) || !fromSlots || (fromSlots!==".." && !fromSlots.startsWith(`..${sep}`) && !isAbsolute(fromSlots)))throw new VaultError("BACKUP_FAILED");
      const path=join(this.root,"slots",this.activeSlot!,`snapshot-${randomUUID()}.sqlite`);let copy:VaultStorage|undefined;let payload:Buffer|undefined;let snapshot:Buffer|undefined;
      try {
        await db.snapshot(path);this.assertSession(session);copy=await this.options.storage(path,this.key!,false,"",session.profileId,this.options.classification);
        await copy.clearCredentials();if(!await copy.integrity())throw new Error();await copy.close();copy=undefined;this.assertSession(session);
        snapshot=await readBounded(path,MAX_DATABASE);payload=Buffer.concat([Buffer.from("MRT1"),Buffer.from(session.profileId,"ascii"),this.key!,snapshot]);
        const envelope=await seal(payload,passphrase,"backup","portable-vault-backup");this.assertSession(session);
        await atomicWrite(destination,Buffer.from(JSON.stringify(envelope)),async()=>{this.assertSession(session);await this.options.failpoint?.("backup");});
        this.backupAt=new Date(this.now()).toISOString();await this.auditCommitted("BACKUP_CREATED");this.emit();
      }finally{await copy?.close();payload?.fill(0);snapshot?.fill(0);await unlink(path).catch(()=>undefined);}
    });
  }
  async restoreFrom(source:string,backupPassphrase:string,newPassphrase:string,confirmed:boolean){
    if(this.busy)throw new VaultError("BUSY");if(!["NOT_INITIALIZED","LOCKED","RECOVERY_REQUIRED","ERROR"].includes(this.state))throw new VaultError("OPERATION_NOT_AUTHORIZED");
    if((this.activeSlot || this.manifestFound) && !confirmed)throw new VaultError("OPERATION_NOT_AUTHORIZED");if(!validateNewPassphrase(newPassphrase))throw new VaultError("INVALID_PASSPHRASE");
    const epoch=++this.epoch;this.state="INITIALIZING";this.workspace="personal";this.emit();
    return this.run("RESTORE_FAILED",async()=>{
      let payload:Buffer|undefined;let key:Buffer|undefined;let database:VaultStorage|undefined;let stagedSlot:string|undefined;
      try {
        const bytes=await readBounded(source,MAX_BACKUP);const encrypted:unknown=JSON.parse(bytes.toString("utf8"));
        payload=await decryptEnvelope(encrypted,backupPassphrase,"backup","portable-vault-backup");this.checkEpoch(epoch);
        if(payload.length<73 || payload.length>MAX_DATABASE+72 || payload.subarray(0,4).toString("ascii")!=="MRT1")throw new Error();
        const profileId=payload.subarray(4,40).toString("ascii");if(!uuid.test(profileId))throw new Error();
        key=Buffer.from(payload.subarray(40,72));const slot=await this.slot();stagedSlot=slot.id;
        const wrappedKey=await seal(key,newPassphrase,"key",profileId);this.checkEpoch(epoch);
        await atomicWrite(join(slot.directory,"vault.sqlite"),payload.subarray(72));
        database=await this.options.storage(join(slot.directory,"vault.sqlite"),key,false,"",profileId,this.options.classification);
        if(await database.schemaVersion()<3){
          const sourceVersion=await database.schemaVersion();if(![1,2].includes(sourceVersion))throw new Error();
          const preserved=join(slot.directory,`pre-upgrade-${randomUUID()}.sqlite`);await database.snapshot(preserved);
          const proof=await this.options.storage(preserved,key,false,"",profileId,this.options.classification);try{if(await proof.schemaVersion()!==sourceVersion||!await proof.integrity())throw new Error();}finally{await proof.close();}
          await this.options.failpoint?.("upgrade");this.checkEpoch(epoch);await database.upgradeBanking(profileId,this.options.classification??"PRIVATE_FINANCIAL");
        }
        if(await database.schemaVersion()!==3)throw new Error("Unsupported restore generation");
        this.checkEpoch(epoch);await database.clearCredentials();if(!await database.integrity())throw new Error();
        await database.appendAudit({event:"BACKUP_RESTORED",at:new Date(this.now()).toISOString()});await database.close();database=undefined;this.checkEpoch(epoch);
        const metadata:Header={format:"myrith-vault",version:1,profileId,wrappedKey};await atomicWrite(join(slot.directory,"key.json"),Buffer.from(JSON.stringify(metadata)));
        const retired=this.previousSlot;await this.commitSlot(slot.id,epoch);this.previousSlot=this.activeSlot;this.activeSlot=slot.id;if(retired)this.retiredSlots.add(retired);this.currentHeader=metadata;this.manifestFound=true;stagedSlot=undefined;this.state="LOCKED";this.events=[];this.deferredEvents=[];this.displayName="";this.emit();await this.cleanupSlots();
      }catch(error){if(epoch===this.epoch){this.state=this.activeSlot?"LOCKED":"NOT_INITIALIZED";this.emit();}if(error instanceof VaultError && error.code==="VAULT_LOCKED")throw error;throw new VaultError("RESTORE_FAILED");}
      finally{await database?.close();key?.fill(0);payload?.fill(0);if(stagedSlot && stagedSlot!==this.activeSlot)await this.removeSlot(stagedSlot).catch(()=>undefined);}
    });
  }
  async exerciseCredentialForTest(session:VaultSession,value:string){return this.protectedOperation(session,"CREDENTIAL_STORE_UNAVAILABLE",async db=>{
    await this.options.credentials.store(db,"synthetic-diagnostic",value);
    const match=await this.options.credentials.retrieveInternal(db,"synthetic-diagnostic")===value;
    await this.options.credentials.remove(db,"synthetic-diagnostic");await this.audit("CREDENTIAL_REMOVED");return match;
  });}
  async exerciseDeniedEgressForTest(session:VaultSession){return this.protectedOperation(session,"NETWORK_POLICY_DENIED",async()=>{
    let denied=false;
    const policy=new EgressPolicy(()=>{denied=true;},async()=>{throw new Error("No transport configured");});
    try{await policy.send({purpose:"ai",recipient:"unverified",destination:"https://api.openai.com",datum:classifyRecord("PRIVATE_FINANCIAL","SYNTHETIC_PRIVATE_CANARY")});}
    finally{if(denied){await this.audit("EGRESS_DENIED");this.emit();}}
  });}
}
