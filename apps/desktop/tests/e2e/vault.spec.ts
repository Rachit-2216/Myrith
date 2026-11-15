import {expect,_electron} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {readFile,readdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {test,appRoot} from "./fixtures";
test.use({startInDemo:false,vaultDiagnostics:true});
const passphrase="Synthetic verification passphrase 🔐 only";
const marker="SYNTHETIC_PRIVATE_CANARY_银行_94823".padEnd(80,"W");
const backupPassphrase="Independent synthetic backup recovery phrase";
async function create(page:import("@playwright/test").Page){
  await page.getByRole("button",{name:"Create personal vault",exact:true}).click();
  await page.getByLabel("Profile name",{exact:true}).fill(marker);
  await page.getByLabel("Passphrase",{exact:true}).fill(passphrase);
  await page.getByLabel("Confirm passphrase",{exact:true}).fill(passphrase);
  await page.getByRole("checkbox",{name:/losing the passphrase/}).check();
  await page.getByRole("button",{name:"Create vault",exact:true}).click();
  await expect(page.getByRole("button",{name:"Lock Now",exact:true}).first()).toBeVisible();
}
async function session(page:import("@playwright/test").Page){return page.evaluate(async()=>{
  const reply=await window.myrith!.vault!.getStatus();if(!reply.ok || !reply.data.profile)throw new Error("Missing authorized fixture session");
  return {profileId:reply.data.profile.id,epoch:reply.data.epoch};
});}
async function unlock(page:import("@playwright/test").Page,value=passphrase){
  await page.getByLabel("Passphrase",{exact:true}).fill(value);await page.getByRole("button",{name:"Unlock vault",exact:true}).click();
  await expect(page.getByRole("button",{name:"Lock Now",exact:true}).first()).toBeVisible();
}

test("offline encrypted persistence survives restart and lock revokes real IPC access",async({desktop},info)=>{
  const {app,page,environment}=desktop;const network:{privateMarker:boolean;external:boolean}[]=[];const logs:string[]=[];
  page.on("console",message=>logs.push(message.text()));page.on("request",request=>network.push({privateMarker:(request.url()+request.postData()).includes(marker),external:/^https?:/.test(request.url())}));
  await page.context().setOffline(true);await create(page);const authorized=await session(page);
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0]!.setSize(980,680));
  await expect.poll(()=>page.getByRole("heading",{level:1}).evaluate(element=>element.getBoundingClientRect().right<=innerWidth-16)).toBe(true);
  const written=await page.evaluate(async({authorized,marker})=>window.myrith!.vaultDiagnostics!.write({session:authorized,record:{id:"proof",description:marker,value:"12345"}}),{authorized,marker});
  expect(written.ok).toBe(true);
  const credential=await page.evaluate(async authorized=>window.myrith!.vaultDiagnostics!.credentialCheck({session:authorized}),authorized);expect(credential).toEqual({ok:true,data:true});
  const denied=await page.evaluate(async authorized=>window.myrith!.vaultDiagnostics!.deniedEgress({session:authorized}),authorized);expect(denied).toMatchObject({ok:false,error:{code:"NETWORK_POLICY_DENIED"}});
  await page.getByRole("button",{name:"Lock Now",exact:true}).click();await expect(page.getByRole("heading",{name:"Welcome back",exact:true})).toBeVisible();
  await expect(page.getByText(marker,{exact:true})).toHaveCount(0);
  expect(await page.evaluate(async authorized=>window.myrith!.vaultDiagnostics!.read({session:authorized,id:"proof"}),authorized)).toMatchObject({ok:false,error:{code:"VAULT_LOCKED"}});
  await page.getByLabel("Passphrase",{exact:true}).fill("incorrect synthetic passphrase");await page.getByRole("button",{name:"Unlock vault",exact:true}).click();
  await expect(page.getByRole("alert")).toContainText("could not be unlocked");
  const root=join(environment.MYRITH_DEV_USER_DATA!,"protected-data");const manifest=JSON.parse(await readFile(join(root,"active.json"),"utf8")) as {slot:string};const directory=join(root,"slots",manifest.slot);
  for(const file of await readdir(directory)){const bytes=await readFile(join(directory,file));expect(bytes.includes(Buffer.from(marker)),`encrypted file ${file}`).toBe(false);}
  const ordinary=spawnSync(process.execPath,["--experimental-sqlite","-e","const {DatabaseSync}=require('node:sqlite');try{const d=new DatabaseSync(process.argv[1],{readOnly:true});d.prepare('SELECT display_name FROM profile').get();process.exitCode=2}catch{process.exitCode=0}",join(directory,"vault.sqlite")],{encoding:"utf8"});
  expect(ordinary.status).toBe(0);expect(ordinary.stdout).toBe("");
  expect(network.some(e=>e.privateMarker || e.external)).toBe(false);expect(logs.some(value=>value.includes(marker) || value.includes(passphrase))).toBe(false);
  await page.screenshot({path:info.outputPath("locked-dark.png")});await app.close();
  const restarted=await _electron.launch({args:[appRoot],env:environment,timeout:20000});
  try{const restored=await restarted.firstWindow();await expect(restored.getByRole("heading",{name:"Welcome back",exact:true})).toBeVisible();await unlock(restored);
    const current=await session(restored);const read=await restored.evaluate(async current=>window.myrith!.vaultDiagnostics!.read({session:current,id:"proof"}),current);
    expect(read).toMatchObject({ok:true,data:{description:marker,value:"12345"}});
  }finally{await restarted.close();}
});

