import {it,expect} from 'vitest';
import {mkdtemp,rm,stat} from 'node:fs/promises';
import {tmpdir,cpus,totalmem} from 'node:os';
import {join} from 'node:path';
import {randomBytes,randomUUID} from 'node:crypto';
import {VaultDatabase} from '../../src/main/vault/database';
import {runFinancialScenario,scenarioEvent} from '../../src/main/finance/scenario';
import {Money} from '@myrith/finance-core';
it.skipIf(process.env.MYRITH_FINANCE_BENCHMARK!=='1')('measures 4000 events and 24000 postings in bounded encrypted storage',async()=>{
 const root=await mkdtemp(join(tmpdir(),'myrith-finance-benchmark-')),path=join(root,'vault.sqlite'),key=randomBytes(32),profileId=randomUUID();let db=new VaultDatabase(path,key,true,'Synthetic benchmark',profileId,'SYNTHETIC');
 try{
  await runFinancialScenario((op,input)=>db.finance(op,input),profileId);const memoryBefore=process.memoryUsage().rss,start=performance.now();
  for(let i=0;i<4000;i++){const amount=Money.fromMinor('INR',BigInt(i%997+1)).toDTO();const event=scenarioEvent(profileId,`benchmark-${String(i).padStart(5,'0')}`,{type:'ADJUSTMENT',reason:'Explicit synthetic multi-leg workload',legs:[{account:'bank-a-ledger',side:'DEBIT',amount},{account:'income',side:'CREDIT',amount},{account:'bank-b-ledger',side:'DEBIT',amount},{account:'income',side:'CREDIT',amount},{account:'expense',side:'DEBIT',amount},{account:'bank-a-ledger',side:'CREDIT',amount}]},'source');db.finance('createEvent',{event,identity:null});db.finance('transitionEvent',{eventId:event.id,status:'PROPOSED'});db.finance('transitionEvent',{eventId:event.id,status:'ACCEPTED'});db.finance('postEvent',{eventId:event.id});}
  const writesMs=performance.now()-start;console.log(JSON.stringify({benchmarkPhase:'durable-workflows-written',events:4009,writesMs}));const readStart=performance.now();const history=db.finance('getAccountHistory',{accountId:'bank-a',from:'2026-11-01',to:'2026-11-30',limit:100,afterId:'benchmark-02000'}) as unknown[];const historyMs=performance.now()-readStart;expect(history).toHaveLength(100);
  const balancesStart=performance.now();db.finance('getBalances',{asOf:'2026-11-15'});const balancesMs=performance.now()-balancesStart;
  db.close();const openStart=performance.now();db=new VaultDatabase(path,key,false,'',profileId,'SYNTHETIC');const verifiedReopenMs=performance.now()-openStart;
  const raw=Reflect.get(db,'db') as {prepare:(sql:string)=>{all:()=>unknown[];get:()=>{n:number}}};const queryPlan=raw.prepare("EXPLAIN QUERY PLAN SELECT * FROM journal_postings WHERE profile_id='synthetic' AND ledger_account_id='synthetic'").all();
  expect(JSON.stringify(queryPlan)).toContain('finance_posting_account');expect(raw.prepare('SELECT count(*) AS n FROM journal_postings').get().n).toBe(24018);const bytes=(await stat(path)).size;expect(bytes).toBeLessThanOrEqual(32*1024*1024);
  console.log(JSON.stringify({benchmark:'encrypted-financial-core',node:process.version,platform:process.platform,cpu:cpus()[0]?.model,ramGiB:Math.round(totalmem()/2**30),events:4009,postings:24018,bytes,writesMs,historyMs,balancesMs,verifiedReopenMs,rssDeltaBytes:process.memoryUsage().rss-memoryBefore}));
 }finally{db.close();key.fill(0);await rm(root,{recursive:true,force:true});}
},600000);
