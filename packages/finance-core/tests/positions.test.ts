import {expect,test} from 'vitest';
import * as f from '../src/index';
const at='2026-11-15T00:00:00.000Z';
const account=(id='a',kind:f.FinancialAccountKind='SAVINGS')=>f.createFinancialAccount({profileId:'p',id,kind,institutionRef:null,label:id,maskedIdentifier:null,currency:'INR',status:'ACTIVE',sourceId:'s',createdAt:at,updatedAt:at});
const source:f.SourceEvidence={profileId:'p',id:'s',sourceType:'MANUAL',providerRef:null,accountScope:null,externalId:null,sourceVersion:'1',observedDate:null,observedAt:at,retrievedAt:at,recordedAt:at,periodStart:null,periodEnd:null,verification:'USER_CONFIRMED',status:'ACCEPTED',coverage:'FULL',fingerprint:null,description:'Explicit opening',supersedesId:null,classification:'PRIVATE_FINANCIAL'};
const position=(id='pos',accountId='a',underlyingKey='account:a',kind:f.FinancialPosition['kind']='CASH'):f.FinancialPosition=>({profileId:'p',id,accountId,underlyingKey,kind,currency:'INR',label:id,sourceId:'s',status:'ACTIVE',createdAt:at});
const value=(id='v',positionId='pos',minor:string|null='100',representation:f.PositionValue['representation']='ACCOUNT_SNAPSHOT'):f.PositionValue=>({profileId:'p',id,positionId,amount:minor===null?null:{currency:'INR',minor},sourceId:'s',reportedAsOf:at,recordedAt:at,acceptance:'ACCEPTED',coverage:'FULL',representation});
const base=()=>({profileId:'p',classification:'PRIVATE_FINANCIAL',accounts:[account()],positions:[position()],values:[value()],sources:[source],policy:{asOf:at,staleAfterMs:86_400_000,sourcePriority:['MANUAL'],verification:['USER_CONFIRMED'],representationPriority:['ACCOUNT_SNAPSHOT','VALUATION','LEDGER','PORTFOLIO_TOTAL'],coverageChoice:'REJECT_OVERLAP'}} as const);

