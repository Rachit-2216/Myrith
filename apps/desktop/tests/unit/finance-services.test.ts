import {it,expect,afterEach} from 'vitest';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes,randomUUID} from 'node:crypto';
import {VaultDatabase} from '../../src/main/vault/database';
import {FinanceService} from '../../src/main/finance/services';
import {runFinancialScenario,scenarioSource,scenarioEvent} from '../../src/main/finance/scenario';
import {Money,type Flow,type PositionAggregation} from '@myrith/finance-core';
const paths:string[]=[];
afterEach(async()=>{for(const path of paths.splice(0))await rm(path,{recursive:true,force:true});});
async function fixture(){const dir=await mkdtemp(join(tmpdir(),'myrith-finance-contracts-'));paths.push(dir);const key=randomBytes(32),profileId=randomUUID(),path=join(dir,'vault.sqlite');const db=new VaultDatabase(path,key,true,'Synthetic contracts',profileId,'SYNTHETIC');await runFinancialScenario((op,input)=>db.finance(op,input),profileId);return {db,key,profileId,path};}
function post(db:VaultDatabase,profileId:string,id:string,flow:Flow){const event=scenarioEvent(profileId,id,flow,'source');db.finance('createEvent',{event,identity:null});db.finance('transitionEvent',{eventId:id,status:'PROPOSED'});db.finance('transitionEvent',{eventId:id,status:'ACCEPTED'});return db.finance('postEvent',{eventId:id});}
const policy={asOf:'2026-11-15T23:59:59.999Z',staleAfterMs:86400000,sourcePriority:['SYNTHETIC_DEMO'],verification:['USER_CONFIRMED'],balanceType:'CURRENT_REPORTED'} as const;
it('selects valuation revisions as of time and recovers earlier ownership after an edit',async()=>{
 const {db,key,profileId}=await fixture();try{
  const p={asOf:policy.asOf,staleAfterMs:policy.staleAfterMs,sourcePriority:policy.sourcePriority,verification:policy.verification,representationPriority:['VALUATION'],coverageChoice:'DETAIL'};
  const valuation={profileId,id:'v1',positionId:'position:bank-a',amount:Money.parse('INR','100').toDTO(),quantity:null,unitPrice:null,sourceId:'source',reportedAsOf:'2026-11-15',recordedAt:'2026-11-15T00:00:00.000Z',acceptance:'ACCEPTED',coverage:'FULL',supersedesId:null};db.finance('recordValuation',valuation);
  db.finance('recordValuation',{...valuation,id:'v2',amount:Money.parse('INR','200').toDTO(),supersedesId:'v1',recordedAt:'2026-11-15T01:00:00.000Z'});
  const query=(asOf:string)=>db.finance('getOwnedTotals',{policy:{...p,asOf},balanceType:'ACCOUNT_DEFAULT',targetCurrency:null}) as PositionAggregation;
  expect(query('2026-11-15T00:30:00.000Z').entries[0]).toMatchObject({accountId:'bank-a',amount:{minor:'10000'}});expect(query(policy.asOf).entries[0]).toMatchObject({accountId:'bank-a',state:'KNOWN',amount:{minor:'20000'},valueIds:['valuation:v2']});
  db.finance('setOwnership',{accountId:'bank-a',ownership:[{accountId:'bank-a',ownerId:'owner',share:'0.5',role:'BENEFICIAL',visibility:'MANAGE',recordedAt:'2026-11-16T00:00:00.000Z'}]});
  expect(query(policy.asOf).entries[0]).toMatchObject({accountId:'bank-a',ownership:{owners:[{ownerId:'owner',amount:{minor:'20000'}}]}});
 }finally{db.close();key.fill(0);}
});
it('exposes authoritative balance, freshness, ownership totals and reconciliation without changing journals',async()=>{
 const {db,key,profileId,path}=await fixture();try{
  db.finance('changeAccountLabel',{accountId:'bank-a',label:'Renamed synthetic bank',at:'2026-11-15T01:00:00.000Z'});
  db.finance('linkSourceIdentity',{profileId,provider:'SYNTHETIC',accountScope:'bank',externalId:'account-1',version:'1',entityKind:'ACCOUNT',targetId:'bank-a'});
  expect(()=>db.finance('linkSourceIdentity',{profileId,provider:'SYNTHETIC',accountScope:'bank',externalId:'account-1',version:'1',entityKind:'ACCOUNT',targetId:'bank-b'})).toThrow();
  const amount=Money.parse('INR','80000').toDTO();db.finance('recordBalance',{profileId,id:'bank-observed',accountId:'bank-a',balanceType:'CURRENT_REPORTED',currency:'INR',reportedMoney:amount,sourceId:'source',reportedAsOf:'2026-11-15',recordedAt:'2026-11-15T01:00:00.000Z',acceptance:'ACCEPTED',coverage:'FULL',supersedesId:null});
  expect(db.finance('getAcceptedBalance',{accountId:'bank-a',policy})).toMatchObject({state:'KNOWN',reportedMoney:amount});expect(db.finance('getSourceFreshness',{accountId:'bank-a',policy})).toMatchObject({state:'KNOWN',sources:[{sourceId:'source',ageMs:86399999}]});
  expect(db.finance('getOwnedTotals',{policy:{asOf:policy.asOf,staleAfterMs:policy.staleAfterMs,sourcePriority:policy.sourcePriority,verification:policy.verification,representationPriority:['ACCOUNT_SNAPSHOT','VALUATION'],coverageChoice:'REJECT_OVERLAP'},balanceType:'CURRENT_REPORTED',targetCurrency:null})).toMatchObject({coverage:'PARTIAL',byCurrency:[{knownAssets:amount,netWorth:null}]});
  post(db,profileId,'explicit-review-adjustment',{type:'ADJUSTMENT',reason:'Explicit synthetic setup for discrepancy test',legs:[{account:'equity',side:'DEBIT',amount:Money.parse('INR','52000').toDTO()},{account:'bank-a-ledger',side:'CREDIT',amount:Money.parse('INR','52000').toDTO()}]});
  const before=db.finance('getBalances',{asOf:'2026-11-15'});expect(db.finance('reconcileBalance',{id:'difference',accountId:'bank-a',snapshotId:'bank-observed',asOf:'2026-11-15'})).toEqual({state:'DISCREPANCY',difference:Money.parse('INR','2500').toDTO()});expect(db.finance('getBalances',{asOf:'2026-11-15'})).toEqual(before);
  expect(db.finance('getReconciliation',{status:'NEEDS_REVIEW',limit:10})).toMatchObject([{id:'difference',differenceMinor:'250000'}]);db.finance('resolveIssue',{id:'difference',status:'DISMISSED',reason:'Synthetic source reviewed; no invented balancing transaction'});
  db.finance('recordIssue',{id:'manual-review',kind:'SOURCE_CONFLICT',accountId:'bank-a',eventIds:['grocery'],sourceId:'source',difference:null,severity:'WARNING',reason:'Explicit synthetic source review',createdAt:'2026-11-15T00:00:00.000Z'});
  expect(()=>db.finance('recordIssue',{id:'future-review',kind:'FX_MISSING',accountId:null,eventIds:[],sourceId:null,difference:null,severity:'WARNING',reason:'Synthetic future creation rejected',createdAt:'2030-01-01T00:00:00.000Z'})).toThrow();
  const rollbackClock=new FinanceService(Reflect.get(db,'db') as ConstructorParameters<typeof FinanceService>[0],profileId,'SYNTHETIC',{now:()=> '2020-01-01T00:00:00.000Z'});
  expect(()=>rollbackClock.execute('resolveIssue',{id:'manual-review',status:'DISMISSED',reason:'Clock regression rejected'})).toThrow();
  expect(db.finance('getBalanceHistory',{accountId:'bank-a',balanceType:'CURRENT_REPORTED',from:'2026-11-01',to:'2026-11-30',limit:10,afterId:null})).toMatchObject([{id:'bank-observed'}]);
  expect(()=>db.finance('reconcileBalance',{id:'wrong-date',accountId:'bank-a',snapshotId:'bank-observed',asOf:'2026-11-14'})).toThrow();
  db.close();const reopened=new VaultDatabase(path,key,false,'',profileId,'SYNTHETIC');try{expect(reopened.finance('getAccount',{accountId:'bank-a'})).toMatchObject({account:{label:'Renamed synthetic bank'}});}finally{reopened.close();}
 }finally{db.close();key.fill(0);}
});
it('preserves historical source selection and allocation states and rejects mismatched payments',async()=>{
 const {db,key,profileId,path}=await fixture();try{
  db.finance('recordAllocation',{profileId,id:'planned',accountId:'bank-a',ownerId:null,purpose:'Synthetic reserve',amount:Money.parse('INR','100').toDTO(),effectiveDate:'2026-11-15',status:'PLANNED',goalRef:null,paymentEventId:null,createdAt:'2026-11-15T00:00:00.000Z',updatedAt:'2026-11-15T00:00:00.000Z'});
  expect(()=>db.finance('transitionAllocation',{allocationId:'planned',status:'EARMARKED',paymentEventId:'grocery',at:'2026-11-15T01:00:00.000Z'})).toThrow();
  expect(()=>db.finance('transitionAllocation',{allocationId:'travel',status:'PAID',paymentEventId:'salary',at:'2026-11-15T01:00:00.000Z'})).toThrow();
  db.finance('transitionAllocation',{allocationId:'travel',status:'RELEASED',paymentEventId:null,at:'2026-11-16T00:00:00.000Z'});
  expect(db.finance('getBalances',{asOf:'2026-11-15'})).toMatchObject({allocations:[{accountId:'bank-a'},{accountId:'bank-b',earmarked:{minor:'2000000'}}]});expect(db.finance('getBalances',{asOf:'2026-11-16'})).toMatchObject({allocations:[{accountId:'bank-a'},{accountId:'bank-b',earmarked:{minor:'0'}}]});
  db.finance('recordBalance',{profileId,id:'old-snapshot',accountId:'bank-a',balanceType:'CURRENT_REPORTED',currency:'INR',reportedMoney:Money.parse('INR','100').toDTO(),sourceId:'source',reportedAsOf:'2026-11-15',recordedAt:'2026-11-15T00:00:00.000Z',acceptance:'ACCEPTED',coverage:'FULL',supersedesId:null});
  db.finance('recordSource',{...scenarioSource(profileId,'new-source'),externalId:'source',sourceVersion:'2',supersedesId:'source',retrievedAt:'2026-11-16T00:00:00.000Z',recordedAt:'2026-11-16T00:00:00.000Z'});
  expect(db.finance('getAcceptedBalance',{accountId:'bank-a',policy})).toMatchObject({state:'KNOWN',reportedMoney:{minor:'10000'}});
  db.close();const reopened=new VaultDatabase(path,key,false,'',profileId,'SYNTHETIC');reopened.close();
 }finally{db.close();key.fill(0);}
});
it('can reject an unposted dispute, compensates payment metadata and corrects atomically',async()=>{
 const {db,key,profileId,path}=await fixture();try{
  const event=scenarioEvent(profileId,'draft-dispute',{type:'REFUND',account:'card-ledger',category:'expense',amount:Money.parse('INR','3000').toDTO(),originalEventId:'dining'},'source');db.finance('createEvent',{event,identity:null});db.finance('transitionEvent',{eventId:event.id,status:'PROPOSED'});db.finance('transitionEvent',{eventId:event.id,status:'DISPUTED'});
  const wrongKind=scenarioEvent(profileId,'wrong-payment-kind',{type:'LOAN_PAYMENT',from:'bank-a-ledger',to:'card-ledger',category:'expense',amount:Money.parse('INR','100').toDTO(),principal:Money.parse('INR','100').toDTO(),interest:Money.parse('INR','0').toDTO(),fees:Money.parse('INR','0').toDTO()},'source');db.finance('createEvent',{event:wrongKind,identity:null});db.finance('transitionEvent',{eventId:wrongKind.id,status:'PROPOSED'});expect(()=>db.finance('transitionEvent',{eventId:wrongKind.id,status:'ACCEPTED'})).toThrow();
  post(db,profileId,'valid-refund',{type:'REFUND',account:'card-ledger',category:'expense',amount:Money.parse('INR','100').toDTO(),originalEventId:'dining'});db.finance('transitionEvent',{eventId:event.id,status:'REJECTED'});
  db.finance('reverseEvent',{eventId:'card-payment',id:'payment-reversal',sourceId:'source',effectiveDate:'2026-11-15',description:'Synthetic reversal'});
  expect(()=>db.finance('recordLiabilityPayment',{id:'false-confirmation',eventId:'card-payment',liabilityId:'card-liability',sourceId:'source',settlementStatus:'CONFIRMED',createdAt:'2026-11-15T00:00:00.000Z'})).toThrow();
  const replacement={...scenarioEvent(profileId,'corrected-grocery',{type:'PURCHASE',account:'bank-a-ledger',category:'expense',amount:Money.parse('INR','2400').toDTO()},'source'),correctsEventId:'grocery'};
  expect(()=>db.finance('createEvent',{event:replacement,identity:null})).toThrow();
  db.finance('correctEvent',{reversal:{eventId:'grocery',id:'grocery-compensation',sourceId:'source',effectiveDate:'2026-11-15',description:'Synthetic correction'},replacement:{event:replacement,identity:null}});expect(db.finance('getEvent',{eventId:'corrected-grocery'})).toMatchObject({event:{status:'POSTED',correctsEventId:'grocery'}});
  db.close();const reopened=new VaultDatabase(path,key,false,'',profileId,'SYNTHETIC');reopened.close();
 }finally{db.close();key.fill(0);}
});
it('persists the mandatory exact scenario in relational encrypted storage and reopens unchanged',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'myrith-finance-services-'));paths.push(dir);const key=randomBytes(32),profileId=randomUUID(),path=join(dir,'vault.sqlite');
 let db=new VaultDatabase(path,key,true,'Synthetic core',profileId,'SYNTHETIC');
 try{
  const result=await runFinancialScenario((op,input)=>db.finance(op,input),profileId);
  expect(result).toMatchObject({bankA:'12950000',bankB:'6000000',cardLiability:'500000',netWorth:'18450000',netExpense:'550000',income:'5000000',earmarked:'2000000',unallocated:'4000000'});
  expect((await readFile(path)).includes(Buffer.from('Synthetic salary'))).toBe(false);
  db.close();db=new VaultDatabase(path,key,false,'',profileId,'SYNTHETIC');
  expect(db.finance('getBalances',{asOf:'2026-11-15'})).toEqual(result.balances);
  const detail=db.finance('getEvent',{eventId:'dining'}) as {event:{status:string};journal:{postings:unknown[]}};expect(detail.journal.postings).toHaveLength(2);
 }finally{db.close();key.fill(0);}
});
it('rolls back partial posting, rejects duplicate sources and preserves compensating correction history',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'myrith-finance-atomic-'));paths.push(dir);const key=randomBytes(32),profileId=randomUUID();const db=new VaultDatabase(join(dir,'vault.sqlite'),key,true,'Synthetic core',profileId,'SYNTHETIC');
 try{
  await runFinancialScenario((op,input)=>db.finance(op,input),profileId);
  const raw=Reflect.get(db,'db') as ConstructorParameters<typeof FinanceService>[0];
  const service=new FinanceService(raw,profileId,'SYNTHETIC',{failpoint:point=>{if(point==='journal')throw new Error('Injected failure');}});
  const before=db.finance('getBalances',{asOf:'2026-11-15'});
  expect(()=>service.execute('reverseEvent',{eventId:'grocery',id:'grocery-reverse',sourceId:'source',effectiveDate:'2026-11-15',description:'Correction'})).toThrow();
  expect(db.finance('getBalances',{asOf:'2026-11-15'})).toEqual(before);expect(()=>db.finance('getEvent',{eventId:'grocery-reverse'})).toThrow();
  db.finance('reverseEvent',{eventId:'grocery',id:'grocery-reverse',sourceId:'source',effectiveDate:'2026-11-15',description:'Correction'});
  expect(()=>db.finance('reverseEvent',{eventId:'grocery',id:'duplicate-reverse',sourceId:'source',effectiveDate:'2026-11-15',description:'Again'})).toThrow();
  expect(db.finance('getEvent',{eventId:'grocery'})).toMatchObject({event:{status:'REVERSED'}});
 }finally{db.close();key.fill(0);}
});
