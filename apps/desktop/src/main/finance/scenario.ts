import {Money,type FinanceOperation,type FinanceInputs,type FinancialAccount,type LedgerAccount,type Flow,type FinancialEvent,type SourceEvidence} from '@myrith/finance-core';
/** Explicitly user-invoked synthetic qualification data; never seeded into a
 * Personal vault. Used by integration tests and the isolated local inspector. */
const at='2026-11-15T00:00:00.000Z',date='2026-11-15';
export type ScenarioExecutor=(operation:FinanceOperation,input:FinanceInputs[FinanceOperation])=>unknown|Promise<unknown>;
export type ScenarioBalances={basis:'DERIVED_LEDGER';asOf:string;classification:string;balances:{ledgerAccountId:string;financialAccountId:string|null;class:string;isPosition:boolean;amount:{currency:string;minor:string}}[];totals:{currency:string;assets:string;liabilities:string;netWorth:string;income:string;netExpense:string}[];allocations:{accountId:string;earmarked:{minor:string};unallocated:{minor:string}|null}[]};
export type ScenarioResult={bankA:string;bankB:string;cardLiability:string;netWorth:string;netExpense:string;income:string;transfer:string;earmarked:string;unallocated:string;balances:ScenarioBalances};
export function scenarioSource(profileId:string,id='source',description='Synthetic financial core evidence'):SourceEvidence{return {profileId,id,sourceType:'SYNTHETIC_DEMO',providerRef:'SYNTHETIC',accountScope:'scenario',externalId:id,sourceVersion:'1',observedDate:date,observedAt:null,retrievedAt:at,recordedAt:at,periodStart:null,periodEnd:null,verification:'USER_CONFIRMED',status:'ACCEPTED',coverage:'FULL',fingerprint:null,description,supersedesId:null,classification:'SYNTHETIC'};}
export function scenarioEvent(profileId:string,id:string,flow:Flow,sourceId=`source:${id}`):FinancialEvent{return {profileId,id,type:flow.type,status:'DRAFT',effectiveDate:date,settlementDate:date,recordedAt:at,description:`Synthetic ${id}`,payload:flow,warnings:[],sourceIds:[sourceId],reversesEventId:null,correctsEventId:null,classification:'SYNTHETIC'};}
export async function runFinancialScenario(execute:ScenarioExecutor,profileId:string):Promise<ScenarioResult>{
 const amount=(value:string)=>Money.parse('INR',value).toDTO();
 await execute('recordSource',scenarioSource(profileId));
 await execute('registerOwner',{profileId,id:'owner',label:'Synthetic owner',kind:'PERSON',createdAt:at});
 const realAccounts:FinancialAccount[]=[['bank-a','SAVINGS'],['bank-b','SAVINGS'],['card','CREDIT_CARD']].map(([id,kind])=>({profileId,id:id!,kind:kind as FinancialAccount['kind'],financialClass:kind==='CREDIT_CARD'?'LIABILITY':'ASSET',institutionRef:kind==='CREDIT_CARD'?'HDFC Bank':'Synthetic bank',label:`Synthetic ${id}`,maskedIdentifier:'•••• 1234',currency:'INR',status:'ACTIVE',sourceId:'source',createdAt:at,updatedAt:at}));
 for(const a of realAccounts){
  await execute('registerAccount',a);await execute('setOwnership',{accountId:a.id,ownership:[{accountId:a.id,ownerId:'owner',share:'1',role:'BENEFICIAL',visibility:'MANAGE',recordedAt:at}]});
  await execute('registerPosition',{profileId,id:`position:${a.id}`,accountId:a.id,underlyingKey:`synthetic:${a.id}`,kind:a.financialClass==='ASSET'?'CASH':'LIABILITY',currency:'INR',label:a.label,sourceId:'source',status:'ACTIVE',createdAt:at});
 }
 const ledgers:LedgerAccount[]=[...realAccounts.map(a=>({profileId,id:`${a.id}-ledger`,financialAccountId:a.id,class:a.financialClass,subtype:a.kind,currency:a.currency,label:a.label,normalSide:a.financialClass==='ASSET'?'DEBIT' as const:'CREDIT' as const,isPosition:true,status:'ACTIVE' as const,createdAt:at})),...(['EQUITY','INCOME','EXPENSE'] as const).map(cls=>({profileId,id:cls.toLowerCase(),financialAccountId:null,class:cls,subtype:'GENERAL',currency:'INR' as const,label:`Synthetic ${cls}`,normalSide:cls==='EXPENSE'?'DEBIT' as const:'CREDIT' as const,isPosition:false,status:'ACTIVE' as const,createdAt:at}))];
 for(const l of ledgers)await execute('registerLedger',l);
 await execute('registerLiability',{id:'card-liability',accountId:'card',kind:'CREDIT_CARD',sourceId:'source',createdAt:at});
 const events:readonly [string,Flow][]=[
  ['opening-a',{type:'OPENING',account:'bank-a-ledger',equity:'equity',amount:amount('100000')}],
  ['opening-b',{type:'OPENING',account:'bank-b-ledger',equity:'equity',amount:amount('50000')}],
  ['opening-card',{type:'OPENING',account:'card-ledger',equity:'equity',amount:amount('10000')}],
  ['salary',{type:'INCOME',account:'bank-a-ledger',category:'income',amount:amount('50000')}],
  ['grocery',{type:'PURCHASE',account:'bank-a-ledger',category:'expense',amount:amount('2500')}],
  ['dining',{type:'PURCHASE',account:'card-ledger',category:'expense',amount:amount('4000')}],
  ['transfer',{type:'TRANSFER',from:'bank-a-ledger',to:'bank-b-ledger',amount:amount('10000')}],
  ['card-payment',{type:'CARD_PAYMENT',from:'bank-a-ledger',to:'card-ledger',amount:amount('8000')}],
  ['refund',{type:'REFUND',account:'card-ledger',category:'expense',amount:amount('1000'),originalEventId:'dining'}],
 ];
 for(const [id,flow] of events){
  await execute('recordSource',scenarioSource(profileId,`source:${id}`,`Synthetic ${id}`));
  await execute('createEvent',{event:scenarioEvent(profileId,id,flow),identity:{profileId,provider:'SYNTHETIC',accountScope:'scenario',externalId:id,version:'1',entityKind:'EVENT',targetId:id}});
  await execute('transitionEvent',{eventId:id,status:'PROPOSED'});await execute('transitionEvent',{eventId:id,status:'ACCEPTED'});await execute('postEvent',{eventId:id});
  if(id==='opening-card'){const initial=await execute('getBalances',{asOf:date}) as ScenarioBalances;if(initial.totals[0]?.netWorth!=='14000000')throw new Error('Synthetic opening verification failed');}
 }
 await execute('recordLiabilityPayment',{id:'payment-record',eventId:'card-payment',liabilityId:'card-liability',sourceId:'source:card-payment',settlementStatus:'CONFIRMED',createdAt:at});
 await execute('recordAllocation',{profileId,id:'travel',accountId:'bank-b',ownerId:'owner',purpose:'Synthetic travel reserve',amount:amount('20000'),effectiveDate:date,status:'EARMARKED',goalRef:'synthetic-travel',paymentEventId:null,createdAt:at,updatedAt:at});
 const balances=await execute('getBalances',{asOf:date}) as ScenarioBalances;return verifyFinancialScenario(balances);
}
export function verifyFinancialScenario(balances:ScenarioBalances):ScenarioResult{
 const balance=(id:string)=>balances.balances.find(b=>b.ledgerAccountId===id)?.amount.minor;
 const totals=balances.totals.find(t=>t.currency==='INR'),allocation=balances.allocations.find(a=>a.accountId==='bank-b');
 const result={bankA:balance('bank-a-ledger'),bankB:balance('bank-b-ledger'),cardLiability:balance('card-ledger'),netWorth:totals?.netWorth,netExpense:totals?.netExpense,income:totals?.income,transfer:'1000000',earmarked:allocation?.earmarked.minor,unallocated:allocation?.unallocated?.minor};
 // Independent whole-rupee integer oracle. No production Money or flow helper.
 const expected={bankA:String((100000n+50000n-2500n-10000n-8000n)*100n),bankB:String((50000n+10000n)*100n),cardLiability:String((10000n+4000n-8000n-1000n)*100n),netWorth:String(184500n*100n),netExpense:String((2500n+4000n-1000n)*100n),income:String(50000n*100n),transfer:String(10000n*100n),earmarked:String(20000n*100n),unallocated:String((60000n-20000n)*100n)};
 if(Object.entries(expected).some(([key,value])=>result[key as keyof typeof result]!==value))throw new Error('Synthetic financial verification failed');
 return {...expected,balances};
}