test('positions count one underlying account once across reported and derived representations',()=>{
 const input=base();const result=f.aggregatePositions({...input,positions:[position(),position('ledger')],values:[value(),value('ledger-value','ledger','100','LEDGER')]});
 expect(result.byCurrency[0]?.knownNetWorth.minor).toBe('100');expect(result.entries).toHaveLength(1);expect(result.coverage).toBe('FULL');
});
test('household, exact attributed ownership and negative liability are distinct totals',()=>{
 const input=base();const result=f.aggregatePositions({...input,accounts:[account(),account('card','CREDIT_CARD')],positions:[position(),position('card','card','account:card','LIABILITY')],values:[value(),value('card-v','card','-5')],owners:[{profileId:'p',id:'owner',label:'Owner',kind:'PERSON',createdAt:at}],ownership:[{accountId:'a',ownerId:'owner',share:'0.5',role:'BENEFICIAL',visibility:'MANAGE',recordedAt:at}]});
 expect(result.byCurrency[0]?.knownNetWorth.minor).toBe('105');expect(result.entries.find(x=>x.accountId==='a')?.ownership?.owners[0]?.amount?.minor).toBe('50');
});
test('broker portfolio totals and detailed cash or instruments require explicit coverage choice',()=>{
 const input={...base(),accounts:[account('a','INVESTMENT')],positions:[position('total'),position('cash','a','cash:a'),position('instrument','a','instrument:one','INSTRUMENT')],values:[value('total','total','1000','PORTFOLIO_TOTAL'),value('cash','cash','200'),value('holding','instrument','800','VALUATION')]};
 const conflict=f.aggregatePositions(input);expect(conflict.coverage).toBe('PARTIAL');expect(conflict.flags).toContain('OVERLAPPING_COVERAGE');expect(conflict.byCurrency[0]?.netWorth).toBeNull();
 expect(f.aggregatePositions({...input,policy:{...input.policy,coverageChoice:'TOTAL'}}).byCurrency[0]?.knownNetWorth.minor).toBe('1000');
 expect(f.aggregatePositions({...input,policy:{...input.policy,coverageChoice:'DETAIL'}}).byCurrency[0]?.knownNetWorth.minor).toBe('1000');
});
test('missing, stale and conflicting observations return partial coverage with explicit known subtotal',()=>{
 const input=base();expect(f.aggregatePositions({...input,values:[value('missing','pos',null)]}).byCurrency[0]?.netWorth).toBeNull();
 expect(f.aggregatePositions({...input,policy:{...input.policy,asOf:'2026-11-17T00:00:00.000Z'}}).flags).toContain('STALE');
 expect(f.aggregatePositions({...input,values:[value(),value('other','pos','101')]}).flags).toContain('CONFLICT');
 expect(()=>f.aggregatePositions({...input,positions:[position(),position()]})).toThrow();
 expect(()=>f.aggregatePositions({...input,positions:[{...position(),profileId:'other'}]})).toThrow();
});
test('aggregation never substitutes a missing FX rate with one or zero',()=>{
 const result=f.aggregatePositions({...base(),targetCurrency:'USD',fxRates:[]});expect(result.flags).toContain('MISSING_FX');expect(result.byCurrency[0]?.netWorth).toBeNull();
});
test('FX eligibility precedes newest ranking and conflicts; future ownership is unknown as of report time',()=>{
 const input=base();const verified={...source,id:'fx-source',verification:'SOURCE_VERIFIED' as const};const rejected={...verified,id:'rejected',status:'REJECTED' as const};
 const rate:f.FxSnapshot={profileId:'p',id:'fx',base:'INR',quote:'USD',rate:'0.012',sourceId:verified.id,effectiveAt:at,retrievedAt:at,verification:'SOURCE_VERIFIED'};
 const result=f.aggregatePositions({...input,targetCurrency:'USD',sources:[source,verified,rejected],fxRates:[rate,{...rate,id:'bad',rate:'0.015',sourceId:rejected.id}]});
 expect(result.entries[0]?.state).toBe('KNOWN');expect(result.byCurrency[0]?.knownNetWorth.minor).toBe('1');
 const history=f.aggregatePositions({...input,owners:[{profileId:'p',id:'owner',label:'Owner',kind:'PERSON',createdAt:at}],ownership:[{accountId:'a',ownerId:'owner',share:'1',role:'BENEFICIAL',visibility:'MANAGE',recordedAt:'2026-11-16T00:00:00.000Z'}]});
 expect(history.entries[0]?.ownership?.coverage).toBe('UNKNOWN');
});
test('position observations flagged as conflict remain unresolved and do not vanish',()=>{
 expect(f.aggregatePositions({...base(),values:[{...value(),acceptance:'CONFLICT'}]}).flags).toContain('CONFLICT');
 expect(f.aggregatePositions({...base(),sources:[{...source,status:'CONFLICT'}]}).flags).toContain('CONFLICT');
 const older={...value('old'),reportedAsOf:'2026-11-14'};
 const conflict=f.aggregatePositions({...base(),values:[older,{...value('conflict'),acceptance:'CONFLICT'}]});
 expect(conflict.entries[0]?.amount).toBeNull();expect(conflict.byCurrency[0]?.netWorth).toBeNull();
});
test('position coverage chooses only observations available at as of and flags an unobserved real account',()=>{
 const input=base();const future={...value('future','pos','1000','PORTFOLIO_TOTAL'),reportedAsOf:'2026-11-16',recordedAt:'2026-11-16T00:00:00.000Z'};
 expect(f.aggregatePositions({...input,values:[value(),future]}).coverage).toBe('FULL');
 const missing=f.aggregatePositions({...input,accounts:[account(),account('missing')]});expect(missing.coverage).toBe('PARTIAL');expect(missing.byCurrency[0]?.netWorth).toBeNull();
 expect(missing.entries.find(entry=>entry.accountId==='missing')).toMatchObject({state:'MISSING',amount:null,coverage:'UNKNOWN'});expect(missing.flags).toContain('MISSING');
});