test("backup UI authenticates recovery and passphrase changes retain safe failure behavior",async({desktop},info)=>{
  const {app,page,environment}=desktop;const outbound:boolean[]=[];const sensitiveLogs:boolean[]=[];
  page.on("request",request=>outbound.push(/^https?:/.test(request.url()) || (request.url()+request.postData()).includes(marker)));
  page.on("console",message=>sensitiveLogs.push([marker,passphrase,backupPassphrase].some(value=>message.text().includes(value))));
  await page.context().setOffline(true);await create(page);const authorized=await session(page);
  await page.evaluate(async authorized=>window.myrith!.vaultDiagnostics!.write({session:authorized,record:{id:"backup",description:"SYNTHETIC_BACKUP_PRIVATE_RECORD",value:"42"}}),authorized);
  const path=join(environment.MYRITH_DEV_USER_DATA!,"proof.myrith-backup");
  await app.evaluate(({dialog},path)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:path});dialog.showOpenDialog=async()=>({canceled:false,filePaths:[path]});dialog.showMessageBox=async()=>({response:1,checkboxChecked:false});},path);
  await page.evaluate(()=>{location.hash="/settings/data-backups";});
  await page.getByRole("button",{name:"Create encrypted backup",exact:true}).click();
  await page.getByLabel("Backup passphrase",{exact:true}).fill(backupPassphrase);await page.getByLabel("Confirm passphrase",{exact:true}).fill(backupPassphrase);
  await page.getByRole("checkbox",{name:/losing the passphrase/}).check();await page.getByRole("button",{name:"Save encrypted backup",exact:true}).click();
  await expect(page.getByText("Encrypted backup saved.",{exact:true})).toBeVisible();
  const bytes=await readFile(path);expect(bytes.includes(Buffer.from("SYNTHETIC_BACKUP_PRIVATE_RECORD"))).toBe(false);
  await page.getByRole("button",{name:"Change passphrase",exact:true}).click();
  const replacement="Replacement synthetic vault passphrase only";
  await page.getByLabel("Current passphrase",{exact:true}).fill(passphrase);await page.getByLabel("New vault passphrase",{exact:true}).fill(replacement);await page.getByLabel("Confirm passphrase",{exact:true}).fill(replacement);
  await page.getByRole("checkbox",{name:/old backups remain valid/}).check();await page.getByRole("dialog").getByRole("button",{name:"Change passphrase",exact:true}).click();
  await expect(page.getByText(/Vault passphrase changed/)).toBeVisible();await page.getByRole("button",{name:"Lock Now",exact:true}).first().click();
  await expect(page.getByRole("heading",{name:"Welcome back",exact:true})).toBeVisible();
  const wrong=await page.evaluate(async()=>window.myrith!.vault!.restore({backupPassphrase:"wrong synthetic recovery phrase",newPassphrase:"new synthetic restored passphrase"}));
  expect(wrong).toMatchObject({ok:false,error:{code:"RESTORE_FAILED"}});
  await unlock(page,replacement);await page.getByRole("button",{name:"Lock Now",exact:true}).first().click();
  await page.getByRole("button",{name:"Restore encrypted backup",exact:true}).click();
  await page.getByLabel("Backup passphrase",{exact:true}).fill(backupPassphrase);await page.getByLabel("New vault passphrase",{exact:true}).fill(passphrase);await page.getByLabel("Confirm passphrase",{exact:true}).fill(passphrase);
  await page.getByRole("checkbox",{name:/losing the passphrase/}).check();await page.getByRole("button",{name:"Choose backup and restore",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Welcome back",exact:true})).toBeVisible();await unlock(page);
  const current=await session(page);expect(await page.evaluate(async current=>window.myrith!.vaultDiagnostics!.read({session:current,id:"backup"}),current)).toMatchObject({ok:true,data:{value:"42"}});
  const corrupt=Buffer.from(bytes);corrupt[corrupt.length-5]=corrupt[corrupt.length-5]!^1;await writeFile(path,corrupt);await page.getByRole("button",{name:"Lock Now",exact:true}).first().click();
  await expect(page.getByRole("heading",{name:"Welcome back",exact:true})).toBeVisible();
  expect(await page.evaluate(async backupPassphrase=>window.myrith!.vault!.restore({backupPassphrase,newPassphrase:"new synthetic restored passphrase"}),backupPassphrase)).toMatchObject({ok:false,error:{code:"RESTORE_FAILED"}});
  await unlock(page);expect(outbound.some(Boolean)).toBe(false);expect(sensitiveLogs.some(Boolean)).toBe(false);await page.screenshot({path:info.outputPath("personal-settings-dark.png")});
});

