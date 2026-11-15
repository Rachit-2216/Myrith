import Database from "better-sqlite3-multiple-ciphers";
import { createHash } from "node:crypto";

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
const canonicalSql=(sql:string)=>sql.replace(/\s+/g,"").replace(/;$/,"").toLowerCase();
const expectedTables=new Map([migrationTable,...foundation.sql.split(";").map(sql=>sql.trim()).filter(Boolean)].map(sql=>[/CREATE TABLE (\w+)/i.exec(sql)![1]!,canonicalSql(sql)]));

/** Trusted database implementation. Used off the main thread in production.
 * No instance or SQL method is exposed to the renderer. */
export class VaultDatabase {
  private readonly db: Database.Database;
  constructor(path: string, key: Buffer, create: boolean, profileName = "") {
    if (key.length !== 32) throw new Error("Invalid storage key");
    const db = new Database(path,{fileMustExist:!create,timeout:1000});
    this.db=db;
    const raw=Buffer.concat([Buffer.from("raw:bin:"),key]);
    try {
      db.pragma("cipher='chacha20'");
      if (db.key(raw)!==0) throw new Error("Storage initialization failed");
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
      }
      this.validateSchema();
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
  private validateSchema() {
    if(this.schemaVersion()!==1) throw new Error("Unsupported schema");
    // A correctly authenticated portable file can still contain an unsupported
    // SQLite schema. Inspect metadata before issuing any application query;
    // views, triggers and virtual tables are never part of this foundation.
    const objects=this.db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master").all() as {type:string;name:string;tbl_name:string;sql:string|null}[];
    const tables=objects.filter(row=>row.type==="table");
    if(tables.length!==expectedTables.size || tables.some(row=>typeof row.sql!=="string" || expectedTables.get(row.name)!==canonicalSql(row.sql)))throw new Error("Unsupported storage schema");
    if(objects.some(row=>row.type!=="table" && !(row.type==="index" && row.sql===null && /^sqlite_autoindex_(ui_settings|secure_test_records|credentials)_1$/.test(row.name) && expectedTables.has(row.tbl_name))))throw new Error("Unsupported storage object");
    const history=this.db.prepare("SELECT version,identifier,checksum FROM schema_migrations ORDER BY version").all() as {version:number;identifier:string;checksum:string}[];
    if(history.length!==1 || history[0]?.version!==1 || history[0]?.identifier!==foundation.id || history[0]?.checksum!==checksum(foundation)) throw new Error("Migration metadata invalid");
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
  }
  schemaVersion() { return this.db.pragma("user_version",{simple:true}) as number; }
  integrity() { return this.db.pragma("integrity_check",{simple:true})==="ok"; }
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