test('ineligible portfolio totals cannot hide accepted detail under any coverage choice',()=>{
 const input=base();
 const total=value('total','total','1000','PORTFOLIO_TOTAL');
 const cases:readonly Readonly<{total:f.PositionValue;source:f.SourceEvidence;policy?:f.PositionPolicy}>[]=[
  {total:{...total,acceptance:'REJECTED'},source},
  {total:{...total,acceptance:'OBSERVED'},source},
  {total:{...total,acceptance:'SUPERSEDED'},source},
  {total:{...total,recordedAt:'2026-11-16T00:00:00.000Z'},source},
  {total:{...total,sourceId:'untrusted'},source:{...source,id:'untrusted',verification:'UNVERIFIED'}},
  {total:{...total,sourceId:'rejected'},source:{...source,id:'rejected',status:'REJECTED'}},
  {total:{...total,sourceId:'excluded'},source:{...source,id:'excluded',sourceType:'SYSTEM_DERIVED'}},
  {total,source,policy:{...input.policy,representationPriority:['ACCOUNT_SNAPSHOT']}},
 ];
 for(const candidate of cases){
  for(const coverageChoice of ['TOTAL','DETAIL','REJECT_OVERLAP'] as const){
   const result=f.aggregatePositions({...input,positions:[position(),position('total','a','portfolio:a')],values:[value(),candidate.total],sources:candidate.source.id===source.id?[source]:[source,candidate.source],policy:{...(candidate.policy??input.policy),coverageChoice}});
   expect(result.byCurrency[0]?.knownNetWorth.minor).toBe('100');expect(result.coverage).toBe('FULL');expect(result.flags).not.toContain('OVERLAPPING_COVERAGE');
  }
 }
});

test('all unobserved active accounts retain missing coverage including foreign currency liabilities',()=>{
 const missing=f.aggregatePositions({...base(),positions:[],values:[]});
 expect(missing.entries).toHaveLength(1);expect(missing.entries[0]?.state).toBe('MISSING');expect(missing.byCurrency[0]?.knownNetWorth.minor).toBe('0');expect(missing.byCurrency[0]?.netWorth).toBeNull();
 const result=f.aggregatePositions({...base(),accounts:[account(),{...account('card','CREDIT_CARD'),currency:'USD'}]});
 expect(result.byCurrency.find(group=>group.currency==='USD')?.netWorth).toBeNull();expect(result.entries.find(entry=>entry.accountId==='card')?.financialClass).toBe('LIABILITY');
});

test('archived, closed and future unobserved accounts do not invent current missing positions',()=>{
 const result=f.aggregatePositions({...base(),accounts:[account(),{...account('archived'),status:'ARCHIVED'},{...account('closed'),status:'CLOSED'},{...account('future'),createdAt:'2026-11-16T00:00:00.000Z',updatedAt:'2026-11-16T00:00:00.000Z'}]});
 expect(result.entries).toHaveLength(1);expect(result.coverage).toBe('FULL');
});

test('a stale source amount is never labelled as an unconverted target currency',()=>{
 const input=base();const result=f.aggregatePositions({...input,targetCurrency:'USD',policy:{...input.policy,asOf:'2026-11-17T00:00:00.000Z'}});
 expect(result.entries[0]).toMatchObject({state:'STALE',currency:'USD',amount:null});expect(result.byCurrency[0]?.netWorth).toBeNull();
});

test('position aggregation validates source supersession graph even for unused evidence',()=>{
 const replacement={...source,id:'replacement',supersedesId:source.id};
 const invalid:readonly (readonly f.SourceEvidence[])[]=[
  [{...source,supersedesId:'absent'}],
  [{...source,supersedesId:replacement.id},replacement],
  [source,{...replacement,accountScope:'different-account'}],
 ];
 for(const sources of invalid)expect(()=>f.aggregatePositions({...base(),sources})).toThrow(f.FinanceError);
 expect(f.aggregatePositions({...base(),sources:[source,{...replacement,sourceVersion:'2'}]}).coverage).toBe('FULL');
});
