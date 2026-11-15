import { afterEach, describe, expect, it } from "vitest";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomBytes } from "node:crypto";
import { VaultDatabase } from "../../src/main/vault/database";
import Database from "better-sqlite3-multiple-ciphers";
import {spawn} from "node:child_process";
import {createRequire} from "node:module";
const roots: string[] = [];
afterEach(async () => { for (const p of roots.splice(0)) await rm(p, { recursive: true, force: true }); });
describe("native encrypted database", () => {
  it("persists only encrypted pages and makes a consistent encrypted snapshot", async () => {
    const root = await mkdtemp(join(tmpdir(), "myrith-synthetic-")); roots.push(root);
    const path = join(root, "vault.sqlite"); const key = randomBytes(32);
    const database = new VaultDatabase(path, key, true, "Fictional test profile");
    const marker = "SYNTHETIC_PRIVATE_CANARY_银行_40915";
    database.writeTestRecord({ id: "sample", description: marker, value: "12345" });
    database.appendAudit({event:"VAULT_CREATED",at:new Date().toISOString()});
    expect(database.readTestRecord("sample")?.description).toBe(marker);
    const snapshot = join(root, "snapshot.sqlite"); database.snapshot(snapshot);
    database.close();
    for (const file of await readdir(root)) expect((await readFile(join(root,file))).includes(Buffer.from(marker))).toBe(false);
    const copy = new VaultDatabase(snapshot,key,false);
    expect(copy.readTestRecord("sample")?.value).toBe("12345"); copy.close();
    expect(()=>new VaultDatabase(path,randomBytes(32),false)).toThrow();
    const reopened=new VaultDatabase(path,key,false); expect(reopened.profileName()).toBe("Fictional test profile"); reopened.close(); key.fill(0);
  });
  it("rolls back failed migrations and refuses unknown schema metadata", async () => {
    const root = await mkdtemp(join(tmpdir(),"myrith-schema-")); roots.push(root);
    const db = new VaultDatabase(join(root,"vault.sqlite"),randomBytes(32),true,"Synthetic");
    expect(()=>db.migrate([{ version:2, id:"failure-probe", sql:"CREATE TABLE rollback_probe(id INTEGER); INVALID SQL" }])).toThrow();
    expect(db.schemaVersion()).toBe(1);
    expect(db.integrity()).toBe(true); db.close();
  });
  it.each(["PRAGMA user_version=2", "CREATE TRIGGER unexpected AFTER INSERT ON profile BEGIN DELETE FROM credentials; END", "DROP TABLE profile; CREATE VIEW profile AS SELECT 1 AS id, 'untrusted' AS display_name", "DELETE FROM ui_settings", "UPDATE profile SET display_name=''", "INSERT INTO security_audit(event,created_at) VALUES('UNKNOWN','bad-time')"])("rejects unsupported authenticated schema or data: %s",async sql=>{
    const root=await mkdtemp(join(tmpdir(),"myrith-schema-denial-"));roots.push(root);
    const path=join(root,"vault.sqlite");const key=randomBytes(32);
    new VaultDatabase(path,key,true,"Synthetic").close();
    const db=new Database(path);const raw=Buffer.concat([Buffer.from("raw:bin:"),key]);
    try{db.pragma("cipher='chacha20'");db.key(raw);db.exec(sql);}finally{raw.fill(0);db.close();}
    expect(()=>new VaultDatabase(path,key,false)).toThrow("Protected storage could not open");key.fill(0);
  });
  it("recovers the last committed encrypted transaction after a writer process is killed",async()=>{
    const root=await mkdtemp(join(tmpdir(),"myrith-write-crash-"));roots.push(root);const path=join(root,"vault.sqlite");const key=randomBytes(32);
    new VaultDatabase(path,key,true,"Synthetic").close();
    const script=`const fs=require('node:fs');const D=require(process.argv[2]);const k=fs.readFileSync(0);const d=new D(process.argv[1]);d.pragma("cipher='chacha20'");const r=Buffer.concat([Buffer.from('raw:bin:'),k]);d.key(r);r.fill(0);k.fill(0);d.pragma('synchronous=FULL');d.exec('BEGIN IMMEDIATE');d.prepare('INSERT INTO secure_test_records VALUES(?,?,?,?)').run('interrupted','SYNTHETIC_INTERRUPTED_PRIVATE_CANARY','1',new Date().toISOString());process.stdout.write('READY');setInterval(()=>{},1000);`;
    const child=spawn(process.execPath,["-e",script,path,createRequire(import.meta.url).resolve("better-sqlite3-multiple-ciphers")],{stdio:["pipe","pipe","pipe"],windowsHide:true});
    const exited=new Promise<void>(resolve=>child.once("exit",()=>resolve()));
    try{
      const ready=new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error("Synthetic writer did not reach transaction")),10000);child.once("error",reject);child.stdout.once("data",data=>{clearTimeout(timer);if(data.toString()==="READY")resolve();else reject(new Error("Unexpected writer status"));});child.once("exit",()=>{clearTimeout(timer);reject(new Error("Synthetic writer exited early"));});});
      child.stdin.end(key);await ready;child.kill("SIGKILL");await exited;
      for(const file of await readdir(root))expect((await readFile(join(root,file))).includes(Buffer.from("SYNTHETIC_INTERRUPTED_PRIVATE_CANARY"))).toBe(false);
      const recovered=new VaultDatabase(path,key,false);expect(recovered.integrity()).toBe(true);expect(recovered.readTestRecord("interrupted")).toBeUndefined();recovered.close();
    }finally{child.kill("SIGKILL");await exited;key.fill(0);}
  });
});
