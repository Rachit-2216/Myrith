import type Database from 'better-sqlite3-multiple-ciphers';
import {
 Currency,Money,assertId,enumValue,safeText,utcInstant,scoped,createOwner,
 validateFinancialAccount,validateLedgerAccount,validateSourceEvidence,validateSourceIdentity,
 validateSourceSupersession,attributeOwnership,validateFinancialPosition,validateBalanceSnapshot,
 validateValuationSnapshot,validateFxSnapshot,validateEvent,validateJournal,buildFlow,reverseJournal,
 validateAllocation,observationEpoch,type DataClassification,type Journal,type Ownership,
 type BalanceSnapshot,type ValuationSnapshot,
} from '@myrith/finance-core';
import {FinanceRepository} from './repository';

type Row=Record<string,string|number|null>;
const tables=[
 'financial_owners','financial_accounts','ledger_accounts','account_ownership','source_evidence',
 'financial_positions','financial_events','event_sources','source_identities','journals','journal_postings',
 'liabilities','liability_payments','balance_snapshots','valuation_snapshots','fx_snapshots','money_allocations',
 'reconciliation_issues','reconciliation_candidates','finance_audit',
] as const;
function demand(value:unknown):asserts value{if(!value)throw new Error('Invalid persisted financial state.');}
function text(value:unknown):string{demand(typeof value==='string');return value;}
function required<T>(values:ReadonlyMap<string,T>,id:unknown):T{assertId(id);const value=values.get(id);demand(value!==undefined);return value;}
const stable=(value:unknown):string=>JSON.stringify(value,(_key,v:unknown)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);
function canonical<T>(input:T,valid:T):T{demand(stable(input)===stable(valid));return valid;}
function legs(journal:Journal){return journal.postings.map(p=>({ledgerAccountId:p.ledgerAccountId,side:p.side,amount:p.amount}));}
function dated(row:Row){const created=utcInstant(row.created_at),updated=utcInstant(row.updated_at);demand(created<=updated);}

/** Domain validation of authenticated relational rows. Schema and FK validation
 * precede this check; encryption alone does not establish financial correctness.
 * All queries are application-owned constants and this function never writes.
 * Errors deliberately omit values, SQL details and financial input. */
export function validateFinancialState(db:Database.Database,profileId:string,classification:DataClassification):void{
 try{validate(db,profileId,classification);}catch{throw new Error('Invalid persisted financial state.');}
}

