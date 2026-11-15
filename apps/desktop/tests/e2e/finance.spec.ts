import {expect,_electron} from '@playwright/test';
import {test,appRoot} from './fixtures';
import {runFinancialScenario,verifyFinancialScenario,type ScenarioBalances} from '../../src/main/finance/scenario';
import type {FinanceInputs,FinanceOperation} from '@myrith/finance-core';
import type {FinanceReply} from '../../src/shared/finance-api';
import type {VaultSession} from '../../src/shared/vault-types';
test.use({startInDemo:false});
const passphrase='Synthetic financial verification passphrase only';
test('normal financial API persists the exact scenario offline, survives restart and clears on lock',async({desktop},info)=>{
 test.setTimeout(120000);const {page,app,environment}=desktop;const outbound:string[]=[],logs:string[]=[];
 page.on('request',r=>{if(/^https?:/.test(r.url()))outbound.push(r.url());});page.on('console',m=>logs.push(m.text()));await page.context().setOffline(true);
 await page.getByRole('button',{name:'Create personal vault',exact:true}).click();await page.getByLabel('Profile name',{exact:true}).fill('Synthetic financial proof');await page.getByLabel('Passphrase',{exact:true}).fill(passphrase);await page.getByLabel('Confirm passphrase',{exact:true}).fill(passphrase);await page.getByRole('checkbox',{name:/losing the passphrase/}).check();await page.getByRole('button',{name:'Create vault',exact:true}).click();await expect(page.getByRole('button',{name:'Lock Now',exact:true}).first()).toBeVisible();
 const session=await page.evaluate(async()=>{const r=await window.myrith!.vault!.getStatus();if(!r.ok||!r.data.profile)throw new Error('Missing test session');return {profileId:r.data.profile.id,epoch:r.data.epoch};});
 const result=await runFinancialScenario(async(op,input)=>{
  // Fictional inputs exercise the ordinary PRIVATE_FINANCIAL channel; no
  // diagnostic seeding capability or production fuse bypass is present.
  const adjusted=structuredClone(input) as Record<string,unknown>;if('classification' in adjusted)adjusted.classification='PRIVATE_FINANCIAL';if(adjusted.sourceType==='SYNTHETIC_DEMO')adjusted.sourceType='MANUAL';if(adjusted.event)(adjusted.event as {classification:string}).classification='PRIVATE_FINANCIAL';
  const reply=await page.evaluate(async({op,input,session})=>{const method=window.myrith!.finance![op] as (request:{session:VaultSession;input:FinanceInputs[FinanceOperation]})=>Promise<FinanceReply<unknown>>;return method({session,input});},{op,input:adjusted as FinanceInputs[FinanceOperation],session});if(!reply.ok)throw new Error(reply.error.code);return reply.data;
 },session.profileId);expect(result.netWorth).toBe('18450000');
 await page.evaluate(()=>{location.hash='/settings/data-backups';});await expect(page.getByText('3 accounts · 9 events · 0 observations',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Run synthetic core check',exact:true}).click();await expect(page.getByText('Synthetic check passed',{exact:true})).toBeVisible({timeout:60000});
 await page.screenshot({path:info.outputPath('core-proof-dark.png')});
 await page.getByRole('button',{name:'Lock Now',exact:true}).first().click();await expect(page.getByRole('heading',{name:'Welcome back',exact:true})).toBeVisible();expect(await page.evaluate(async session=>window.myrith!.finance!.getBalances({session,input:{asOf:'2026-11-15'}}),session)).toMatchObject({ok:false,error:{code:'VAULT_LOCKED'}});
 expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain('Synthetic salary');expect(outbound).toEqual([]);expect(logs.join(' ')).not.toContain('Synthetic salary');expect(logs.join(' ')).not.toContain(passphrase);await app.close();
 const restarted=await _electron.launch({args:[appRoot],env:environment,timeout:20000});try{const p=await restarted.firstWindow();await p.getByLabel('Passphrase',{exact:true}).fill(passphrase);await p.getByRole('button',{name:'Unlock vault',exact:true}).click();await expect(p.getByRole('button',{name:'Lock Now',exact:true}).first()).toBeVisible();const balances=await p.evaluate(async()=>{const s=await window.myrith!.vault!.getStatus();if(!s.ok||!s.data.profile)throw new Error('No current session');const r=await window.myrith!.finance!.getBalances({session:{profileId:s.data.profile.id,epoch:s.data.epoch},input:{asOf:'2026-11-15'}});if(!r.ok)throw new Error(r.error.code);return r.data;});expect(verifyFinancialScenario(balances as ScenarioBalances).netWorth).toBe('18450000');}finally{await restarted.close();}
});
