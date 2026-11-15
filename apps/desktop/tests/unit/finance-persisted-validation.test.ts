import {afterEach,describe,expect,it} from 'vitest';
import Database from 'better-sqlite3-multiple-ciphers';
import {financeMigration,financeCurrencies,financeObjects} from '../../src/main/finance/schema';
import {FinanceService} from '../../src/main/finance/services';
import {runFinancialScenario,scenarioSource} from '../../src/main/finance/scenario';
import {validateFinancialState} from '../../src/main/finance/validate';

const profileId='59420bd0-c6f7-45cb-a998-3846bc39f695';
const at='2026-11-15T00:00:00.000Z';
const opened:Database.Database[]=[];
afterEach(()=>{for(const db of opened.splice(0))db.close();});
async function fixture(){
 const db=new Database(':memory:');opened.push(db);db.pragma('foreign_keys=ON');db.exec(financeMigration.sql);
 db.prepare('INSERT INTO finance_scope VALUES(1,?,?)').run(profileId,'SYNTHETIC');
 for(const [currency,scale] of Object.entries(financeCurrencies))db.prepare('INSERT INTO currency_metadata VALUES(?,?)').run(currency,scale);
 const service=new FinanceService(db,profileId,'SYNTHETIC',{now:()=>at});
 await runFinancialScenario((operation,input)=>service.execute(operation,input),profileId);
 return {db,service};
}
// Model a correctly authenticated database created by a buggy/hostile writer,
// then restore the exact schema before running the read-only domain validator.
function corrupt(db:Database.Database,sql:string){
 const triggers=financeObjects.filter(o=>o.type==='trigger');
 for(const t of triggers)db.exec(`DROP TRIGGER ${t.name}`);
 db.pragma('ignore_check_constraints=ON');db.exec(sql);db.pragma('ignore_check_constraints=OFF');
 for(const t of triggers)db.exec(t.sql);
}

