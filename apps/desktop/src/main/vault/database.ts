import Database from "better-sqlite3-multiple-ciphers";
import { createHash } from "node:crypto";
import {financeCurrencies,financeMigration,financeObjects} from "../finance/schema";
import {FinanceService} from "../finance/services";
import {validateFinancialState} from "../finance/validate";
import {BankingService} from "../banking/service";
import {validateBankingState} from "../banking/validate";
import {bankingMigration,bankingObjects} from "../banking/schema";
import type {FinanceOperation} from "@myrith/finance-core";

export type SecureTestRecord = { id: string; description: string; value: string; createdAt?: string };
export type Migration = { version: number; id: string; sql: string };
export type SecurityEventName = "VAULT_CREATED" | "UNLOCKED" | "LOCKED" | "UNLOCK_FAILED" | "PASSPHRASE_CHANGED" | "BACKUP_CREATED" | "BACKUP_RESTORED" | "CREDENTIAL_CHANGED" | "CREDENTIAL_REMOVED" | "EGRESS_DENIED" | "AUTOLOCK_CHANGED";
export type SecurityEvent = { event: SecurityEventName; at: string };
const securityEvents=new Set<SecurityEventName>(["VAULT_CREATED","UNLOCKED","LOCKED","UNLOCK_FAILED","PASSPHRASE_CHANGED","BACKUP_CREATED","BACKUP_RESTORED","CREDENTIAL_CHANGED","CREDENTIAL_REMOVED","EGRESS_DENIED","AUTOLOCK_CHANGED"]);
const foundation: Migration = {version:1,id:"protected-foundation",sql:`
  CREATE TABLE profile (id INTEGER PRIMARY KEY CHECK(id=1), display_name TEXT NOT NULL);
  CREATE TABLE ui_settings (name TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE security_audit (id INTEGER PRIMARY KEY, event TEXT NOT NULL, created_at TEXT NOT NULL);
  CREATE TABLE secure_test_records (id TEXT PRIMARY KEY, description TEXT NOT NULL, value TEXT NOT NULL, created_at TEXT NOT NULL);
  CREATE TABLE credentials (purpose TEXT PRIMARY KEY, protected_value BLOB NOT NULL);
`};
const checksum=(migration:Migration)=>createHash("sha256").update(migration.sql).digest("hex");
const migrationTable="CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY, identifier TEXT NOT NULL, checksum TEXT NOT NULL)";
// SQL keywords/spacing may normalize, but quoted CHECK/trigger literals must
// retain their exact semantics. Lowercasing the entire SQL would hide tampering.
const canonicalSql=(sql:string)=>sql.replace(/'(?:''|[^'])*'|[^']+/g,part=>part.startsWith("'")?part:part.replace(/\s+/g,"").toLowerCase()).replace(/;$/,"");
const expectedTables=new Map([migrationTable,...foundation.sql.split(";").map(sql=>sql.trim()).filter(Boolean)].map(sql=>[/CREATE TABLE (\w+)/i.exec(sql)![1]!,canonicalSql(sql)]));

/** Trusted database implementation. Used off the main thread in production.
 * No instance or SQL method is exposed to the renderer. */
