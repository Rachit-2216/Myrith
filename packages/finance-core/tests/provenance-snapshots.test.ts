import {expect,test} from 'vitest';
import * as f from '../src/index';
const at='2026-11-15T00:00:00.000Z';
const account=()=>f.createFinancialAccount({profileId:'p',id:'a',kind:'SAVINGS',institutionRef:null,label:'Bank',maskedIdentifier:null,currency:'INR',status:'ACTIVE',sourceId:'manual',createdAt:at,updatedAt:at});
const source=(id='bank',sourceType:f.SourceType='VERIFIED_BANK_CONNECTION'):f.SourceEvidence=>({profileId:'p',id,sourceType,providerRef:'provider',accountScope:'account-a',externalId:'external',sourceVersion:'v1',observedDate:'2026-11-15',observedAt:null,retrievedAt:at,recordedAt:at,periodStart:null,periodEnd:null,verification:'SOURCE_VERIFIED',status:'ACCEPTED',coverage:'FULL',fingerprint:null,description:'Balance observation',supersedesId:null,classification:'PRIVATE_FINANCIAL'});
const snapshot=(id='snap',sourceId='bank',minor:string|null='100'):f.BalanceSnapshot=>({profileId:'p',id,accountId:'a',balanceType:'CURRENT_REPORTED',currency:'INR',reportedMoney:minor===null?null:{currency:'INR',minor},sourceId,reportedAsOf:at,recordedAt:at,acceptance:'ACCEPTED',coverage:'FULL',supersedesId:null});
const policy=()=>({asOf:at,staleAfterMs:86_400_000,balanceType:'CURRENT_REPORTED',sourcePriority:['VERIFIED_BANK_CONNECTION','MANUAL'],verification:['SOURCE_VERIFIED','USER_CONFIRMED']} as const);