describe('persisted financial state domain validation',()=>{
 it('accepts the exact scenario without writes, including historical archived accounts and superseded sources',async()=>{
  const {db,service}=await fixture();
  service.execute('changeAccountStatus',{accountId:'bank-a',status:'ARCHIVED',at});
  const source=scenarioSource(profileId,'source:salary:2');
  service.execute('recordSource',{...source,externalId:'source:salary',supersedesId:'source:salary',sourceVersion:'2'});
  const before=db.serialize();
  expect(()=>validateFinancialState(db,profileId,'SYNTHETIC')).not.toThrow();
  expect(db.serialize()).toEqual(before);
 });
 it.each([
  ['invalid account identifier',"UPDATE financial_accounts SET masked_identifier='123456789' WHERE id='bank-a'"],
  ['invalid source timestamp',"UPDATE source_evidence SET retrieved_at='2026-02-30T00:00:00.000Z' WHERE id='source'"],
  ['unknown account kind',"UPDATE financial_accounts SET kind='TREASURE' WHERE id='bank-a'"],
  ['owner control characters',"UPDATE financial_owners SET label=char(10)||'private' WHERE id='owner'"],
  ['invalid ledger financial role',"UPDATE ledger_accounts SET class='LIABILITY',normal_side='CREDIT' WHERE id='bank-a-ledger'"],
  ['incorrect finalized payload',"UPDATE financial_events SET payload=json_set(payload,'$.amount.minor','5000001') WHERE id='salary'"],
  ['balanced but incorrect finalized postings',"UPDATE journal_postings SET amount_minor='5000001' WHERE journal_id=(SELECT id FROM journals WHERE event_id='salary')"],
  ['posted event without journal',"DELETE FROM journal_postings WHERE journal_id=(SELECT id FROM journals WHERE event_id='salary'); DELETE FROM journals WHERE event_id='salary'"],
  ['draft event carrying journal',"UPDATE financial_events SET status='DRAFT' WHERE id='salary'"],
  ['rejected event carrying journal',"UPDATE financial_events SET status='REJECTED' WHERE id='salary'"],
  ['unbalanced journal',"UPDATE journal_postings SET amount_minor='9' WHERE id=(SELECT p.id FROM journal_postings p JOIN journals j ON p.journal_id=j.id WHERE j.event_id='salary' LIMIT 1)"],
  ['noncanonical journal ordinal',"UPDATE journal_postings SET ordinal=ordinal+10 WHERE journal_id=(SELECT id FROM journals WHERE event_id='salary')"],
  ['classification mismatch',"UPDATE financial_events SET classification='PRIVATE_FINANCIAL' WHERE id='salary'"],
  ['noncanonical decimal rate in payload',"UPDATE financial_events SET payload=json_set(payload,'$.amount.minor','01') WHERE id='salary'"],
  ['ownership above one',"UPDATE account_ownership SET share='1.01' WHERE account_id='bank-a'"],
  ['position with wrong currency',"UPDATE financial_positions SET currency='USD' WHERE id='position:bank-a'"],
  ['allocation against liability',"UPDATE money_allocations SET account_id='card' WHERE id='travel'"],
  ['payment split contradicting event',"UPDATE liability_payments SET principal_minor='1' WHERE id='payment-record'"],
  ['liability currency mismatch',"UPDATE liabilities SET currency='USD' WHERE id='card-liability'"],
  ['invalid identity version',"UPDATE source_identities SET source_version='' WHERE entity_kind='EVENT' AND event_id='salary'"],
  ['wrong currency metadata',"UPDATE currency_metadata SET scale=3 WHERE code='INR'"],
  ['invalid raw position flag',"UPDATE ledger_accounts SET is_position=2 WHERE id='bank-a-ledger'"],
 ])('rejects %s with one static error',async(_name,sql)=>{
  const {db}=await fixture();corrupt(db,sql);
  expect(()=>validateFinancialState(db,profileId,'SYNTHETIC')).toThrow('Invalid persisted financial state.');
 });
 it('rejects ownership totals above one while retaining unknown shares',async()=>{
  const {db,service}=await fixture();
  service.execute('registerOwner',{profileId,id:'other',kind:'PERSON',label:'Other',createdAt:at});
  service.execute('setOwnership',{accountId:'bank-a',ownership:[{accountId:'bank-a',ownerId:'owner',share:null,role:'BENEFICIAL',visibility:'MANAGE',recordedAt:at},{accountId:'bank-a',ownerId:'other',share:'0.5',role:'BENEFICIAL',visibility:'VIEW',recordedAt:at}]});
  expect(()=>validateFinancialState(db,profileId,'SYNTHETIC')).not.toThrow();
  db.prepare("UPDATE account_ownership SET share='0.75' WHERE account_id='bank-a'").run();
  expect(()=>validateFinancialState(db,profileId,'SYNTHETIC')).toThrow('Invalid persisted financial state.');
 });
 it('validates reversal compensation and original final state',async()=>{
  const {db,service}=await fixture();
  service.execute('reverseEvent',{eventId:'grocery',id:'grocery:reversal',sourceId:'source',effectiveDate:'2026-11-15',description:'Correction'});
  expect(()=>validateFinancialState(db,profileId,'SYNTHETIC')).not.toThrow();
  corrupt(db,"UPDATE journal_postings SET amount_minor='1' WHERE journal_id=(SELECT id FROM journals WHERE event_id='grocery:reversal')");
  expect(()=>validateFinancialState(db,profileId,'SYNTHETIC')).toThrow('Invalid persisted financial state.');
 });
 it('rejects cyclic source lineage',async()=>{
  const {db,service}=await fixture();const source=scenarioSource(profileId,'source:next');
  service.execute('recordSource',{...source,externalId:'source',supersedesId:'source',sourceVersion:'2'});
  corrupt(db,"UPDATE source_evidence SET supersedes_id='source:next' WHERE id='source'");
  expect(()=>validateFinancialState(db,profileId,'SYNTHETIC')).toThrow('Invalid persisted financial state.');
 });
 it('preserves chronological reconciliation candidate supersession',async()=>{
  const {db}=await fixture();
  db.prepare('INSERT INTO reconciliation_candidates VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(profileId,'match:old','source:grocery','source:dining','DUPLICATE','SUPERSEDED',35,JSON.stringify(['AMOUNT_DATE_ONLY']),null,at,at);
  db.prepare('INSERT INTO reconciliation_candidates VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(profileId,'match:new','source:dining','source:grocery','DUPLICATE','NEEDS_REVIEW',35,JSON.stringify(['AMOUNT_DATE_ONLY']),'match:old','2026-11-16T00:00:00.000Z','2026-11-16T00:00:00.000Z');
  expect(()=>validateFinancialState(db,profileId,'SYNTHETIC')).not.toThrow();
  db.prepare("UPDATE reconciliation_candidates SET created_at='2026-11-14T00:00:00.000Z' WHERE id='match:new'").run();
  expect(()=>validateFinancialState(db,profileId,'SYNTHETIC')).toThrow('Invalid persisted financial state.');
 });
 it('accepts missing snapshot values and both disputed event states',async()=>{
  const {db,service}=await fixture();
  service.execute('recordBalance',{profileId,id:'balance:unknown',accountId:'bank-a',balanceType:'CURRENT_REPORTED',currency:'INR',reportedMoney:null,sourceId:'source',reportedAsOf:'2026-11-15',recordedAt:at,acceptance:'ACCEPTED',coverage:'UNKNOWN',supersedesId:null});
  service.execute('recordValuation',{profileId,id:'value:unknown',positionId:'position:bank-a',amount:null,quantity:null,unitPrice:null,sourceId:'source',reportedAsOf:at,recordedAt:at,acceptance:'ACCEPTED',coverage:'UNKNOWN',supersedesId:null});
  const original=service.execute('getEvent',{eventId:'salary'}) as {event:Record<string,unknown>};
  service.execute('createEvent',{event:{...original.event,id:'salary:review',status:'DRAFT'},identity:null});
  service.execute('transitionEvent',{eventId:'salary:review',status:'PROPOSED'});
  service.execute('transitionEvent',{eventId:'salary:review',status:'DISPUTED'});
  service.execute('transitionEvent',{eventId:'grocery',status:'DISPUTED'});
  expect(()=>validateFinancialState(db,profileId,'SYNTHETIC')).not.toThrow();
 });
 it.each([
  ['snapshot impossible date',"UPDATE balance_snapshots SET reported_as_of='2026-02-30' WHERE id='balance:one'"],
  ['cyclic snapshot lineage',"UPDATE balance_snapshots SET supersedes_id='balance:two' WHERE id='balance:one'"],
  ['valuation noncanonical quantity',"UPDATE valuation_snapshots SET quantity='1.00' WHERE id='value:one'"],
  ['valuation hidden currency',"UPDATE valuation_snapshots SET currency='USD' WHERE id='value:one'"],
  ['FX noncanonical rate',"UPDATE fx_snapshots SET rate='1.00' WHERE id='fx:one'"],
  ['candidate reason',"UPDATE reconciliation_candidates SET reasons='[\"untrusted secret\"]' WHERE id='candidate:one'"],
  ['candidate confidence',"UPDATE reconciliation_candidates SET confidence=99 WHERE id='candidate:one'"],
  ['issue missing resolution',"UPDATE reconciliation_issues SET status='RESOLVED' WHERE id='issue:one'"],
  ['issue zero discrepancy',"UPDATE reconciliation_issues SET difference_minor='0' WHERE id='issue:one'"],
 ])('rejects %s in auxiliary financial records',async(_name,sql)=>{
  const {db,service}=await fixture();
  const snapshot={profileId,id:'balance:one',accountId:'bank-a',balanceType:'CURRENT_REPORTED',currency:'INR',reportedMoney:{currency:'INR',minor:'1'},sourceId:'source',reportedAsOf:'2026-11-15',recordedAt:at,acceptance:'ACCEPTED',coverage:'FULL',supersedesId:null};
  service.execute('recordBalance',snapshot);
  service.execute('recordBalance',{...snapshot,id:'balance:two',supersedesId:'balance:one'});
  service.execute('recordValuation',{profileId,id:'value:one',positionId:'position:bank-a',amount:null,quantity:'1',unitPrice:null,sourceId:'source',reportedAsOf:at,recordedAt:at,acceptance:'ACCEPTED',coverage:'UNKNOWN',supersedesId:null});
  service.execute('recordFx',{profileId,id:'fx:one',base:'INR',quote:'USD',rate:'1',sourceId:'source',effectiveAt:at,retrievedAt:at,verification:'USER_CONFIRMED'});
  service.execute('reconcileBalance',{id:'issue:one',accountId:'bank-a',snapshotId:'balance:one',asOf:'2026-11-15'});
  const observation={accountScope:'scope',reference:'ref',counterpartyScope:null,date:'2026-11-15',amount:{currency:'INR',minor:'1'},direction:'OUT'};
  service.execute('proposeMatch',{id:'candidate:one',left:{...observation,sourceId:'source:grocery'},right:{...observation,sourceId:'source:dining'},kind:'DUPLICATE'});
  expect(()=>validateFinancialState(db,profileId,'SYNTHETIC')).not.toThrow();
  corrupt(db,sql);
  expect(()=>validateFinancialState(db,profileId,'SYNTHETIC')).toThrow('Invalid persisted financial state.');
 });
});