export class VaultDatabase {
  private readonly db: Database.Database;
  constructor(path: string, key: Buffer, create: boolean, profileName = "",expectedProfileId?:string,classification:"PRIVATE_FINANCIAL"|"SYNTHETIC"="PRIVATE_FINANCIAL") {
    if (key.length !== 32) throw new Error("Invalid storage key");
    const db = new Database(path,{fileMustExist:!create,timeout:1000});
    this.db=db;
    const raw=Buffer.concat([Buffer.from("raw:bin:"),key]);
    try {
      db.pragma("cipher='chacha20'");
      // SQLite3MC cannot key an in-memory database. This exception is confined
      // to explicitly synthetic Demo storage: no file or Personal data exists.
      if(path===":memory:"){if(!create||classification!=="SYNTHETIC")throw new Error("Memory storage is synthetic only");}
      else if (db.key(raw)!==0) throw new Error("Storage initialization failed");
      db.pragma("temp_store=MEMORY");
      db.pragma("foreign_keys=ON");
      db.pragma("trusted_schema=OFF");
      db.pragma("secure_delete=ON");
      db.pragma("synchronous=FULL");
      // Bounded, durable rollback journals contain encrypted pages. Avoid a
      // long-lived WAL for this single-writer foundational service.
      db.pragma("journal_mode=DELETE");
      db.pragma("max_page_count=8192");
      db.prepare("SELECT count(*) FROM sqlite_master").get();
      if(create) {
        db.exec(migrationTable);
        this.migrate([foundation]);
        db.prepare("INSERT INTO profile(id,display_name) VALUES(1,?)").run(profileName);
        db.prepare("INSERT INTO ui_settings(name,value) VALUES('autoLockMinutes','5')").run();
        if(expectedProfileId)this.upgradeBanking(expectedProfileId,classification);
      }
      this.validateSchema(expectedProfileId);
      if(expectedProfileId && this.schemaVersion()>=2 && this.financeClassification()!==classification)throw new Error("Invalid financial classification");
      if(!this.integrity()) throw new Error("Storage integrity failed");
    } catch { db.close(); throw new Error("Protected storage could not open"); }
    finally { raw.fill(0); }
  }
  migrate(migrations: readonly Migration[]) {
    const current=this.schemaVersion();
    this.db.transaction(()=>{
      let next=current;
      for(const migration of migrations) {
        if(migration.version!==next+1) throw new Error("Invalid migration sequence");
        this.db.exec(migration.sql);
        this.db.prepare("INSERT INTO schema_migrations VALUES(?,?,?)").run(migration.version,migration.id,checksum(migration));
        this.db.pragma(`user_version=${migration.version}`);
        next=migration.version;
      }
    })();
  }
  private validateSchema(expectedProfileId?:string) {
    const version=this.schemaVersion();
    if(![1,2,3].includes(version)) throw new Error("Unsupported schema");
    // A correctly authenticated portable file can still contain an unsupported
    // SQLite schema. Inspect metadata before issuing any application query;
    // views, triggers and virtual tables are never part of this foundation.
    const objects=this.db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master").all() as {type:string;name:string;tbl_name:string;sql:string|null}[];
    const expected=new Map([...expectedTables.entries()].map(([name,sql])=>[name,{type:"table",sql}]));
    if(version>=2)for(const object of financeObjects)expected.set(object.name,{type:object.type,sql:canonicalSql(object.sql)});
    if(version>=3)for(const object of bankingObjects)expected.set(object.name,{type:object.type,sql:canonicalSql(object.sql)});
    const named=objects.filter(row=>row.sql!==null);
    if(named.length!==expected.size || named.some(row=>{const wanted=expected.get(row.name);return !wanted || wanted.type!==row.type || typeof row.sql!=="string" || wanted.sql!==canonicalSql(row.sql);}))throw new Error("Unsupported storage schema");
    if(objects.some(row=>row.sql===null && !(row.type==="index" && /^sqlite_autoindex_[a-z0-9_]+_[1-9][0-9]*$/.test(row.name) && expected.get(row.tbl_name)?.type==="table")))throw new Error("Unsupported storage object");
    const history=this.db.prepare("SELECT version,identifier,checksum FROM schema_migrations ORDER BY version").all() as {version:number;identifier:string;checksum:string}[];
    const migrations=version===1?[foundation]:version===2?[foundation,financeMigration]:[foundation,financeMigration,bankingMigration];
    if(history.length!==migrations.length || history.some((entry,index)=>{const migration=migrations[index]!;return entry.version!==migration.version || entry.identifier!==migration.id || entry.checksum!==checksum(migration);})) throw new Error("Migration metadata invalid");
    const profiles=this.db.prepare("SELECT id,display_name FROM profile LIMIT 2").all() as {id:number;display_name:unknown}[];
    const name=profiles[0]?.display_name;
    // Reject ASCII control bytes in untrusted input.
    // eslint-disable-next-line no-control-regex
    if(profiles.length!==1 || profiles[0]?.id!==1 || typeof name!=="string" || !name.trim() || Array.from(name).length>80 || /[\x00-\x1f\x7f]/.test(name))throw new Error("Invalid profile");
    const settings=this.db.prepare("SELECT name,value FROM ui_settings LIMIT 2").all() as {name:string;value:unknown}[];
    if(settings.length!==1 || settings[0]?.name!=="autoLockMinutes" || !["1","5","15","30"].includes(settings[0]?.value as string))throw new Error("Invalid settings");
    const audit=this.db.prepare("SELECT event,created_at AS at FROM security_audit LIMIT 201").all() as SecurityEvent[];
    if(audit.length>200 || audit.some(row=>!securityEvents.has(row.event) || typeof row.at!=="string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(row.at) || !Number.isFinite(Date.parse(row.at))))throw new Error("Invalid audit history");
    if(this.db.prepare("SELECT 1 FROM secure_test_records WHERE typeof(id)!='text' OR length(id) NOT BETWEEN 1 AND 64 OR id GLOB '*[^a-zA-Z0-9_-]*' OR typeof(description)!='text' OR length(description)>1024 OR typeof(value)!='text' OR length(value)>128 OR typeof(created_at)!='text' OR length(created_at)>32 LIMIT 1").get())throw new Error("Invalid diagnostic record");
    if(this.db.prepare("SELECT 1 FROM credentials WHERE typeof(purpose)!='text' OR length(purpose)>256 OR typeof(protected_value)!='blob' OR length(protected_value)>32768 LIMIT 1").get())throw new Error("Invalid credential record");
    if(version>=2)this.validateFinanceFoundation(expectedProfileId);
    if(version>=3)validateBankingState(this.db,this.financeProfileId()!,this.financeClassification()!);
  }
  private validateFinanceFoundation(expectedProfileId?:string){
    const scopes=this.db.prepare("SELECT profile_id,data_class FROM finance_scope").all() as {profile_id:string;data_class:string}[];
    const scope=scopes[0];
    if(scopes.length!==1 || !scope || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(scope.profile_id) || (expectedProfileId!==undefined && scope.profile_id!==expectedProfileId) || !["PRIVATE_FINANCIAL","SYNTHETIC"].includes(scope.data_class))throw new Error("Invalid financial scope");
    const currencies=this.db.prepare("SELECT code,scale FROM currency_metadata").all() as {code:string;scale:number}[];
    if(currencies.length!==Object.keys(financeCurrencies).length || currencies.some(row=>financeCurrencies[row.code as keyof typeof financeCurrencies]!==row.scale))throw new Error("Invalid currency metadata");
    if((this.db.pragma("foreign_key_check") as unknown[]).length)throw new Error("Financial relationship integrity failed");
    validateFinancialState(this.db,scope.profile_id,scope.data_class as "PRIVATE_FINANCIAL"|"SYNTHETIC");
  }
  /** Explicit trusted upgrade only. Opening/inspecting old snapshots never
   * mutates them. Main must first preserve a verified encrypted generation. */
  upgradeFinance(profileId:string,classification:"PRIVATE_FINANCIAL"|"SYNTHETIC"="PRIVATE_FINANCIAL"){
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(profileId) || !["PRIVATE_FINANCIAL","SYNTHETIC"].includes(classification))throw new Error("Invalid financial scope");
    this.validateSchema(this.schemaVersion()>=2?profileId:undefined);
    if(this.schemaVersion()>=2){if(this.financeClassification()!==classification)throw new Error("Invalid financial scope");return;}
    this.db.transaction(()=>{
      this.migrate([financeMigration]);
      this.db.prepare("INSERT INTO finance_scope VALUES(1,?,?)").run(profileId,classification);
      const insert=this.db.prepare("INSERT INTO currency_metadata VALUES(?,?)");
      for(const [code,scale] of Object.entries(financeCurrencies))insert.run(code,scale);
      this.validateSchema(profileId);if(!this.integrity())throw new Error("Financial migration integrity failed");
    })();
  }
  upgradeBanking(profileId:string,classification:"PRIVATE_FINANCIAL"|"SYNTHETIC"="PRIVATE_FINANCIAL"){
    this.upgradeFinance(profileId,classification);
    if(this.schemaVersion()===3)return;
    this.db.transaction(()=>{this.migrate([bankingMigration]);this.validateSchema(profileId);if(!this.integrity())throw new Error("Banking migration integrity failed");})();
  }
  financeProfileId(){return this.schemaVersion()>=2?(this.db.prepare("SELECT profile_id FROM finance_scope WHERE singleton=1").get() as {profile_id:string}).profile_id:undefined;}
  financeClassification(){return this.schemaVersion()>=2?(this.db.prepare("SELECT data_class FROM finance_scope WHERE singleton=1").get() as {data_class:"PRIVATE_FINANCIAL"|"SYNTHETIC"}).data_class:undefined;}
  finance(operation:FinanceOperation,input:unknown){const profileId=this.financeProfileId(),classification=this.financeClassification();if(!profileId||!classification)throw new Error("Financial storage requires an explicit upgrade");const result=new FinanceService(this.db,profileId,classification).execute(operation,input);return operation==="getStatus"?{...result as object,schemaVersion:this.schemaVersion()}:result;}
  banking(kind:"command"|"query",input:unknown){const profileId=this.financeProfileId(),classification=this.financeClassification();if(this.schemaVersion()!==3||!profileId||!classification)throw new Error("Banking storage requires upgrade");return new BankingService(this.db,profileId,classification).execute(kind,input);}
  schemaVersion() { return this.db.pragma("user_version",{simple:true}) as number; }
  integrity() { return this.db.pragma("integrity_check",{simple:true})==="ok" && (this.db.pragma("foreign_key_check") as unknown[]).length===0; }
  profileName() { return (this.db.prepare("SELECT display_name FROM profile WHERE id=1").get() as {display_name:string}).display_name; }
  readTestRecord(id:string) {
    return this.db.prepare("SELECT id,description,value,created_at AS createdAt FROM secure_test_records WHERE id=?").get(id) as SecureTestRecord|undefined;
  }
  writeTestRecord(record:SecureTestRecord) {
    if(!/^[a-zA-Z0-9_-]{1,64}$/.test(record.id) || record.description.length>1024 || record.value.length>128) throw new Error("Invalid test record");
    this.db.transaction(()=>this.db.prepare("INSERT INTO secure_test_records VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET description=excluded.description,value=excluded.value").run(record.id,record.description,record.value,new Date().toISOString()))();
  }
  autoLockMinutes() { return Number((this.db.prepare("SELECT value FROM ui_settings WHERE name='autoLockMinutes'").get() as {value:string}).value); }
  setAutoLockMinutes(value:number) {
    if(![1,5,15,30].includes(value))throw new Error("Invalid lock interval");
    this.db.prepare("UPDATE ui_settings SET value=? WHERE name='autoLockMinutes'").run(String(value));
  }
  appendAudit(event:SecurityEvent) {
    this.db.transaction(()=>{
      this.db.prepare("INSERT INTO security_audit(event,created_at) VALUES(?,?)").run(event.event,event.at);
      this.db.exec("DELETE FROM security_audit WHERE id NOT IN (SELECT id FROM security_audit ORDER BY id DESC LIMIT 200)");
    })();
  }
  audit() { return this.db.prepare("SELECT event,created_at AS at FROM security_audit ORDER BY id DESC LIMIT 200").all() as SecurityEvent[]; }
  setCredential(purpose:string,value:Buffer) { this.db.prepare("INSERT INTO credentials VALUES(?,?) ON CONFLICT(purpose) DO UPDATE SET protected_value=excluded.protected_value").run(purpose,value); }
  getCredential(purpose:string) { return (this.db.prepare("SELECT protected_value FROM credentials WHERE purpose=?").get(purpose) as {protected_value:Buffer}|undefined)?.protected_value; }
  deleteCredential(purpose:string) { this.db.prepare("DELETE FROM credentials WHERE purpose=?").run(purpose); }
  clearCredentials() { this.db.exec("DELETE FROM credentials"); }
  snapshot(destination:string) {
    if(!this.integrity())throw new Error("Storage integrity failed");
    this.db.prepare("VACUUM INTO ?").run(destination);
  }
  close() { if(this.db.open)this.db.close(); }
}