test('source identity uses provider account external version entity scope and never labels or suffixes',()=>{
 const a={profileId:'p',provider:'bank',accountScope:'a',externalId:'1234',version:'1',entityKind:'account',targetId:'a'};
 const b={...a,accountScope:'b',targetId:'b'}; expect(f.sourceIdentityKey(a)).not.toBe(f.sourceIdentityKey(b));
 expect(f.sourceIdentityKey({...a,targetId:'different'})).toBe(f.sourceIdentityKey(a));
 expect(()=>f.sourceIdentityKey({...a,label:'1234'})).toThrow();
});
test('source evidence binds trusted profile/classification, strict fields, periods and fingerprint',()=>{
 const trusted={profileId:'p',classification:'PRIVATE_FINANCIAL'} as const;
 expect(f.validateSourceEvidence(source(),trusted).observedDate).toBe('2026-11-15');
 for(const record of [{...source(),profileId:'other'},{...source(),sourceType:'SYNTHETIC_DEMO'},{...source(),classification:'SYNTHETIC'},{...source(),rawStatement:'private'},{...source(),fingerprint:'bad'},{...source(),periodStart:'2026-12-01',periodEnd:'2026-11-01'},{...source(),supersedesId:'bank'}]) expect(()=>f.validateSourceEvidence(record,trusted)).toThrow(f.FinanceError);
});
test('reported unknown and exact zero remain distinct and overpaid liabilities remain negative',()=>{
 expect(f.validateBalanceSnapshot(snapshot('unknown','bank',null),account(),source()).reportedMoney).toBeNull();
 expect(f.selectBalanceSnapshot(account(),[snapshot('unknown','bank',null)],[source()],policy()).state).toBe('MISSING');
 expect(f.selectBalanceSnapshot(account(),[snapshot('zero','bank','0')],[source()],policy()).reportedMoney?.minor).toBe('0');
 expect(f.validateBalanceSnapshot({...snapshot(),reportedMoney:{currency:'INR',minor:'-5'},balanceType:'OUTSTANDING_LIABILITY'},account(),source()).reportedMoney?.minor).toBe('-5');
});
test('authority policy precedes recency and same authority same as of disagreement remains conflict',()=>{
 const newer={...snapshot('manual','manual','200'),reportedAsOf:'2026-11-15T01:00:00.000Z',recordedAt:'2026-11-15T01:00:00.000Z'};
 expect(f.selectBalanceSnapshot(account(),[snapshot(),newer],[source(),source('manual','MANUAL')],{...policy(),asOf:'2026-11-15T02:00:00.000Z'}).reportedMoney?.minor).toBe('100');
 const conflict=f.selectBalanceSnapshot(account(),[snapshot(),snapshot('other','second','101')],[source(),source('second')],policy());expect(conflict.state).toBe('CONFLICT');expect(conflict.reportedMoney).toBeNull();
 const superseded={...snapshot(),acceptance:'SUPERSEDED'} as const;
 expect(f.selectBalanceSnapshot(account(),[superseded,{...snapshot('next','second','101'),supersedesId:'snap'}],[source(),source('second')],policy()).state).toBe('KNOWN');
});
test('stale, wrong kind, unverified and future observations cannot become an authoritative zero',()=>{
 const stale=f.selectBalanceSnapshot(account(),[snapshot()],[source()],{...policy(),asOf:'2026-11-17T00:00:00.000Z'});expect(stale.state).toBe('STALE');expect(stale.reportedMoney?.minor).toBe('100');
 expect(f.selectBalanceSnapshot(account(),[{...snapshot(),balanceType:'AVAILABLE'}],[source()],policy()).state).toBe('MISSING');
 expect(f.selectBalanceSnapshot(account(),[snapshot()],[{...source(),verification:'UNVERIFIED'}],policy()).state).toBe('MISSING');
 expect(f.selectBalanceSnapshot(account(),[{...snapshot(),reportedAsOf:'2026-11-16'}],[source()],policy()).state).toBe('MISSING');
 expect(()=>f.selectBalanceSnapshot(account(),[snapshot(),snapshot()],[source()],policy())).toThrow();
});
test('valuation separates amount quantity and price DTOs and does not invent a value',()=>{
 const position:f.FinancialPosition={profileId:'p',id:'pos',accountId:'a',underlyingKey:'account:a',kind:'INSTRUMENT',currency:'INR',label:'Holding',sourceId:'bank',status:'ACTIVE',createdAt:at};
 const value={profileId:'p',id:'v',positionId:'pos',amount:null,quantity:'1.25',unitPrice:{currency:'INR',value:'5.5'},sourceId:'bank',reportedAsOf:'2026-11-15',recordedAt:at,acceptance:'ACCEPTED',coverage:'FULL',supersedesId:null};
 expect(f.validateValuationSnapshot(value,position,source()).amount).toBeNull();
 expect(()=>f.validateValuationSnapshot({...value,quantity:'-1'},position,source())).toThrow();
 expect(()=>f.validateValuationSnapshot({...value,unitPrice:{currency:'USD',value:'5.5'}},position,source())).toThrow();
});
test('FX requires explicit verified fresh source, correct direction, and never infers missing rates',()=>{
 const fx:f.FxSnapshot={profileId:'p',id:'fx',base:'USD',quote:'INR',rate:'80',sourceId:'bank',effectiveAt:at,retrievedAt:at,verification:'SOURCE_VERIFIED'};
 const p={profileId:'p',asOf:at,staleAfterMs:86_400_000,rounding:'HALF_EVEN'} as const;
 expect(f.convertWithFx({currency:'USD',minor:'125'},'INR',fx,source(),p)).toEqual({currency:'INR',minor:'10000'});
 expect(()=>f.convertWithFx({currency:'INR',minor:'125'},'USD',fx,source(),p)).toThrow();
 expect(()=>f.convertWithFx({currency:'USD',minor:'125'},'INR',null,null,p)).toThrow();
 expect(()=>f.convertWithFx({currency:'USD',minor:'125'},'INR',fx,source(),{...p,asOf:'2026-11-17T00:00:00.000Z'})).toThrow();
 expect(()=>f.convertWithFx({currency:'USD',minor:'125'},'INR',{...fx,rate:'0'},source(),p)).toThrow();
 expect(()=>f.convertWithFx({currency:'USD',minor:'125'},'INR',fx,{...source(),verification:'UNVERIFIED'},p)).toThrow();
});
test('explicit source or snapshot conflict cannot disappear behind an older accepted amount',()=>{
 const old={...snapshot('old'),reportedAsOf:'2026-11-14T00:00:00.000Z'};
 expect(f.selectBalanceSnapshot(account(),[old,{...snapshot('conflict'),acceptance:'CONFLICT'}],[source()],policy()).state).toBe('CONFLICT');
 expect(f.selectBalanceSnapshot(account(),[snapshot()],[{...source(),status:'CONFLICT'}],policy()).state).toBe('CONFLICT');
});
test('supersession links cannot be dangling, cyclic, cross-type, or move observation time backwards',()=>{
 const invalid:readonly (readonly f.BalanceSnapshot[])[]=[
  [{...snapshot(),supersedesId:'missing'}],
  [{...snapshot('a'),supersedesId:'b'},{...snapshot('b'),supersedesId:'a'}],
  [snapshot(),{...snapshot('new'),balanceType:'AVAILABLE',supersedesId:'snap'}],
  [snapshot(),{...snapshot('older'),reportedAsOf:'2026-11-14',supersedesId:'snap'}],
  [snapshot(),{...snapshot('older-record'),recordedAt:'2026-11-14T00:00:00.000Z',supersedesId:'snap'}],
 ];
 for(const snapshots of invalid) expect(()=>f.selectBalanceSnapshot(account(),snapshots,[source()],policy())).toThrow(f.FinanceError);
});