test("system events, native preference restart and Demo isolation preserve keyboard access",async({desktop},info)=>{
  const {app,page,environment}=desktop;await create(page);const old=await session(page);
  await page.getByRole("button",{name:"Switch to light theme",exact:true}).click();
  for(const event of ["lock-screen","suspend","resume"] as const){
    await app.evaluate(({powerMonitor},event)=>{powerMonitor.emit(event);},event);
    await expect(page.getByRole("heading",{name:"Welcome back",exact:true})).toBeVisible();await unlock(page);
  }
  await page.getByRole("button",{name:"Explore Demo",exact:true}).click();
  await expect(page.getByText("Fictional Maya Rao",{exact:true})).toBeVisible();await expect(page.getByText(marker,{exact:true})).toHaveCount(0);
  expect(await page.evaluate(async old=>window.myrith!.vaultDiagnostics!.read({session:old,id:"proof"}),old)).toMatchObject({ok:false,error:{code:"VAULT_LOCKED"}});
  await page.getByRole("button",{name:"Enter Personal",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Welcome back",exact:true})).toBeVisible();
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0]!.setSize(980,680));
  expect((await new AxeBuilder({page}).setLegacyMode().withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze()).violations).toEqual([]);
  await page.getByLabel("Passphrase",{exact:true}).focus();await expect(page.getByLabel("Passphrase",{exact:true})).toBeFocused();
  await page.screenshot({path:info.outputPath("locked-light-compact.png")});await app.close();
  const restarted=await _electron.launch({args:[appRoot],env:environment,timeout:20000});try{const p=await restarted.firstWindow();await expect(p.getByRole("heading",{name:"Welcome back",exact:true})).toBeVisible();await expect(p.locator("html")).toHaveAttribute("data-theme","light");}finally{await restarted.close();}
});
