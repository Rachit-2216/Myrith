import {afterEach,describe,expect,it} from "vitest";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomBytes} from "node:crypto";
import {VaultDatabase} from "../../src/main/vault/database";
import Database from "better-sqlite3-multiple-ciphers";
import {financeMigration} from "../../src/main/finance/schema";
const roots:string[]=[];
const profileId="59420bd0-c6f7-45cb-a998-3846bc39f695";
afterEach(async()=>{for(const root of roots.splice(0))await rm(root,{recursive:true,force:true});});
describe("financial schema upgrade",()=>{
  it("upgrades a verified legacy database exactly once without changing protected profile data",async()=>{
    const root=await mkdtemp(join(tmpdir(),"myrith-finance-migration-"));roots.push(root);const path=join(root,"vault.sqlite");const key=randomBytes(32);
    const db=new VaultDatabase(path,key,true,"SYNTHETIC_PRIVATE_FINANCE_PROFILE");
    try{
      expect(db.schemaVersion()).toBe(1);db.upgradeFinance(profileId);expect(db.schemaVersion()).toBe(2);expect(db.financeProfileId()).toBe(profileId);db.upgradeFinance(profileId);expect(db.schemaVersion()).toBe(2);expect(db.integrity()).toBe(true);
      const raw=Reflect.get(db,"db") as {prepare:(sql:string)=>{all:()=>{name:string}[]};pragma:(sql:string,options:{simple:true})=>unknown};
      const tables=raw.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(row=>row.name);
      expect(tables).toEqual(expect.arrayContaining(["financial_accounts","ledger_accounts","financial_events","journals","journal_postings","account_ownership","source_evidence","source_identities","balance_snapshots","valuation_snapshots","fx_snapshots","financial_positions","liabilities","liability_payments","money_allocations","reconciliation_issues","reconciliation_candidates","finance_audit"]));
      expect(raw.pragma("foreign_keys",{simple:true})).toBe(1);
    }finally{db.close();}
    const reopened=new VaultDatabase(path,key,false,"",profileId);
    try{expect(reopened.profileName()).toBe("SYNTHETIC_PRIVATE_FINANCE_PROFILE");expect(reopened.financeProfileId()).toBe(profileId);}finally{reopened.close();key.fill(0);}
    expect((await readFile(path)).includes(Buffer.from("SYNTHETIC_PRIVATE_FINANCE_PROFILE"))).toBe(false);
  });
  it("rolls back all financial DDL on failure and rejects a different financial profile",async()=>{
    const root=await mkdtemp(join(tmpdir(),"myrith-finance-rollback-"));roots.push(root);const path=join(root,"vault.sqlite");const key=randomBytes(32);
    const db=new VaultDatabase(path,key,true,"Synthetic");
    try{expect(()=>db.migrate([{...financeMigration,sql:financeMigration.sql+"\nINVALID MIGRATION"}])).toThrow();expect(db.schemaVersion()).toBe(1);db.upgradeFinance(profileId);expect(db.schemaVersion()).toBe(2);}finally{db.close();}
    expect(()=>new VaultDatabase(path,key,false,"","59420bd0-c6f7-45cb-a998-3846bc39f696")).toThrow("Protected storage could not open");key.fill(0);
  });
  it("rejects altered quoted literals even when SQLite schema names and checksums still match",async()=>{
    const root=await mkdtemp(join(tmpdir(),"myrith-finance-schema-tamper-"));roots.push(root);const path=join(root,"vault.sqlite");const key=randomBytes(32);
    const db=new VaultDatabase(path,key,true,"Synthetic");db.upgradeFinance(profileId);db.close();
    const raw=new Database(path);const binary=Buffer.concat([Buffer.from("raw:bin:"),key]);
    try{raw.pragma("cipher='chacha20'");raw.key(binary);raw.unsafeMode(true);raw.pragma("writable_schema=ON");const entry=raw.prepare("SELECT sql FROM sqlite_master WHERE name='finance_scope'").get() as {sql:string};raw.prepare("UPDATE sqlite_master SET sql=? WHERE name='finance_scope'").run(entry.sql.replace("'SYNTHETIC'","'synthetic'"));}finally{binary.fill(0);raw.close();}
    let opened:VaultDatabase|undefined;
    try{expect(()=>{opened=new VaultDatabase(path,key,false,"",profileId);}).toThrow("Protected storage could not open");}finally{opened?.close();key.fill(0);}
  });
});