test('supersession preserves historical dates and only accepted eligible replacements resolve a conflict',()=>{
 const old={...snapshot('old'),reportedAsOf:'2026-11-14',recordedAt:'2026-11-14T00:00:00.000Z'};
 const replacement={...snapshot('new','bank','200'),supersedesId:'old'};
 expect(f.selectBalanceSnapshot(account(),[old,replacement],[source()],policy()).reportedMoney?.minor).toBe('200');
 expect(f.selectBalanceSnapshot(account(),[old,replacement],[{...source(),recordedAt:'2026-11-14T00:00:00.000Z',retrievedAt:'2026-11-14T00:00:00.000Z'}],{...policy(),asOf:'2026-11-14T12:00:00.000Z'}).reportedMoney?.minor).toBe('100');
 const conflict={...snapshot('conflict'),acceptance:'CONFLICT'} as const;
 const resolution={...snapshot('resolution','bank','200'),supersedesId:'conflict'};
 expect(f.selectBalanceSnapshot(account(),[conflict,resolution],[source()],policy()).state).toBe('KNOWN');
 expect(f.selectBalanceSnapshot(account(),[conflict,{...resolution,acceptance:'REJECTED'}],[source()],policy()).state).toBe('CONFLICT');
 expect(f.selectBalanceSnapshot(account(),[conflict,{...resolution,acceptance:'CONFLICT'}],[source()],policy()).state).toBe('CONFLICT');
});

test('source and observation conflicts respect authority, as-of dates and verification',()=>{
 const old={...snapshot('old'),reportedAsOf:'2026-11-14'};
 expect(f.selectBalanceSnapshot(account(),[old,{...snapshot('future'),acceptance:'CONFLICT',reportedAsOf:'2026-11-16'}],[source()],policy()).state).toBe('KNOWN');
 const manual={...snapshot('manual','manual'),acceptance:'CONFLICT'} as const;
 expect(f.selectBalanceSnapshot(account(),[snapshot(),manual],[source(),source('manual','MANUAL')],policy()).state).toBe('KNOWN');
 expect(f.selectBalanceSnapshot(account(),[old,{...snapshot('unverified','manual'),acceptance:'CONFLICT'}],[source(),{...source('manual','MANUAL'),verification:'UNVERIFIED'}],policy()).state).toBe('KNOWN');
});

test('accepted replacement suppresses its full validated supersession chain',()=>{
 const original={...snapshot('original'),reportedAsOf:'2026-11-13'};
 const intermediate={...snapshot('intermediate','manual','150'),reportedAsOf:'2026-11-14',supersedesId:'original',acceptance:'SUPERSEDED'} as const;
 const current={...snapshot('current','manual','200'),supersedesId:'intermediate'};
 const selected=f.selectBalanceSnapshot(account(),[original,intermediate,current],[source(),source('manual','MANUAL')],policy());
 expect(selected.reportedMoney?.minor).toBe('200');expect(selected.snapshotIds).toEqual(['current']);
});

test('source supersession rejects dangling, cyclic and cross-context history',()=>{
 const first=source();const replacement={...source('replacement'),supersedesId:first.id};
 const invalid:readonly (readonly f.SourceEvidence[])[]=[
  [{...first,supersedesId:'absent'}],
  [{...first,supersedesId:replacement.id},replacement],
  [first,{...replacement,profileId:'other'}],
  [first,{...replacement,classification:'SYNTHETIC'}],
  [first,{...replacement,accountScope:'another-account'}],
  [first,{...replacement,providerRef:'another-provider'}],
  [first,{...replacement,externalId:'another-observation'}],
  [first,{...replacement,sourceType:'VERIFIED_CARD_CONNECTION'}],
  [first,{...replacement,recordedAt:'2026-11-14T00:00:00.000Z',retrievedAt:'2026-11-14T00:00:00.000Z'}],
 ];
 for(const sources of invalid)expect(()=>f.selectBalanceSnapshot(account(),[snapshot()],sources,policy())).toThrow(f.FinanceError);
 expect(f.selectBalanceSnapshot(account(),[snapshot()],[first,{...replacement,sourceVersion:'v2',observedDate:'2026-11-16'}],policy()).state).toBe('KNOWN');
});
test('coverage summary keeps unknown, missing and stale separate from complete known observations',()=>{
 expect(f.reportPartialCoverage([])).toEqual({coverage:'UNKNOWN',missing:0,stale:0,conflicts:0});
 const missing=f.selectBalanceSnapshot(account(),[snapshot('unknown','bank',null)],[source()],policy());
 const known=f.selectBalanceSnapshot(account(),[snapshot()],[source()],policy());
 expect(f.reportPartialCoverage([missing,known])).toEqual({coverage:'PARTIAL',missing:1,stale:0,conflicts:0});
});
