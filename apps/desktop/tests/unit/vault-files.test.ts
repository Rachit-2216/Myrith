import {afterEach,expect,it} from "vitest";
import {mkdtemp,readFile,rm,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {atomicWrite,readBounded} from "../../src/main/vault/files";
import {CredentialStore} from "../../src/main/vault/credentials";
const roots:string[]=[];
afterEach(async()=>{for(const root of roots.splice(0))await rm(root,{recursive:true,force:true});});
it("keeps the previous file intact when staging fails and bounds reads",async()=>{
  const root=await mkdtemp(join(tmpdir(),"myrith-atomic-"));roots.push(root);const path=join(root,"active.json");
  await writeFile(path,"old");
  await expect(atomicWrite(path,Buffer.from("replacement"),()=>{throw new Error("synthetic disk failure");})).rejects.toThrow();
  expect(await readFile(path,"utf8")).toBe("old");
  await atomicWrite(path,Buffer.from("new"));expect((await readBounded(path,8)).toString()).toBe("new");
  await expect(readBounded(path,2)).rejects.toThrow();
});
it("does not write credentials when OS protection fails and only retrieves internally",async()=>{
  const values=new Map<string,Buffer>();
  const database={setCredential:async(k:string,v:Buffer)=>{values.set(k,Buffer.from(v));},getCredential:async(k:string)=>values.get(k)?Buffer.from(values.get(k)!):undefined,deleteCredential:async(k:string)=>{values.delete(k);}};
  const unavailable=new CredentialStore({available:async()=>false,encrypt:async()=>Buffer.alloc(0),decrypt:async()=>""});
  await expect(unavailable.store(database,"synthetic-diagnostic","synthetic-secret")).rejects.toThrow("CREDENTIAL_STORE_UNAVAILABLE");expect(values.size).toBe(0);
  let syntheticOsValue="";
  // Opaque fake OS handle tests the adapter contract, not cryptographic strength.
  const os=new CredentialStore({available:async()=>true,encrypt:async value=>{syntheticOsValue=value;return Buffer.from("opaque-test-os-handle");},decrypt:async()=>syntheticOsValue});
  await os.store(database,"synthetic-diagnostic","synthetic-secret");expect(values.get("synthetic-diagnostic")?.includes(Buffer.from("synthetic-secret"))).toBe(false);
  expect(await os.retrieveInternal(database,"synthetic-diagnostic")).toBe("synthetic-secret");
  await os.remove(database,"synthetic-diagnostic");expect(await os.exists(database,"synthetic-diagnostic")).toBe(false);
});
it("preserves an existing protected credential on OS replacement failure and sanitizes decryption errors",async()=>{
  let stored=Buffer.from("existing-opaque-OS-protected-handle");
  const database={setCredential:async(_purpose:string,value:Buffer)=>{stored=Buffer.from(value);},getCredential:async()=>Buffer.from(stored),deleteCredential:async()=>{stored=Buffer.alloc(0);}};
  const os=new CredentialStore({available:async()=>true,encrypt:async()=>{throw new Error("SYNTHETIC_SECRET_MUST_NOT_ESCAPE");},decrypt:async()=>{throw new Error("SYNTHETIC_SECRET_MUST_NOT_ESCAPE");}});
  await expect(os.store(database,"synthetic-diagnostic","new synthetic secret")).rejects.toThrow("CREDENTIAL_STORE_UNAVAILABLE");expect(stored.toString()).toBe("existing-opaque-OS-protected-handle");
  await expect(os.retrieveInternal(database,"synthetic-diagnostic")).rejects.toThrow("CREDENTIAL_STORE_UNAVAILABLE");
});