function validate(db:Database.Database,profileId:string,classification:DataClassification):void{
 assertId(profileId);enumValue(classification,['PRIVATE_FINANCIAL','SYNTHETIC']);
 const scope=db.prepare('SELECT profile_id,data_class FROM finance_scope').all() as Row[];
 demand(scope.length===1&&scope[0]!.profile_id===profileId&&scope[0]!.data_class===classification);
 const currencies=db.prepare('SELECT code,scale FROM currency_metadata ORDER BY code').all() as Row[];
 demand(stable(currencies)===stable(Object.values(Currency).map(c=>({code:c.code,scale:c.scale})).sort((a,b)=>a.code.localeCompare(b.code))));
 // These table names are fixed application constants, never external input.
 const rows=new Map(tables.map(table=>[table,db.prepare(`SELECT * FROM ${table}`).all() as Row[]]));
 for(const records of rows.values())for(const row of records){scoped(profileId,text(row.profile_id));if(Object.hasOwn(row,'id'))assertId(row.id);}
 const repo=new FinanceRepository(db,profileId);
 const sources=new Map(repo.list('source').map(s=>[s.id,canonical(s,validateSourceEvidence(s,{profileId,classification}))]));
 validateSourceSupersession(sources);
 const owners=new Map(repo.list('owner').map(o=>[o.id,canonical(o,createOwner(o))]));
 const accounts=new Map(repo.list('account').map(a=>{const valid=canonical(a,validateFinancialAccount(a));required(sources,a.sourceId);return [a.id,valid];}));
 const ledgers=repo.list('ledger').map(l=>{
  const account=l.financialAccountId===null?undefined:required(accounts,l.financialAccountId);
  const valid=canonical(l,validateLedgerAccount(l,account));demand(!l.isPosition||account!==undefined);return valid;
 });
 const byLedger=new Map(ledgers.map(l=>[l.id,l]));
 for(const row of rows.get('ledger_accounts')!)demand(row.is_position===0||row.is_position===1);
 for(const account of accounts.values()){
  const links=repo.ownership(account.id) as Ownership[];
  attributeOwnership(account,Money.fromMinor(account.currency,0n).toDTO(),[...owners.values()],links);
 }
 const positions=new Map(repo.list('position').map(p=>[p.id,canonical(p,validateFinancialPosition(p,required(accounts,p.accountId),required(sources,p.sourceId)))]));
 const balances=new Map(repo.list('balance').map(b=>[b.id,canonical(b,validateBalanceSnapshot(b,required(accounts,b.accountId),required(sources,b.sourceId)))]));
 const valuations=new Map(repo.list('valuation').map(v=>[v.id,canonical(v,validateValuationSnapshot(v,required(positions,v.positionId),required(sources,v.sourceId)))]));
 for(const row of rows.get('valuation_snapshots')!)demand(row.currency===required(positions,row.position_id).currency);
 for(const records of [balances,valuations] as const)validateSnapshotLineage(records);
 for(const fx of repo.list('fx'))canonical(fx,validateFxSnapshot(fx,required(sources,fx.sourceId)));

 const events=new Map(repo.list('event').map(e=>{
  const valid=canonical(e,validateEvent(e));demand(e.classification===classification);
  for(const id of e.sourceIds)required(sources,id);
  return [e.id,valid];
 }));
 const journals=new Map<string,Journal>();
 const historicalLedgers=ledgers.map(l=>({...l,status:'ACTIVE' as const}));
 const postingRows=new Map<string,Row[]>();
 for(const row of rows.get('journal_postings')!){const id=text(row.journal_id),group=postingRows.get(id)??[];group.push(row);postingRows.set(id,group);}
 for(const row of rows.get('journals')!){
  const event=required(events,row.event_id),journal=repo.journal(event.id);demand(journal!==undefined);
  canonical(journal,validateJournal(journal,ledgers));journals.set(event.id,journal);
  const postings=(postingRows.get(journal.id)??[]).sort((a,b)=>Number(a.ordinal)-Number(b.ordinal));
  postings.forEach((p,i)=>demand(p.ordinal===i));
 }
 const reversedOriginals=new Set<string>();
 for(const event of events.values()){
  if(event.correctsEventId!==null)required(events,event.correctsEventId);
  const journal=journals.get(event.id),finalized=journal!==undefined;
  if(['DRAFT','PROPOSED','ACCEPTED','REJECTED'].includes(event.status))demand(!finalized);
  if(['POSTED','REVERSED'].includes(event.status))demand(finalized);
  if(finalized||event.status==='ACCEPTED')for(const id of event.sourceIds){
   const source=required(sources,id);
   demand(['ACCEPTED','SUPERSEDED'].includes(source.status)&&['USER_CONFIRMED','SOURCE_VERIFIED'].includes(source.verification));
  }
  if(event.type==='REVERSAL'){
   demand(finalized&&['POSTED','DISPUTED'].includes(event.status)&&event.reversesEventId!==null);
   const original=required(events,event.reversesEventId),originalJournal=required(journals,original.id);
   demand(original.type!=='REVERSAL'&&original.status==='REVERSED'&&original.effectiveDate<=event.effectiveDate&&!reversedOriginals.has(original.id));
   reversedOriginals.add(original.id);
   const expected=reverseJournal(originalJournal,{journalId:journal!.id,eventId:event.id,at:journal!.createdAt});
   demand(journal!.reversesJournalId===originalJournal.id&&stable(legs(journal!))===stable(legs(expected)));
   demand(event.warnings.length===0);continue;
  }
  if(journal)demand(journal.reversesJournalId===null);
  // Account archival is a later lifecycle fact. Replaying a historical event
  // against today's ACTIVE restrictions would reject valid immutable history.
  const plan=buildFlow(event.payload,{profileId,accounts:historicalLedgers,journalId:journal?.id??'validation',eventId:event.id,at:journal?.createdAt??event.recordedAt});
  demand(stable(plan.warnings)===stable(event.warnings));
  if(finalized||event.status==='ACCEPTED')demand(plan.journal!==null);
  if(journal)demand(plan.journal!==null&&stable(legs(journal))===stable(legs(plan.journal)));
  const flow=event.payload;
  if((finalized||event.status==='ACCEPTED')&&(flow.type==='CARD_PAYMENT'||flow.type==='LOAN_PAYMENT')){
   const ledger=required(byLedger,flow.to),account=required(accounts,ledger.financialAccountId);demand(ledger.isPosition&&(flow.type==='CARD_PAYMENT'?account.kind==='CREDIT_CARD':['LOAN','OTHER_LIABILITY'].includes(account.kind)));
  }
  if(flow.type==='FX'){
   required(sources,flow.quoteSourceId);
   if(finalized||event.status==='ACCEPTED')demand(event.settlementDate!==null&&flow.settlementDate===event.settlementDate&&flow.quoteDate<=flow.settlementDate&&event.sourceIds.includes(flow.quoteSourceId));
  }
  if(flow.type==='REFUND'&&(finalized||event.status==='ACCEPTED')){
   const original=required(events,flow.originalEventId);demand(original.payload.type==='PURCHASE'&&journals.has(original.id));
   demand(original.payload.category===flow.category&&original.payload.amount.currency===flow.amount.currency);
  }
 }
 for(const event of events.values())if(event.status==='REVERSED')demand(reversedOriginals.has(event.id));
 // Current outstanding refunds may not exceed the original purchase. Reversed
 // refunds remain visible as history but their compensations remove exposure.
 const refunds=new Map<string,bigint>();
 for(const event of events.values())if(event.payload.type==='REFUND'&&journals.has(event.id)&&event.status!=='REVERSED')refunds.set(event.payload.originalEventId,(refunds.get(event.payload.originalEventId)??0n)+BigInt(event.payload.amount.minor));
 for(const [id,total] of refunds){const original=required(events,id);demand(original.payload.type==='PURCHASE'&&total<=BigInt(original.payload.amount.minor));}

 for(const row of rows.get('source_identities')!){
  const kind=enumValue(row.entity_kind,['ACCOUNT','POSITION','EVENT','EVIDENCE']);
  const target={ACCOUNT:row.account_id,POSITION:row.position_id,EVENT:row.event_id,EVIDENCE:row.evidence_id}[kind];
  demand([row.account_id,row.position_id,row.event_id,row.evidence_id].filter(v=>v!==null).length===1);
  const identity={profileId,provider:text(row.provider),accountScope:text(row.account_scope),externalId:text(row.external_id),version:text(row.source_version),entityKind:kind,targetId:text(target)};
  canonical(identity,validateSourceIdentity(identity));
  if(kind==='ACCOUNT')required(accounts,target);else if(kind==='POSITION')required(positions,target);else if(kind==='EVENT')required(events,target);else{
   const source=required(sources,target);demand(source.providerRef===identity.provider&&source.accountScope===identity.accountScope&&source.externalId===identity.externalId&&source.sourceVersion===identity.version);
  }
 }
 for(const allocation of repo.list('allocation')){
  canonical(allocation,validateAllocation(allocation));const account=required(accounts,allocation.accountId);
  demand(account.financialClass==='ASSET'&&account.currency===allocation.amount.currency);
  if(allocation.ownerId!==null)required(owners,allocation.ownerId);
  if(allocation.paymentEventId!==null)required(journals,allocation.paymentEventId);
  if(['PLANNED','EARMARKED','COMMITTED','RELEASED'].includes(allocation.status))demand(allocation.paymentEventId===null);
 }
 const liabilities=new Map(rows.get('liabilities')!.map(row=>{
  const account=required(accounts,row.account_id);required(sources,row.source_id);utcInstant(row.created_at);
  const kind=enumValue(row.kind,['CREDIT_CARD','PERSONAL_LOAN','CAR_LOAN','EDUCATION_LOAN','OTHER']);
  demand(account.financialClass==='LIABILITY'&&account.currency===row.currency&&(kind==='CREDIT_CARD')===(account.kind==='CREDIT_CARD'));
  return [text(row.id),row];
 }));
 for(const row of rows.get('liability_payments')!){
  const liability=required(liabilities,row.liability_id),event=required(events,row.event_id),flow=event.payload;
  required(sources,row.source_id);utcInstant(row.created_at);
  const status=enumValue(row.settlement_status,['OBSERVED','PENDING_MATCH','MATCHED','CONFIRMED','REVERSED','DISPUTED']);
  demand(flow.type==='CARD_PAYMENT'||flow.type==='LOAN_PAYMENT');
  demand(required(byLedger,flow.to).financialAccountId===liability.account_id&&row.currency===liability.currency&&row.currency===flow.amount.currency&&row.total_minor===flow.amount.minor);
  demand(BigInt(Money.fromMinor(flow.amount.currency,text(row.total_minor)).minor)>0n);
  const parts=flow.type==='LOAN_PAYMENT'?[flow.principal?.minor??null,flow.interest?.minor??null,flow.fees?.minor??null]:[flow.amount.minor,'0','0'];
  demand(stable(parts)===stable([row.principal_minor,row.interest_minor,row.fees_minor]));
  if(['MATCHED','CONFIRMED'].includes(status))demand(journals.has(event.id));
 }
 validateReconciliation(rows,accounts,sources,balances,events);
 for(const row of rows.get('finance_audit')!){
  safeText(row.operation,64);safeText(row.entity_kind,64);assertId(row.entity_id);utcInstant(row.at);
  for(const value of [row.before_data,row.after_data])if(value!==null)JSON.parse(text(value));
 }
}

