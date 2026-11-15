import type Database from 'better-sqlite3-multiple-ciphers';
import {FinanceError, type FinancialAccount,type LedgerAccount,type Owner,type SourceEvidence,type FinancialPosition,type BalanceSnapshot,type ValuationSnapshot,type FxSnapshot,type FinancialEvent,type FundAllocation,type Journal} from '@myrith/finance-core';
export type Entities={source:SourceEvidence;owner:Owner;account:FinancialAccount;ledger:LedgerAccount;position:FinancialPosition;balance:BalanceSnapshot;valuation:ValuationSnapshot;fx:FxSnapshot;event:FinancialEvent;allocation:FundAllocation};
export type EntityKind=keyof Entities;
type Value=string|number|null;
type Row=Record<string,Value>;
const common={profileId:'profile_id',id:'id'};
const configs={
 source:{table:'source_evidence',fields:{...common,sourceType:'source_type',providerRef:'provider_ref',accountScope:'account_scope',externalId:'external_id',sourceVersion:'source_version',observedDate:'observed_date',observedAt:'observed_at',retrievedAt:'retrieved_at',recordedAt:'recorded_at',periodStart:'period_start',periodEnd:'period_end',verification:'verification',status:'status',coverage:'coverage',fingerprint:'fingerprint',description:'description',supersedesId:'supersedes_id',classification:'classification'}},
 owner:{table:'financial_owners',fields:{...common,label:'label',kind:'kind',createdAt:'created_at'}},
 account:{table:'financial_accounts',fields:{...common,kind:'kind',financialClass:'financial_class',institutionRef:'institution_ref',label:'label',maskedIdentifier:'masked_identifier',currency:'currency',status:'status',sourceId:'source_id',createdAt:'created_at',updatedAt:'updated_at'}},
 ledger:{table:'ledger_accounts',fields:{...common,financialAccountId:'financial_account_id',class:'class',subtype:'subtype',currency:'currency',label:'label',normalSide:'normal_side',isPosition:'is_position',status:'status',createdAt:'created_at'}},
 position:{table:'financial_positions',fields:{...common,accountId:'account_id',underlyingKey:'underlying_key',kind:'kind',currency:'currency',label:'label',sourceId:'source_id',status:'status',createdAt:'created_at'}},
 balance:{table:'balance_snapshots',fields:{...common,accountId:'account_id',balanceType:'balance_type',currency:'currency',sourceId:'source_id',reportedAsOf:'reported_as_of',recordedAt:'recorded_at',acceptance:'acceptance',coverage:'coverage',supersedesId:'supersedes_id'}},
 valuation:{table:'valuation_snapshots',fields:{...common,positionId:'position_id',quantity:'quantity',sourceId:'source_id',reportedAsOf:'reported_as_of',recordedAt:'recorded_at',acceptance:'acceptance',coverage:'coverage',supersedesId:'supersedes_id'}},
 fx:{table:'fx_snapshots',fields:{...common,base:'base',quote:'quote',rate:'rate',sourceId:'source_id',effectiveAt:'effective_at',retrievedAt:'retrieved_at',verification:'verification'}},
 event:{table:'financial_events',fields:{...common,type:'type',status:'status',effectiveDate:'effective_date',settlementDate:'settlement_date',recordedAt:'recorded_at',description:'description',reversesEventId:'reverses_event_id',correctsEventId:'corrects_event_id',classification:'classification'}},
 allocation:{table:'money_allocations',fields:{...common,accountId:'account_id',ownerId:'owner_id',purpose:'purpose',effectiveDate:'effective_date',status:'status',goalRef:'goal_ref',paymentEventId:'payment_event_id',createdAt:'created_at',updatedAt:'updated_at'}},
} as const;
const stable=(value:unknown):string=>JSON.stringify(value,(_key,v:unknown)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);
/** Application-owned fixed mappings. No identifier or SQL fragment comes from IPC. */
export class FinanceRepository{
 constructor(private readonly db:Database.Database,readonly profileId:string){}
 transaction<T>(work:()=>T):T{return this.db.transaction(work)();}
 private encode<K extends EntityKind>(kind:K,value:Entities[K]):Row{
  const row:Row={};const record=value as unknown as Record<string,unknown>;
  for(const [key,column] of Object.entries(configs[kind].fields)){const v=record[key];row[column]=typeof v==='boolean'?Number(v):v as Value;}
  if(kind==='balance'){const b=value as BalanceSnapshot;row.amount_minor=b.reportedMoney?.minor??null;}
  if(kind==='valuation'){const v=value as ValuationSnapshot;const position=this.require('position',v.positionId);row.currency=position.currency;row.amount_minor=v.amount?.minor??null;row.unit_price=v.unitPrice?.value??null;}
  if(kind==='allocation'){const a=value as FundAllocation;row.currency=a.amount.currency;row.amount_minor=a.amount.minor;}
  if(kind==='event'){const e=value as FinancialEvent;row.payload=JSON.stringify(e.payload);row.warnings=JSON.stringify(e.warnings);}
  return row;
 }
 private decode<K extends EntityKind>(kind:K,row:Row):Entities[K]{
  const value:Record<string,unknown>={};for(const [key,column] of Object.entries(configs[kind].fields))value[key]=key==='isPosition'?row[column]===1:row[column];
  const money=row.amount_minor===null?null:{currency:row.currency,minor:row.amount_minor};
  if(kind==='balance')value.reportedMoney=money;
  if(kind==='valuation'){value.amount=money;value.unitPrice=row.unit_price===null?null:{currency:row.currency,value:row.unit_price};}
  if(kind==='allocation')value.amount=money;
  if(kind==='event'){value.payload=JSON.parse(row.payload as string) as unknown;value.warnings=JSON.parse(row.warnings as string) as unknown;value.sourceIds=(this.db.prepare('SELECT source_id FROM event_sources WHERE profile_id=? AND event_id=? ORDER BY source_id').all(this.profileId,row.id) as {source_id:string}[]).map(s=>s.source_id);}
  return value as Entities[K];
 }
 get<K extends EntityKind>(kind:K,id:string):Entities[K]|undefined{const row=this.db.prepare(`SELECT * FROM ${configs[kind].table} WHERE profile_id=? AND id=?`).get(this.profileId,id) as Row|undefined;return row?this.decode(kind,row):undefined;}
 require<K extends EntityKind>(kind:K,id:string):Entities[K]{const v=this.get(kind,id);if(!v)throw new FinanceError('REFERENCE_MISMATCH');return v;}
 list<K extends EntityKind>(kind:K):Entities[K][]{return (this.db.prepare(`SELECT * FROM ${configs[kind].table} WHERE profile_id=? ORDER BY id`).all(this.profileId) as Row[]).map(row=>this.decode(kind,row));}
 insert<K extends EntityKind>(kind:K,value:Entities[K]):Entities[K]{
  if(value.profileId!==this.profileId)throw new FinanceError('PROFILE_MISMATCH');const existing=this.get(kind,value.id);
  if(existing){if(stable(existing)!==stable(value))throw new FinanceError('DUPLICATE_ID');return existing;}
  const row=this.encode(kind,value);this.db.prepare(`INSERT INTO ${configs[kind].table} (${Object.keys(row).join(',')}) VALUES (${Object.keys(row).map(()=>'?').join(',')})`).run(...Object.values(row));
  if(kind==='event')for(const id of (value as FinancialEvent).sourceIds)this.db.prepare('INSERT INTO event_sources VALUES(?,?,?)').run(this.profileId,value.id,id);
  return value;
 }
 replaceAccount(value:FinancialAccount){this.db.prepare('UPDATE financial_accounts SET status=?,updated_at=? WHERE profile_id=? AND id=?').run(value.status,value.updatedAt,this.profileId,value.id);}
 labelAccount(value:FinancialAccount){this.db.prepare('UPDATE financial_accounts SET label=?,updated_at=? WHERE profile_id=? AND id=?').run(value.label,value.updatedAt,this.profileId,value.id);}
 replaceAllocation(value:FundAllocation){this.db.prepare('UPDATE money_allocations SET status=?,payment_event_id=?,updated_at=? WHERE profile_id=? AND id=?').run(value.status,value.paymentEventId,value.updatedAt,this.profileId,value.id);}
 eventState(id:string,status:FinancialEvent['status']){this.db.prepare('UPDATE financial_events SET status=? WHERE profile_id=? AND id=?').run(status,this.profileId,id);}
 sourceState(id:string,status:SourceEvidence['status']){this.db.prepare('UPDATE source_evidence SET status=? WHERE profile_id=? AND id=?').run(status,this.profileId,id);}
 journal(eventId:string):Journal|undefined{
  const row=this.db.prepare('SELECT * FROM journals WHERE profile_id=? AND event_id=?').get(this.profileId,eventId) as Row|undefined;if(!row)return;
  const rows=this.db.prepare('SELECT * FROM journal_postings WHERE profile_id=? AND journal_id=? ORDER BY ordinal').all(this.profileId,row.id) as Row[];
  return {profileId:this.profileId,id:row.id as string,eventId,reversesJournalId:row.reverses_journal_id as string|null,createdAt:row.created_at as string,postings:rows.map(p=>({id:p.id as string,ledgerAccountId:p.ledger_account_id as string,side:p.side as 'DEBIT'|'CREDIT',amount:{currency:p.currency as LedgerAccount['currency'],minor:p.amount_minor as string}}))};
 }
 insertJournal(j:Journal){
  this.db.prepare('INSERT INTO journals VALUES(?,?,?,?,?)').run(this.profileId,j.id,j.eventId,j.reversesJournalId,j.createdAt);
  const insert=this.db.prepare('INSERT INTO journal_postings VALUES(?,?,?,?,?,?,?,?)');j.postings.forEach((p,i)=>insert.run(this.profileId,p.id,j.id,p.ledgerAccountId,p.side,p.amount.currency,p.amount.minor,i));
 }
 postings(asOf:string){return (this.db.prepare('SELECT p.id,p.ledger_account_id,p.side,p.currency,p.amount_minor FROM journal_postings p JOIN journals j ON j.profile_id=p.profile_id AND j.id=p.journal_id JOIN financial_events e ON e.profile_id=j.profile_id AND e.id=j.event_id WHERE p.profile_id=? AND e.effective_date<=? ORDER BY e.effective_date,j.id,p.ordinal').all(this.profileId,asOf) as Row[]).map(p=>({id:p.id as string,ledgerAccountId:p.ledger_account_id as string,side:p.side as 'DEBIT'|'CREDIT',amount:{currency:p.currency as LedgerAccount['currency'],minor:p.amount_minor as string}}));}
 audit(id:string,operation:string,entityKind:string,entityId:string,at:string,before:unknown,after:unknown){this.db.prepare('INSERT INTO finance_audit VALUES(?,?,?,?,?,?,?,?)').run(this.profileId,id,operation,entityKind,entityId,at,before===null?null:JSON.stringify(before),after===null?null:JSON.stringify(after));}
 count(){return Object.fromEntries(Object.entries(configs).map(([kind,c])=>[kind,(this.db.prepare(`SELECT count(*) AS n FROM ${c.table} WHERE profile_id=?`).get(this.profileId) as {n:number}).n]));}
 // More complex relational writes stay behind purpose-specific methods.
 ownership(accountId:string){return (this.db.prepare('SELECT account_id AS accountId,owner_id AS ownerId,share,role,visibility,recorded_at AS recordedAt FROM account_ownership WHERE profile_id=? AND account_id=? ORDER BY owner_id').all(this.profileId,accountId));}
 ownershipAt(accountId:string,asOf:string):import('@myrith/finance-core').Ownership[]{
  type Links=import('@myrith/finance-core').Ownership[];
  const rows=this.db.prepare("SELECT at,before_data,after_data FROM finance_audit WHERE profile_id=? AND entity_kind='account' AND entity_id=? AND operation='OWNERSHIP' ORDER BY rowid").all(this.profileId,accountId) as {at:string;before_data:string|null;after_data:string|null}[];
  if(!rows.length)return (this.ownership(accountId) as Links).filter(o=>o.recordedAt<=asOf);
  let chosen:Links=[],score='';
  for(const row of rows)for(const key of ['before_data','after_data'] as const){const data=row[key];if(data===null)continue;const links=JSON.parse(data) as Links;const time=links.length?links.reduce((t,o)=>o.recordedAt>t?o.recordedAt:t,''):key==='after_data'?row.at:'';if(time<=asOf&&time>=score){chosen=links;score=time;}}
  return chosen;
 }
 setOwnership(accountId:string,rows:readonly import('@myrith/finance-core').Ownership[]){this.db.prepare('DELETE FROM account_ownership WHERE profile_id=? AND account_id=?').run(this.profileId,accountId);const insert=this.db.prepare('INSERT INTO account_ownership VALUES(?,?,?,?,?,?,?)');for(const o of rows)insert.run(this.profileId,accountId,o.ownerId,o.share,o.role,o.visibility,o.recordedAt);}
 identity(value:import('@myrith/finance-core').SourceIdentity,id:string){
  const targets={ACCOUNT:'account_id',POSITION:'position_id',EVENT:'event_id',EVIDENCE:'evidence_id'} as const;const target=targets[value.entityKind as keyof typeof targets];if(!target)throw new FinanceError('INVALID_ENUM');
  const old=this.db.prepare('SELECT account_id,position_id,event_id,evidence_id FROM source_identities WHERE profile_id=? AND provider=? AND account_scope=? AND external_id=? AND source_version=? AND entity_kind=?').get(this.profileId,value.provider,value.accountScope,value.externalId,value.version,value.entityKind) as Row|undefined;
  if(old){if(old[target]!==value.targetId)throw new FinanceError('DUPLICATE_SOURCE');return;}
  this.db.prepare(`INSERT INTO source_identities (profile_id,id,provider,account_scope,external_id,source_version,entity_kind,${target}) VALUES(?,?,?,?,?,?,?,?)`).run(this.profileId,id,value.provider,value.accountScope,value.externalId,value.version,value.entityKind,value.targetId);
 }
 candidate(id:string){return this.db.prepare('SELECT * FROM reconciliation_candidates WHERE profile_id=? AND id=?').get(this.profileId,id) as Row|undefined;}
 insertCandidate(id:string,left:string,right:string,kind:string,status:string,confidence:number,reasons:readonly string[],at:string){this.db.prepare('INSERT INTO reconciliation_candidates VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(this.profileId,id,left,right,kind,status,confidence,JSON.stringify(reasons),null,at,at);}
 candidateState(id:string,status:string,at:string){this.db.prepare('UPDATE reconciliation_candidates SET status=?,updated_at=? WHERE profile_id=? AND id=?').run(status,at,this.profileId,id);}
 issue(id:string){return this.db.prepare('SELECT * FROM reconciliation_issues WHERE profile_id=? AND id=?').get(this.profileId,id) as Row|undefined;}
 insertIssue(id:string,accountId:string,snapshotId:string,currency:string|null,difference:string|null,sourceId:string,state:string,at:string){this.db.prepare('INSERT INTO reconciliation_issues VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(this.profileId,id,'BALANCE_DISCREPANCY',accountId,JSON.stringify([snapshotId]),currency,difference,sourceId,state==='MISSING'?'WARNING':'ERROR','NEEDS_REVIEW',state,null,at,at);}
 recordIssue(value:import('@myrith/finance-core').FinanceInputs['recordIssue']){this.db.prepare('INSERT INTO reconciliation_issues VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(this.profileId,value.id,value.kind,value.accountId,JSON.stringify(value.eventIds),value.difference?.currency??null,value.difference?.minor??null,value.sourceId,value.severity,'NEEDS_REVIEW',value.reason,null,value.createdAt,value.createdAt);}
 issueState(id:string,status:string,reason:string,at:string){this.db.prepare('UPDATE reconciliation_issues SET status=?,resolution=?,updated_at=? WHERE profile_id=? AND id=?').run(status,reason,at,this.profileId,id);}
 liability(id:string){return this.db.prepare('SELECT * FROM liabilities WHERE profile_id=? AND id=?').get(this.profileId,id) as Row|undefined;}
 insertLiability(id:string,accountId:string,currency:string,kind:string,sourceId:string,at:string){this.db.prepare('INSERT INTO liabilities VALUES(?,?,?,?,?,?,?)').run(this.profileId,id,accountId,currency,kind,sourceId,at);}
 insertPayment(input:{id:string;eventId:string;liabilityId:string;currency:string;total:string;principal:string|null;interest:string|null;fees:string|null;status:string;sourceId:string;at:string}){this.db.prepare('INSERT INTO liability_payments VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(this.profileId,input.id,input.eventId,input.liabilityId,input.currency,input.total,input.principal,input.interest,input.fees,input.status,input.sourceId,input.at);}
 payment(id:string){return this.db.prepare('SELECT * FROM liability_payments WHERE profile_id=? AND id=?').get(this.profileId,id) as Row|undefined;}
 reversePayments(eventId:string){const before=this.db.prepare('SELECT * FROM liability_payments WHERE profile_id=? AND event_id=?').all(this.profileId,eventId) as Row[];this.db.prepare("UPDATE liability_payments SET settlement_status='REVERSED' WHERE profile_id=? AND event_id=?").run(this.profileId,eventId);return before;}
 history(from:string,to:string,limit:number,afterId:string|null){
  // Lexicographic keyset by stable event id within the requested date range.
  return (this.db.prepare('SELECT id FROM financial_events WHERE profile_id=? AND effective_date BETWEEN ? AND ? AND (? IS NULL OR id>?) ORDER BY id LIMIT ?').all(this.profileId,from,to,afterId,afterId,limit) as {id:string}[]).map(row=>this.require('event',row.id));
 }
 accountHistory(accountId:string,from:string,to:string,limit:number,afterId:string|null){return (this.db.prepare('SELECT DISTINCT e.id FROM financial_events e JOIN journals j ON j.profile_id=e.profile_id AND j.event_id=e.id JOIN journal_postings p ON p.profile_id=j.profile_id AND p.journal_id=j.id JOIN ledger_accounts l ON l.profile_id=p.profile_id AND l.id=p.ledger_account_id WHERE e.profile_id=? AND l.financial_account_id=? AND e.effective_date BETWEEN ? AND ? AND (? IS NULL OR e.id>?) ORDER BY e.id LIMIT ?').all(this.profileId,accountId,from,to,afterId,afterId,limit) as {id:string}[]).map(row=>this.require('event',row.id));}
 balanceHistory(accountId:string,balanceType:string,from:string,to:string,limit:number,afterId:string|null){return (this.db.prepare('SELECT id FROM balance_snapshots WHERE profile_id=? AND account_id=? AND balance_type=? AND substr(reported_as_of,1,10) BETWEEN ? AND ? AND (? IS NULL OR id>?) ORDER BY id LIMIT ?').all(this.profileId,accountId,balanceType,from,to,afterId,afterId,limit) as {id:string}[]).map(row=>this.require('balance',row.id));}
 issues(status:string|null,limit:number){return this.db.prepare('SELECT id,kind,account_id AS accountId,currency,difference_minor AS differenceMinor,source_id AS sourceId,severity,status,reason,resolution,created_at AS createdAt,updated_at AS updatedAt FROM reconciliation_issues WHERE profile_id=? AND (? IS NULL OR status=?) ORDER BY created_at,id LIMIT ?').all(this.profileId,status,status,limit);}
 allocationsAt(asOf:string):FundAllocation[]{
  const history=this.db.prepare("SELECT entity_id,before_data,after_data FROM finance_audit WHERE profile_id=? AND entity_kind='allocation' ORDER BY rowid").all(this.profileId) as {entity_id:string;before_data:string|null;after_data:string|null}[];
  const selected=new Map<string,FundAllocation>();
  for(const row of history)for(const data of [row.before_data,row.after_data])if(data!==null){const a=JSON.parse(data) as FundAllocation;if(a.profileId!==this.profileId||a.id!==row.entity_id||a.updatedAt>asOf||a.createdAt>asOf)continue;const prior=selected.get(a.id);if(!prior||a.updatedAt>=prior.updatedAt)selected.set(a.id,a);}
  return this.list('allocation').flatMap(a=>{if(a.createdAt>asOf)return [];return a.updatedAt<=asOf?[a]:selected.has(a.id)?[selected.get(a.id)!]:[];});
 }
}
