import {afterEach,describe,expect,it} from "vitest";
import {mkdtemp,mkdir,rm,readFile,unlink,readdir} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {VaultController} from "../../src/main/vault/controller";
import {VaultDatabase} from "../../src/main/vault/database";
import type {StorageFactory,VaultStorage} from "../../src/main/vault/storage";
import {CredentialStore} from "../../src/main/vault/credentials";
const roots:string[]=[];const controllers:VaultController[]=[];
const password="synthetic-only vault passphrase 🔐";
const factory:StorageFactory=async(path,key,create,name,profileId,classification)=>{
  const db=new VaultDatabase(path,key,create,name,profileId,classification);const object:Record<string,unknown>={};
  for(const method of ["schemaVersion","upgradeFinance","upgradeBanking","finance","banking","profileName","readTestRecord","writeTestRecord","autoLockMinutes","setAutoLockMinutes","appendAudit","audit","snapshot","integrity","setCredential","getCredential","deleteCredential","clearCredentials","close"] as const){
    object[method]=async(...args:unknown[])=>Reflect.apply(db[method],db,args);
  }
  return object as unknown as VaultStorage;
};
async function fixture(root?:string,storage:StorageFactory=factory,now?:()=>number,failpoint?:(point:"manifest"|"header"|"backup"|"upgrade")=>void){
  const directory=root??await mkdtemp(join(tmpdir(),"myrith-vault-proof-"));if(!root)roots.push(directory);
  const controller=new VaultController({root:directory,storage,...(now?{now}:{}),...(failpoint?{failpoint}:{}),harden:async path=>{await mkdir(path,{recursive:true});},credentials:new CredentialStore({available:async()=>false,encrypt:async()=>Buffer.alloc(0),decrypt:async()=>""})});
  controllers.push(controller);await controller.initialize();return controller;
}
afterEach(async()=>{for(const c of controllers.splice(0))await c.lock();for(const p of roots.splice(0))await rm(p,{recursive:true,force:true});});
describe("trusted vault lifecycle",()=>{
  it("revokes financial reads and writes for locked, wrong-profile, stale and in-flight sessions",async()=>{
    let finish:()=>void=()=>{},began:()=>void=()=>{};const started=new Promise<void>(resolve=>{began=resolve;});let delay=false;
    const storage:StorageFactory=async(...args)=>{const db=await factory(...args);return {...db,finance:async(op,input)=>{if(delay){began();await new Promise<void>(resolve=>{finish=resolve;});}return db.finance(op,input);}};};
    const c=await fixture(undefined,storage);await c.create("Synthetic",password);const session=c.session();
    await expect(c.finance({...session,profileId:'b0b34eb8-1d97-4b53-bfe4-57a39d13294e'},'getStatus',{})).rejects.toMatchObject({code:'OPERATION_NOT_AUTHORIZED'});
    delay=true;const operation=expect(c.finance(session,'getStatus',{})).rejects.toMatchObject({code:'VAULT_LOCKED'});await started;const locking=c.lock();finish();await operation;await locking;
    await expect(c.finance(session,'getStatus',{})).rejects.toMatchObject({code:'VAULT_LOCKED'});await expect(c.finance(session,'postEvent',{eventId:'any'})).rejects.toMatchObject({code:'VAULT_LOCKED'});
    delay=false;await c.unlock(password);await expect(c.finance(session,'getStatus',{})).rejects.toMatchObject({code:'OPERATION_NOT_AUTHORIZED'});
  });
  it("upgrades an old encrypted generation through staging, preserving the original and old backups",async()=>{
    const legacy:StorageFactory=(path,key,create,name)=>factory(path,key,create,name);
    const old=await fixture(undefined,legacy);await old.create("Synthetic legacy",password);await old.writeSecureTestRecord(old.session(),{id:"old",description:"Legacy synthetic marker",value:"1"});
    const before=JSON.parse(await readFile(join(old.root,"active.json"),"utf8")) as {slot:string};const dbPath=join(old.root,"slots",before.slot,"vault.sqlite");
    const portable=join(old.root,"legacy.myrith-backup");await old.backupTo(old.session(),portable,password);await old.lock();const original=await readFile(dbPath);
    const upgraded=await fixture(old.root);await upgraded.unlock(password);
    expect(await upgraded.finance(upgraded.session(),"getStatus",{})).toMatchObject({schemaVersion:3});
    const after=JSON.parse(await readFile(join(old.root,"active.json"),"utf8")) as {slot:string;previousSlot:string};expect(after.slot).not.toBe(before.slot);expect(after.previousSlot).toBe(before.slot);expect((await readFile(dbPath)).equals(original)).toBe(true);
    const preserved=(await readdir(join(old.root,"slots",before.slot))).find(name=>name.startsWith("pre-upgrade-"));expect(preserved).toBeDefined();expect((await readFile(join(old.root,"slots",before.slot,preserved!))).includes(Buffer.from("Legacy synthetic marker"))).toBe(false);
    await upgraded.lock();await upgraded.unlock(password);expect(JSON.parse(await readFile(join(old.root,"active.json"),"utf8"))).toEqual(after);
    const restored=await fixture();await restored.restoreFrom(portable,password,password,false);await restored.unlock(password);expect(await restored.finance(restored.session(),"getStatus",{})).toMatchObject({schemaVersion:3});expect(await restored.readSecureTestRecord(restored.session(),"old")).toMatchObject({value:"1"});
  });
  it("leaves the original generation active when staged migration fails",async()=>{
    const legacy:StorageFactory=(path,key,create,name)=>factory(path,key,create,name);const old=await fixture(undefined,legacy);await old.create("Legacy",password);await old.lock();const before=await readFile(join(old.root,"active.json"));
    const upgraded=await fixture(old.root,factory,undefined,point=>{if(point==="upgrade")throw new Error("Injected migration failure");});await expect(upgraded.unlock(password)).rejects.toThrow();expect((await readFile(join(old.root,"active.json"))).equals(before)).toBe(true);
    const retry=await fixture(old.root);await retry.unlock(password);expect(await retry.finance(retry.session(),"getStatus",{})).toMatchObject({schemaVersion:3});
  });
  it("refuses backup exports over reserved vault files without changing them",async()=>{
    const c=await fixture();await c.create("Synthetic",password);
    const manifest=JSON.parse(await readFile(join(c.root,"active.json"),"utf8")) as {slot:string};
    for(const destination of [join(c.root,"active.json"),join(c.root,"ui-preferences.json"),join(c.root,"slots",manifest.slot,"key.json"),join(c.root,"slots",manifest.slot,"vault.sqlite")]){
      const before=await readFile(destination).catch(()=>undefined);
      await expect(c.backupTo(c.session(),destination,password)).rejects.toMatchObject({code:"BACKUP_FAILED"});
      const after=await readFile(destination).catch(()=>undefined);expect(before?after?.equals(before):after===undefined).toBe(true);
    }
    await c.lock();await c.unlock(password);expect(c.status().state).toBe("UNLOCKED");
  });
  it("creates, persists through restart, rejects wrong passwords and revokes personal access in Demo",async()=>{
    const c=await fixture();await c.create("Synthetic private profile",password);
    const session=c.session();await c.writeSecureTestRecord(session,{id:"proof",description:"PRIVATE_SYNTHETIC_RECORD_记录",value:"12345"});
    expect((await c.readSecureTestRecord(session,"proof"))?.value).toBe("12345");
    await c.lock();await expect(c.readSecureTestRecord(session,"proof")).rejects.toMatchObject({code:"VAULT_LOCKED"});
    const restarted=await fixture(c.root);await expect(restarted.unlock("incorrect synthetic passphrase")).rejects.toMatchObject({code:"UNLOCK_FAILED"});
    await restarted.unlock(password);expect((await restarted.readSecureTestRecord(restarted.session(),"proof"))?.description).toContain("PRIVATE_SYNTHETIC");
    const old=restarted.session();await restarted.enterDemo();expect(restarted.status().workspace).toBe("demo");
    await expect(restarted.readSecureTestRecord(old,"proof")).rejects.toMatchObject({code:"VAULT_LOCKED"});
  });
  it("rewraps passwords and restores independently protected backups without replacing a valid vault on failure",async()=>{
    const c=await fixture();await c.create("Synthetic profile",password);await c.writeSecureTestRecord(c.session(),{id:"backup",description:"PRIVATE_BACKUP_CANARY_銀行",value:"42"});
    const backup=join(c.root,"portable.myrith-backup");await c.backupTo(c.session(),backup,"independent synthetic backup passphrase");
    expect((await readFile(backup)).includes(Buffer.from("PRIVATE_BACKUP_CANARY"))).toBe(false);
    await c.changePassphrase(c.session(),password,"replacement synthetic vault passphrase");await c.lock();
    await expect(c.unlock(password)).rejects.toMatchObject({code:"UNLOCK_FAILED"});await c.unlock("replacement synthetic vault passphrase");await c.lock();
    await expect(c.restoreFrom(backup,"wrong backup passphrase",password,true)).rejects.toMatchObject({code:"RESTORE_FAILED"});
    await c.unlock("replacement synthetic vault passphrase");expect((await c.readSecureTestRecord(c.session(),"backup"))?.value).toBe("42");await c.lock();
    const clean=await fixture();await clean.restoreFrom(backup,"independent synthetic backup passphrase",password,false);await clean.unlock(password);
    expect((await clean.readSecureTestRecord(clean.session(),"backup"))?.value).toBe("42");
  });
  it("cancels an in-flight unlock and enforces a main-owned inactivity deadline",async()=>{
    let time=Date.now();const c=await fixture(undefined,factory,()=>time);await c.create("Synthetic",password);await c.lock();
    const pending=expect(c.unlock(password)).rejects.toMatchObject({code:"VAULT_LOCKED"});await c.lock();await pending;expect(c.status().state).toBe("LOCKED");
    await c.unlock(password);time+=301000;await c.tick(301);expect(c.status().state).toBe("LOCKED");
  });
  it("does not count pre-unlock system idle time against the new session",async()=>{
    let time=Date.now();const c=await fixture(undefined,factory,()=>time);await c.create("Synthetic",password);
    await c.tick(3600);expect(c.status().state).toBe("UNLOCKED");
    time+=301000;await c.tick(3600);expect(c.status().state).toBe("LOCKED");
  });
  it("treats a missing key header as recovery, never an empty first-run workspace",async()=>{
    const c=await fixture();await c.create("Synthetic",password);await c.lock();
    const manifest=JSON.parse(await readFile(join(c.root,"active.json"),"utf8")) as {slot:string};
    await unlink(join(c.root,"slots",manifest.slot,"key.json"));
    const restarted=await fixture(c.root);expect(restarted.status().state).toBe("RECOVERY_REQUIRED");expect(restarted.status().hasVault).toBe(true);
    await expect(restarted.create("Replacement",password)).rejects.toMatchObject({code:"OPERATION_NOT_AUTHORIZED"});
  });
  it("releases every owned key and database when unlock audit persistence fails",async()=>{
    let failAudit=false;let closes=0;
    const storage:StorageFactory=async(...args)=>{const db=await factory(...args);return {...db,appendAudit:async event=>{if(failAudit)throw new Error("synthetic audit failure");await db.appendAudit(event);},close:async()=>{closes++;await db.close();}};};
    const c=await fixture(undefined,storage);await c.create("Synthetic",password);await c.lock();const before=closes;failAudit=true;
    await expect(c.unlock(password)).rejects.toThrow();
    expect(Reflect.get(c,"key")===undefined).toBe(true);expect(Reflect.get(c,"database")===undefined).toBe(true);expect(closes).toBeGreaterThan(before);
  });
  it("retains one rollback generation instead of exhausting restore slots",async()=>{
    const c=await fixture();await c.create("Synthetic",password);const backup=join(c.root,"proof.myrith-backup");
    await c.backupTo(c.session(),backup,password);await c.lock();
    for(let i=0;i<9;i++)await c.restoreFrom(backup,password,password,true);
    expect((await readdir(join(c.root,"slots"))).length).toBeLessThanOrEqual(2);
    await c.unlock(password);expect(c.status().state).toBe("UNLOCKED");
  },15000);
  it("preserves every encrypted slot when the active manifest is lost",async()=>{
    const c=await fixture();await c.create("Synthetic",password);await c.lock();
    const before=await readdir(join(c.root,"slots"));await unlink(join(c.root,"active.json"));
    const restarted=await fixture(c.root);expect(restarted.status().state).toBe("RECOVERY_REQUIRED");
    expect(await readdir(join(c.root,"slots"))).toEqual(before);
  });
  it("keeps committed credentials, backup and active slot intact after pre-commit interruptions",async()=>{
    let fail:"manifest"|"header"|"backup"|undefined;
    const c=await fixture(undefined,factory,undefined,point=>{if(point===fail)throw new Error("synthetic interruption");});
    await c.create("Synthetic",password);const backup=join(c.root,"proof.myrith-backup");await c.backupTo(c.session(),backup,password);
    const originalBackup=await readFile(backup);const originalManifest=await readFile(join(c.root,"active.json"));
    fail="header";await expect(c.changePassphrase(c.session(),password,"changed synthetic passphrase")).rejects.toThrow();await c.lock();await c.unlock(password);
    fail="backup";await expect(c.backupTo(c.session(),backup,password)).rejects.toMatchObject({code:"BACKUP_FAILED"});expect((await readFile(backup)).equals(originalBackup)).toBe(true);
    await c.lock();fail="manifest";await expect(c.restoreFrom(backup,password,password,true)).rejects.toMatchObject({code:"RESTORE_FAILED"});
    expect((await readFile(join(c.root,"active.json"))).equals(originalManifest)).toBe(true);fail=undefined;
    const restarted=await fixture(c.root);await restarted.unlock(password);expect(restarted.status().state).toBe("UNLOCKED");
  });
  it("does not return an in-flight protected read after lock revokes its session",async()=>{
    let finish:()=>void=()=>undefined;let began:()=>void=()=>undefined;const started=new Promise<void>(resolve=>{began=resolve;});
    const storage:StorageFactory=async(...args)=>{const db=await factory(...args);return {...db,readTestRecord:async()=>{began();await new Promise<void>(resolve=>{finish=resolve;});return {id:"proof",description:"Synthetic",value:"1"};}};};
    const c=await fixture(undefined,storage);await c.create("Synthetic",password);
    const read=expect(c.readSecureTestRecord(c.session(),"proof")).rejects.toMatchObject({code:"VAULT_LOCKED"});await started;
    const locking=c.lock();expect(c.status().state).toBe("LOCKING");finish();await read;await locking;expect(c.status().state).toBe("LOCKED");
  });
  it("coalesces overlapping locks until storage closes and prevents premature unlock or restore",async()=>{
    let finish:()=>void=()=>undefined;let began:()=>void=()=>undefined;const started=new Promise<void>(resolve=>{began=resolve;});let delay=true;
    const storage:StorageFactory=async(...args)=>{const db=await factory(...args);return {...db,close:async()=>{if(delay){began();await new Promise<void>(resolve=>{finish=resolve;});}await db.close();}};};
    const c=await fixture(undefined,storage);await c.create("Synthetic",password);const first=c.lock();await started;
    let secondDone=false;const second=c.lock().then(()=>{secondDone=true;});await Promise.resolve();expect(secondDone).toBe(false);expect(c.status().state).toBe("LOCKING");
    await expect(c.unlock(password)).rejects.toMatchObject({code:"OPERATION_NOT_AUTHORIZED"});
    await expect(c.restoreFrom(join(c.root,"missing"),password,password,true)).rejects.toMatchObject({code:"OPERATION_NOT_AUTHORIZED"});
    delay=false;finish();await Promise.all([first,second]);await c.unlock(password);expect(c.status().state).toBe("UNLOCKED");expect(Reflect.get(c,"key")!==undefined).toBe(true);
  });
  it("backs off failed unlocks and resets backoff only after valid authentication",async()=>{
    let time=Date.now();const c=await fixture(undefined,factory,()=>time);await c.create("Synthetic",password);await c.lock();
    for(let i=0;i<3;i++)await expect(c.unlock("incorrect synthetic passphrase")).rejects.toMatchObject({code:"UNLOCK_FAILED"});
    expect(c.status().retryAfter).toBe(1000);await expect(c.unlock(password)).rejects.toMatchObject({code:"THROTTLED"});time+=1001;
    await c.unlock(password);expect(c.status().retryAfter).toBe(0);await c.tick(0);expect(c.status().state).toBe("UNLOCKED");time+=3600001;await c.tick(0);expect(c.status().state).toBe("LOCKED");
  });
  it("excludes OS-bound credentials from portable snapshots and restored vaults",async()=>{
    let first=true;
    const storage:StorageFactory=async(...args)=>{const db=await factory(...args);if(args[2] && first){first=false;await db.setCredential("provider:fictional:api-key",Buffer.from("opaque-synthetic-OS-protected-handle"));}return db;};
    const c=await fixture(undefined,storage);await c.create("Synthetic",password);const backup=join(c.root,"credential-exclusion.myrith-backup");
    const source=Reflect.get(c,"database") as VaultStorage;expect(await source.getCredential("provider:fictional:api-key")).toBeDefined();
    await c.backupTo(c.session(),backup,password);expect(await source.getCredential("provider:fictional:api-key")).toBeDefined();await c.lock();
    const restored=await fixture();await restored.restoreFrom(backup,password,password,false);await restored.unlock(password);
    expect(await (Reflect.get(restored,"database") as VaultStorage).getCredential("provider:fictional:api-key")).toBeUndefined();
  });
});