function validateSnapshotLineage(records:ReadonlyMap<string,BalanceSnapshot|ValuationSnapshot>):void{
 for(const record of records.values()){
  const seen=new Set<string>();let current=record;
  while(current.supersedesId!==null){
   demand(!seen.has(current.id));seen.add(current.id);const previous=required(records,current.supersedesId);
   demand(previous.recordedAt<=current.recordedAt&&observationEpoch(previous.reportedAsOf)<=observationEpoch(current.reportedAsOf));
   if('accountId' in current)demand('accountId' in previous&&previous.accountId===current.accountId&&previous.balanceType===current.balanceType&&previous.currency===current.currency);
   else demand('positionId' in previous&&previous.positionId===current.positionId);
   current=previous;
  }
 }
}

function validateReconciliation(
 rows:ReadonlyMap<string,Row[]>,accounts:ReadonlyMap<string,{currency:string}>,sources:ReadonlyMap<string,unknown>,balances:ReadonlyMap<string,BalanceSnapshot>,events:ReadonlyMap<string,unknown>,
):void{
 const reasonConfidence:Readonly<Record<string,number>>={CURRENCY_MISMATCH:0,REFERENCE_FACTS_CONFLICT:0,REFERENCE_DATE_GAP:65,DIRECTION_CONFLICT:0,TRANSFER_REFERENCE_ACCOUNT_AMOUNT:95,REFERENCE_ACCOUNT_AMOUNT:95,AMOUNT_DATE_ONLY:35,INSUFFICIENT_EVIDENCE:0};
 const candidates=new Map(rows.get('reconciliation_candidates')!.map(r=>[text(r.id),r]));
 for(const row of candidates.values()){
  required(sources,row.left_source_id);required(sources,row.right_source_id);demand(row.left_source_id!==row.right_source_id);dated(row);
  enumValue(row.kind,['DUPLICATE','TRANSFER','CARD_PAYMENT','LOAN_PAYMENT','REFUND']);
  enumValue(row.status,['UNMATCHED','CANDIDATE_MATCH','MATCHED','REJECTED_MATCH','NEEDS_REVIEW','CONFLICT','SUPERSEDED']);
  const reasons:unknown=JSON.parse(text(row.reasons));demand(Array.isArray(reasons)&&reasons.length===1);
  const reason=text(reasons[0]);demand(Object.hasOwn(reasonConfidence,reason)&&row.confidence===reasonConfidence[reason]);
  if(row.status==='UNMATCHED')demand(['CURRENCY_MISMATCH','INSUFFICIENT_EVIDENCE'].includes(reason));
  if(row.status==='CANDIDATE_MATCH')demand(row.confidence===95);
  const seen=new Set<string>();let current=row;
  while(current.supersedes_id!==null){
   demand(!seen.has(text(current.id)));seen.add(text(current.id));const previous=required(candidates,current.supersedes_id);
   demand(previous.kind===current.kind&&text(previous.created_at)<=text(current.created_at));current=previous;
  }
 }
 for(const row of rows.get('reconciliation_issues')!){
  if(row.kind!=='BALANCE_DISCREPANCY'){
   enumValue(row.kind,['DUPLICATE_TRANSACTION','TRANSFER_MATCH','CARD_PAYMENT_MATCH','LOAN_PAYMENT_SPLIT','REFUND_LINK','SOURCE_CONFLICT','OWNERSHIP_UNKNOWN','FX_MISSING']);
   const account=row.account_id===null?null:required(accounts,row.account_id);if(row.source_id!==null)required(sources,row.source_id);dated(row);const status=enumValue(row.status,['OPEN','NEEDS_REVIEW','RESOLVED','DISMISSED','SUPERSEDED']);enumValue(row.severity,['INFO','WARNING','ERROR']);safeText(row.reason,1024);
   const related:unknown=JSON.parse(text(row.related_ids));demand(Array.isArray(related)&&related.length<=32&&new Set(related).size===related.length);for(const id of related)required(events,id);
   if(row.difference_minor!==null){const money=Money.fromDTO({currency:row.currency,minor:row.difference_minor});if(account)demand(account.currency===money.currency);}else demand(row.currency===null);
   if(['OPEN','NEEDS_REVIEW'].includes(status))demand(row.resolution===null);else safeText(row.resolution,1024);continue;
  }
  demand(row.kind==='BALANCE_DISCREPANCY');const account=required(accounts,row.account_id);required(sources,row.source_id);dated(row);
  const status=enumValue(row.status,['OPEN','NEEDS_REVIEW','RESOLVED','DISMISSED','SUPERSEDED']);
  enumValue(row.reason,['MISSING','DISCREPANCY']);demand(row.severity===(row.reason==='MISSING'?'WARNING':'ERROR'));
  const related:unknown=JSON.parse(text(row.related_ids));demand(Array.isArray(related)&&related.length===1);
  const snapshot=required(balances,related[0]);demand(snapshot.accountId===row.account_id&&snapshot.sourceId===row.source_id);
  if(row.reason==='MISSING')demand(row.currency===null&&row.difference_minor===null);
  else demand(row.currency===account.currency&&Money.fromMinor(snapshot.currency,text(row.difference_minor)).minor!==0n);
  if(['OPEN','NEEDS_REVIEW'].includes(status))demand(row.resolution===null);else safeText(row.resolution,1024);
 }
}
