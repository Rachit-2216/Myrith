import type Database from 'better-sqlite3-multiple-ciphers';
import {randomUUID} from 'node:crypto';
import {FinanceError,FINANCE_OPERATIONS,Money,assertFields,assertId,enumValue,scoped,financialDate,safeText,utcInstant,createOwner,createFinancialAccount,createLedgerAccount,validateSourceEvidence,validateSourceIdentity,sourceIdentityKey,validateOwnership,attributeOwnership,validateFinancialPosition,validateBalanceSnapshot,validateValuationSnapshot,validateFxSnapshot,validateEvent,validateFlow,transitionEvent,transitionFinancialAccount,buildFlow,validateJournal,reverseJournal,ledgerBalance,validateAllocation,allocationTransition,allocationSummary,selectBalanceSnapshot,sourceEligible,observationEpoch,aggregatePositions,validateObservationPolicy,compareBalances,matchObservations,validateMatchObservation,matchDecision,type FinanceOperation,type FinanceInputs,type FinancialEvent,type DataClassification,type PositionValue,type BalanceSelectionPolicy} from '@myrith/finance-core';
import {FinanceRepository,type Entities,type EntityKind} from './repository';
type Options={now?:()=>string;failpoint?:(point:'event'|'journal'|'state')=>void};
/** Trusted application boundary: validates domain input, binds scope, and commits
 * each use case with its audit in a single encrypted SQLite transaction. */
export class FinanceService{
 private readonly repo:FinanceRepository;
 private readonly now:()=>string;
 constructor(db:Database.Database,private readonly profileId:string,private readonly classification:DataClassification,private readonly options:Options={}){this.repo=new FinanceRepository(db,profileId);this.now=options.now??(()=>new Date().toISOString());}
 private audit(operation:string,kind:string,id:string,before:unknown,after:unknown){this.repo.audit(randomUUID(),operation,kind,id,this.now(),before,after);}
 private transitionTime(previous:unknown){const prior=utcInstant(previous),now=utcInstant(this.now());if(now<prior)throw new FinanceError('INVALID_INSTANT');return now;}
 private source(id:string){const source=validateSourceEvidence(this.repo.require('source',id),{profileId:this.profileId,classification:this.classification});return source;}
 private acceptedSource(id:string){const s=this.source(id);if(s.status!=='ACCEPTED'||!['USER_CONFIRMED','SOURCE_VERIFIED'].includes(s.verification))throw new FinanceError('INVALID_SOURCE');return s;}
 private put<K extends EntityKind>(kind:K,value:Entities[K]){
  const exists=this.repo.get(kind,value.id);const result=this.repo.insert(kind,value);if(!exists)this.audit('REGISTER',kind,value.id,null,kind==='allocation'?value:{id:value.id});return result;
 }
 execute<K extends FinanceOperation>(operation:K,input:FinanceInputs[K]|unknown):unknown{
  enumValue(operation,FINANCE_OPERATIONS);
  return this.repo.transaction(()=>this.dispatch(operation,input));
 }
 private dispatch(operation:FinanceOperation,input:unknown):unknown{
  switch(operation){
   case 'getStatus':assertFields(input,[]);return {schemaVersion:2,classification:this.classification,counts:this.repo.count()};
   case 'recordSource':{
    const s=validateSourceEvidence(input,{profileId:this.profileId,classification:this.classification});
    if(s.supersedesId!==null){const old=this.source(s.supersedesId);for(const key of ['sourceType','providerRef','accountScope','externalId'] as const)if(old[key]!==s[key])throw new FinanceError('REFERENCE_MISMATCH');if(old.recordedAt>s.recordedAt||old.retrievedAt>s.retrievedAt)throw new FinanceError('INVALID_SOURCE');}
    const result=this.put('source',s);
    if(s.providerRef!==null&&s.accountScope!==null&&s.externalId!==null)this.repo.identity({profileId:this.profileId,provider:s.providerRef,accountScope:s.accountScope,externalId:s.externalId,version:s.sourceVersion,entityKind:'EVIDENCE',targetId:s.id},randomUUID());
    // Supersession is a new immutable observation/link. Retaining the old
    // acceptance preserves historical as-of queries; policy resolves the link.
    return result;
   }
   case 'registerOwner':{const v=createOwner(input);scoped(this.profileId,v.profileId);return this.put('owner',v);}
   case 'registerAccount':{const v=createFinancialAccount(input);scoped(this.profileId,v.profileId);this.source(v.sourceId);return this.put('account',v);}
   case 'registerLedger':{
    assertFields(input,['profileId','id','financialAccountId','class','subtype','currency','label','isPosition','status','createdAt'],['normalSide']);const real=input.financialAccountId===null?undefined:this.repo.require('account',String(input.financialAccountId));
    const v=createLedgerAccount(input,real);scoped(this.profileId,v.profileId);if(v.isPosition&&v.financialAccountId===null)throw new FinanceError('INVALID_RECORD');return this.put('ledger',v);
   }
   case 'registerPosition':{assertFields(input,['profileId','id','accountId','underlyingKey','kind','currency','label','sourceId','status','createdAt']);assertId(input.accountId);assertId(input.sourceId);return this.put('position',validateFinancialPosition(input,this.repo.require('account',input.accountId),this.source(input.sourceId)));}
   case 'setOwnership':{
    assertFields(input,['accountId','ownership']);assertId(input.accountId);if(!Array.isArray(input.ownership)||input.ownership.length>99)throw new FinanceError('INVALID_OWNERSHIP');const account=this.repo.require('account',input.accountId);
    const owners=this.repo.list('owner');const links=input.ownership.map((o:unknown)=>{assertFields(o,['accountId','ownerId','share','role','visibility','recordedAt']);assertId(o.ownerId);return validateOwnership(o,account,this.repo.require('owner',o.ownerId));});
    attributeOwnership(account,Money.fromMinor(account.currency,0n).toDTO(),owners,links);const before=this.repo.ownership(account.id);this.repo.setOwnership(account.id,links);this.audit('OWNERSHIP','account',account.id,before,links);return links;
   }
   case 'changeAccountStatus':{
    assertFields(input,['accountId','status','at']);assertId(input.accountId);const before=this.repo.require('account',input.accountId);const next=transitionFinancialAccount(before,enumValue(input.status,['ACTIVE','ARCHIVED','CLOSED']),utcInstant(input.at));this.repo.replaceAccount(next);this.audit('LIFECYCLE','account',next.id,before,next);return next;
   }
   case 'changeAccountLabel':{
    assertFields(input,['accountId','label','at']);assertId(input.accountId);const before=this.repo.require('account',input.accountId);const at=utcInstant(input.at);if(at<before.updatedAt)throw new FinanceError('INVALID_TRANSITION');const next=createFinancialAccount({...before,label:safeText(input.label,160),updatedAt:at});this.repo.labelAccount(next);this.audit('CHANGE_LABEL','account',next.id,before,next);return next;
   }
   case 'linkSourceIdentity':{
    const identity=validateSourceIdentity(input);scoped(this.profileId,identity.profileId);const kind=enumValue(identity.entityKind,['ACCOUNT','POSITION','EVENT','EVIDENCE']);if(kind==='ACCOUNT')this.repo.require('account',identity.targetId);else if(kind==='POSITION')this.repo.require('position',identity.targetId);else if(kind==='EVENT')this.repo.require('event',identity.targetId);else {const s=this.source(identity.targetId);if(s.providerRef!==identity.provider||s.accountScope!==identity.accountScope||s.externalId!==identity.externalId||s.sourceVersion!==identity.version)throw new FinanceError('REFERENCE_MISMATCH');}
    this.repo.identity(identity,randomUUID());this.audit('LINK_IDENTITY',kind.toLowerCase(),identity.targetId,null,identity);return identity;
   }
   case 'getAcceptedBalance':case 'getSourceFreshness':case 'getAllocationSummary':{
    assertFields(input,['accountId','policy']);assertId(input.accountId);const account=this.repo.require('account',input.accountId);const policy=input.policy as BalanceSelectionPolicy;
    assertFields(policy,['asOf','staleAfterMs','sourcePriority','verification','balanceType']);const selection=selectBalanceSnapshot(account,this.repo.list('balance').filter(b=>b.accountId===account.id),this.repo.list('source'),policy);
    if(operation==='getAcceptedBalance')return selection;
    if(operation==='getAllocationSummary')return {accountId:account.id,...allocationSummary({accountId:account.id,balance:selection.reportedMoney,balanceState:selection.state,allocations:this.repo.allocationsAt(policy.asOf).filter(a=>a.accountId===account.id),asOf:policy.asOf.slice(0,10),currency:account.currency})};
    return {state:selection.state,coverage:selection.coverage,asOf:policy.asOf,snapshotIds:selection.snapshotIds,flags:selection.flags,sources:selection.sourceIds.map(id=>{const source=this.source(id);const snapshot=this.repo.list('balance').find(b=>selection.snapshotIds.includes(b.id)&&b.sourceId===id);return {sourceId:id,type:source.sourceType,verification:source.verification,reportedAsOf:snapshot?.reportedAsOf??null,retrievedAt:source.retrievedAt,ageMs:snapshot?observationEpoch(policy.asOf)-observationEpoch(snapshot.reportedAsOf):null};})};
   }
   case 'getAccountHistory':{
    assertFields(input,['accountId','from','to','limit','afterId']);assertId(input.accountId);this.repo.require('account',input.accountId);const from=financialDate(input.from),to=financialDate(input.to);if(from>to||!Number.isInteger(input.limit)||Number(input.limit)<1||Number(input.limit)>200)throw new FinanceError('INVALID_RECORD');if(input.afterId!==null)assertId(input.afterId);return this.repo.accountHistory(input.accountId,from,to,Number(input.limit),input.afterId as string|null);
   }
   case 'getBalanceHistory':{
    assertFields(input,['accountId','balanceType','from','to','limit','afterId']);assertId(input.accountId);this.repo.require('account',input.accountId);const type=enumValue(input.balanceType,['CURRENT_REPORTED','STATEMENT_CLOSING','AVAILABLE','BOOK','OUTSTANDING_LIABILITY','MINIMUM_DUE','BROKER_CASH','PORTFOLIO_TOTAL']);const from=financialDate(input.from),to=financialDate(input.to);if(from>to||!Number.isInteger(input.limit)||Number(input.limit)<1||Number(input.limit)>200)throw new FinanceError('INVALID_RECORD');if(input.afterId!==null)assertId(input.afterId);return this.repo.balanceHistory(input.accountId,type,from,to,Number(input.limit),input.afterId as string|null);
   }
   case 'recordIssue':{
    assertFields(input,['id','kind','accountId','eventIds','sourceId','difference','severity','reason','createdAt']);assertId(input.id);const kind=enumValue(input.kind,['DUPLICATE_TRANSACTION','TRANSFER_MATCH','CARD_PAYMENT_MATCH','LOAN_PAYMENT_SPLIT','REFUND_LINK','SOURCE_CONFLICT','OWNERSHIP_UNKNOWN','FX_MISSING']);if(input.accountId!==null){assertId(input.accountId);this.repo.require('account',input.accountId);}if(input.sourceId!==null){assertId(input.sourceId);this.source(input.sourceId);}if(!Array.isArray(input.eventIds)||input.eventIds.length>32||new Set(input.eventIds).size!==input.eventIds.length)throw new FinanceError('INVALID_RECORD');for(const id of input.eventIds){assertId(id);this.repo.require('event',id);}const difference=input.difference===null?null:Money.fromDTO(input.difference).toDTO();if(difference!==null&&input.accountId!==null&&this.repo.require('account',input.accountId).currency!==difference.currency)throw new FinanceError('CURRENCY_MISMATCH');const value={id:input.id,kind,accountId:input.accountId as string|null,eventIds:input.eventIds as string[],sourceId:input.sourceId as string|null,difference,severity:enumValue(input.severity,['INFO','WARNING','ERROR']),reason:safeText(input.reason,1024),createdAt:utcInstant(input.createdAt)};if(value.createdAt>utcInstant(this.now()))throw new FinanceError('INVALID_INSTANT');if(this.repo.issue(value.id))throw new FinanceError('DUPLICATE_ID');this.repo.recordIssue(value);this.audit('RECORD_ISSUE','issue',value.id,null,{kind,status:'NEEDS_REVIEW'});return {id:value.id,status:'NEEDS_REVIEW'};
   }
   case 'getOwnedTotals':{
    assertFields(input,['policy','balanceType','targetCurrency']);assertFields(input.policy,['asOf','staleAfterMs','sourcePriority','verification','representationPriority','coverageChoice']);const policy=input.policy as FinanceInputs['getOwnedTotals']['policy'];validateObservationPolicy(policy);
    const accounts=this.repo.list('account'),positions=this.repo.list('position'),sources=this.repo.list('source'),values:PositionValue[]=[];
    for(const account of accounts){
     const balanceType=input.balanceType==='ACCOUNT_DEFAULT'?(account.financialClass==='LIABILITY'?'OUTSTANDING_LIABILITY':account.kind==='INVESTMENT'?'PORTFOLIO_TOTAL':account.kind==='BROKERAGE_CASH'?'BROKER_CASH':'CURRENT_REPORTED'):input.balanceType as BalanceSelectionPolicy['balanceType'];
     const selection=selectBalanceSnapshot(account,this.repo.list('balance').filter(b=>b.accountId===account.id),sources,{asOf:policy.asOf,staleAfterMs:policy.staleAfterMs,sourcePriority:policy.sourcePriority,verification:policy.verification,balanceType});
     const position=positions.find(p=>p.accountId===account.id&&['CASH','DEPOSIT','LIABILITY'].includes(p.kind))??(balanceType==='PORTFOLIO_TOTAL'?positions.find(p=>p.accountId===account.id):undefined);
     if(position)for(const id of selection.snapshotIds){const s=this.repo.require('balance',id);values.push({profileId:this.profileId,id:`balance:${s.id}`,positionId:position.id,amount:s.reportedMoney,sourceId:s.sourceId,reportedAsOf:s.reportedAsOf,recordedAt:s.recordedAt,acceptance:s.acceptance,coverage:s.coverage,representation:s.balanceType==='PORTFOLIO_TOTAL'?'PORTFOLIO_TOTAL':'ACCOUNT_SNAPSHOT'});}
    }
    const valuations=this.repo.list('valuation');const superseded=new Set<string>();
    for(const v of valuations){const s=this.source(v.sourceId);if(v.acceptance==='ACCEPTED'&&v.recordedAt<=policy.asOf&&observationEpoch(v.reportedAsOf)<=observationEpoch(policy.asOf)&&sourceEligible(s,policy)){let previous=v.supersedesId;while(previous!==null){superseded.add(previous);previous=valuations.find(old=>old.id===previous)?.supersedesId??null;}}}
    for(const v of valuations.filter(v=>!superseded.has(v.id)))values.push({profileId:this.profileId,id:`valuation:${v.id}`,positionId:v.positionId,amount:v.amount,sourceId:v.sourceId,reportedAsOf:v.reportedAsOf,recordedAt:v.recordedAt,acceptance:v.acceptance,coverage:v.coverage,representation:'VALUATION'});
    const ownership=accounts.flatMap(a=>this.repo.ownershipAt(a.id,policy.asOf));
    return aggregatePositions({profileId:this.profileId,classification:this.classification,accounts,positions,values,sources,policy,owners:this.repo.list('owner'),ownership,fxRates:this.repo.list('fx'),...(input.targetCurrency===null?{}:{targetCurrency:input.targetCurrency as FinanceInputs['getOwnedTotals']['targetCurrency']&string})});
   }
   case 'getReconciliation':{
    assertFields(input,['status','limit']);if(input.status!==null)enumValue(input.status,['OPEN','NEEDS_REVIEW','RESOLVED','DISMISSED','SUPERSEDED']);if(!Number.isInteger(input.limit)||Number(input.limit)<1||Number(input.limit)>200)throw new FinanceError('INVALID_RECORD');return this.repo.issues(input.status as string|null,Number(input.limit));
   }
   case 'recordBalance':{
    assertFields(input,['profileId','id','accountId','balanceType','currency','reportedMoney','sourceId','reportedAsOf','recordedAt','acceptance','coverage','supersedesId']);assertId(input.accountId);assertId(input.sourceId);const v=validateBalanceSnapshot(input,this.repo.require('account',input.accountId),this.source(input.sourceId));
    if(v.supersedesId!==null){const old=this.repo.require('balance',v.supersedesId);if(old.accountId!==v.accountId||old.balanceType!==v.balanceType||old.currency!==v.currency||observationEpoch(old.reportedAsOf)>observationEpoch(v.reportedAsOf)||old.recordedAt>v.recordedAt)throw new FinanceError('REFERENCE_MISMATCH');}return this.put('balance',v);
   }
   case 'recordValuation':{
    assertFields(input,['profileId','id','positionId','amount','quantity','unitPrice','sourceId','reportedAsOf','recordedAt','acceptance','coverage','supersedesId']);assertId(input.positionId);assertId(input.sourceId);const v=validateValuationSnapshot(input,this.repo.require('position',input.positionId),this.source(input.sourceId));
    if(v.supersedesId!==null){const old=this.repo.require('valuation',v.supersedesId);if(old.positionId!==v.positionId||observationEpoch(old.reportedAsOf)>observationEpoch(v.reportedAsOf)||old.recordedAt>v.recordedAt)throw new FinanceError('REFERENCE_MISMATCH');}return this.put('valuation',v);
   }
   case 'recordFx':{assertFields(input,['profileId','id','base','quote','rate','sourceId','effectiveAt','retrievedAt','verification']);assertId(input.sourceId);return this.put('fx',validateFxSnapshot(input,this.source(input.sourceId)));}
   case 'createEvent':return this.createEvent(input);
   case 'transitionEvent':{
    assertFields(input,['eventId','status']);assertId(input.eventId);const before=this.repo.require('event',input.eventId);const status=enumValue(input.status,['PROPOSED','ACCEPTED','REJECTED','DISPUTED']);
    if(this.repo.journal(before.id)&&status!=='DISPUTED')throw new FinanceError('INVALID_TRANSITION');
    const next=transitionEvent(before,status);if(status==='ACCEPTED')this.plan(next);this.repo.eventState(next.id,status);this.audit('EVENT_STATE','event',next.id,{status:before.status},{status:next.status});return next;
   }
   case 'postEvent':assertFields(input,['eventId']);assertId(input.eventId);return this.post(input.eventId);
   case 'reverseEvent':return this.reverse(input);
   case 'correctEvent':{
    assertFields(input,['reversal','replacement']);assertFields(input.reversal,['eventId','id','sourceId','effectiveDate','description']);assertFields(input.replacement,['event','identity']);assertFields(input.replacement.event,['profileId','id','type','status','effectiveDate','settlementDate','recordedAt','description','payload','warnings','sourceIds','reversesEventId','correctsEventId','classification']);
    const originalId=input.reversal.eventId;assertId(originalId);if(input.replacement.event.correctsEventId!==originalId)throw new FinanceError('REFERENCE_MISMATCH');
    const reversed=this.reverse(input.reversal);const replacement=this.createEvent(input.replacement,true);this.dispatch('transitionEvent',{eventId:replacement.id,status:'PROPOSED'});this.dispatch('transitionEvent',{eventId:replacement.id,status:'ACCEPTED'});const posted=this.post(replacement.id);return {reversed,replacement:posted};
   }
   case 'recordAllocation':{
    const a=validateAllocation(input);scoped(this.profileId,a.profileId);const account=this.repo.require('account',a.accountId);if(account.currency!==a.amount.currency)throw new FinanceError('CURRENCY_MISMATCH');if(account.financialClass!=='ASSET'||account.status!=='ACTIVE')throw new FinanceError('INVALID_ALLOCATION');if(a.ownerId!==null)this.repo.require('owner',a.ownerId);if(!['PLANNED','EARMARKED','COMMITTED'].includes(a.status)||a.paymentEventId!==null)throw new FinanceError('INVALID_TRANSITION');return this.put('allocation',a);
   }
   case 'transitionAllocation':{
    assertFields(input,['allocationId','status','paymentEventId','at']);assertId(input.allocationId);const before=this.repo.require('allocation',input.allocationId);const status=enumValue(input.status,['PLANNED','EARMARKED','COMMITTED','PAID','RECONCILED','RELEASED']);if(input.paymentEventId!==null){assertId(input.paymentEventId);const event=this.repo.require('event',input.paymentEventId);if(event.status!=='POSTED'||!this.repo.journal(event.id))throw new FinanceError('REFERENCE_MISMATCH');}
    if(!['PAID','RECONCILED'].includes(status)&&input.paymentEventId!==null)throw new FinanceError('INVALID_TRANSITION');
    if(input.paymentEventId!==null){
     const event=this.repo.require('event',input.paymentEventId as string);const journal=this.repo.journal(event.id)!;
     const ids=new Set(this.repo.list('ledger').filter(l=>l.financialAccountId===before.accountId&&l.isPosition).map(l=>l.id));
     const outflow=journal.postings.filter(p=>ids.has(p.ledgerAccountId)).reduce((n,p)=>n+(p.side==='CREDIT'?1n:-1n)*BigInt(p.amount.minor),0n);
     const allocated=this.repo.list('allocation').filter(a=>a.id!==before.id&&a.paymentEventId===event.id&&['PAID','RECONCILED'].includes(a.status)).reduce((n,a)=>n+BigInt(a.amount.minor),BigInt(before.amount.minor));
     if(outflow<=0n||allocated>outflow)throw new FinanceError('REFERENCE_MISMATCH');
    }
    const next=allocationTransition(before,status,utcInstant(input.at),input.paymentEventId as string|null);this.repo.replaceAllocation(next);this.audit('ALLOCATION_STATE','allocation',next.id,before,next);return next;
   }
   case 'getBalances':assertFields(input,['asOf']);return this.balances(financialDate(input.asOf));
   case 'getHistory':{
    assertFields(input,['from','to','limit','afterId']);const from=financialDate(input.from),to=financialDate(input.to);if(from>to||!Number.isInteger(input.limit)||Number(input.limit)<1||Number(input.limit)>200)throw new FinanceError('INVALID_RECORD');if(input.afterId!==null)assertId(input.afterId);return this.repo.history(from,to,Number(input.limit),input.afterId as string|null);
   }
   case 'getEvent':assertFields(input,['eventId']);assertId(input.eventId);return {event:this.repo.require('event',input.eventId),journal:this.repo.journal(input.eventId)??null};
   case 'getAccount':assertFields(input,['accountId']);assertId(input.accountId);return {account:this.repo.require('account',input.accountId),ownership:this.repo.ownership(input.accountId),snapshots:this.repo.list('balance').filter(s=>s.accountId===input.accountId).slice(0,200)};
   case 'reconcileBalance':{
    assertFields(input,['id','accountId','snapshotId','asOf']);assertId(input.id);assertId(input.accountId);assertId(input.snapshotId);const asOf=financialDate(input.asOf);const snapshot=this.repo.require('balance',input.snapshotId);if(snapshot.accountId!==input.accountId)throw new FinanceError('REFERENCE_MISMATCH');
    if(snapshot.reportedAsOf.slice(0,10)!==asOf||snapshot.acceptance!=='ACCEPTED'||snapshot.coverage!=='FULL'||['AVAILABLE','MINIMUM_DUE','PORTFOLIO_TOTAL'].includes(snapshot.balanceType))throw new FinanceError('INVALID_RECORD');this.acceptedSource(snapshot.sourceId);
    const real=this.repo.require('account',input.accountId);if((real.financialClass==='LIABILITY')!==(snapshot.balanceType==='OUTSTANDING_LIABILITY'))throw new FinanceError('INVALID_RECORD');
    const ledger=this.repo.list('ledger').find(l=>l.financialAccountId===input.accountId&&l.isPosition);const comparison=compareBalances(snapshot.reportedMoney,ledger?ledgerBalance(ledger,this.repo.postings(asOf)).toDTO():null);
    if(comparison.state!=='MATCHED'){if(this.repo.issue(input.id))throw new FinanceError('DUPLICATE_ID');this.repo.insertIssue(input.id,input.accountId,snapshot.id,comparison.difference?.currency??null,comparison.difference?.minor??null,snapshot.sourceId,comparison.state,this.now());this.audit('RECONCILE_BALANCE','issue',input.id,null,comparison);}return comparison;
   }
   case 'proposeMatch':{
    assertFields(input,['id','left','right','kind']);assertId(input.id);const left=validateMatchObservation(input.left),right=validateMatchObservation(input.right);this.source(left.sourceId);this.source(right.sourceId);const kind=enumValue(input.kind,['DUPLICATE','TRANSFER','CARD_PAYMENT','LOAN_PAYMENT','REFUND']);const proposal=matchObservations(left,right);
    if(this.repo.candidate(input.id))throw new FinanceError('DUPLICATE_ID');this.repo.insertCandidate(input.id,left.sourceId,right.sourceId,kind,proposal.status,proposal.confidence,proposal.reasons,this.now());this.audit('PROPOSE_MATCH','candidate',input.id,null,{left,right,kind,...proposal});return {id:input.id,...proposal};
   }
   case 'decideMatch':{
    assertFields(input,['id','status','reason']);assertId(input.id);const old=this.repo.candidate(input.id);if(!old)throw new FinanceError('REFERENCE_MISMATCH');const status=enumValue(input.status,['MATCHED','REJECTED_MATCH','NEEDS_REVIEW','CONFLICT','SUPERSEDED']);matchDecision(old.status as Parameters<typeof matchDecision>[0],status);const reason=safeText(input.reason,1024);this.repo.candidateState(input.id,status,this.transitionTime(old.updated_at));this.audit('DECIDE_MATCH','candidate',input.id,old,{status,reason});return {id:input.id,status};
   }
   case 'resolveIssue':{
    assertFields(input,['id','status','reason']);assertId(input.id);const before=this.repo.issue(input.id);if(!before||!['OPEN','NEEDS_REVIEW'].includes(String(before.status)))throw new FinanceError('INVALID_TRANSITION');const status=enumValue(input.status,['RESOLVED','DISMISSED','SUPERSEDED']);const reason=safeText(input.reason,1024);this.repo.issueState(input.id,status,reason,this.transitionTime(before.updated_at));this.audit('RESOLVE_ISSUE','issue',input.id,before,{status,reason});return {id:input.id,status};
   }
   case 'registerLiability':{
    assertFields(input,['id','accountId','kind','sourceId','createdAt']);assertId(input.id);assertId(input.accountId);assertId(input.sourceId);const account=this.repo.require('account',input.accountId);if(account.financialClass!=='LIABILITY')throw new FinanceError('INVALID_RECORD');const kind=enumValue(input.kind,['CREDIT_CARD','PERSONAL_LOAN','CAR_LOAN','EDUCATION_LOAN','OTHER']);if((kind==='CREDIT_CARD')!==(account.kind==='CREDIT_CARD'))throw new FinanceError('INVALID_RECORD');this.source(input.sourceId);if(this.repo.liability(input.id))throw new FinanceError('DUPLICATE_ID');this.repo.insertLiability(input.id,account.id,account.currency,kind,input.sourceId,utcInstant(input.createdAt));this.audit('REGISTER','liability',input.id,null,input);return input;
   }
   case 'recordLiabilityPayment':{
    assertFields(input,['id','eventId','liabilityId','sourceId','settlementStatus','createdAt']);for(const key of ['id','eventId','liabilityId','sourceId'] as const)assertId(input[key]);this.source(input.sourceId as string);const event=this.repo.require('event',input.eventId as string);const liability=this.repo.liability(input.liabilityId as string);if(!liability)throw new FinanceError('REFERENCE_MISMATCH');const flow=validateFlow(event.payload);if(flow.type!=='CARD_PAYMENT'&&flow.type!=='LOAN_PAYMENT')throw new FinanceError('INVALID_RECORD');const ledger=this.repo.require('ledger',flow.to);if(ledger.financialAccountId!==liability.account_id)throw new FinanceError('REFERENCE_MISMATCH');const status=enumValue(input.settlementStatus,['OBSERVED','PENDING_MATCH','MATCHED','CONFIRMED','REVERSED','DISPUTED']);if(['MATCHED','CONFIRMED'].includes(status)&&(event.status!=='POSTED'||!this.repo.journal(event.id)))throw new FinanceError('INVALID_TRANSITION');
    if(status==='REVERSED'&&event.status!=='REVERSED')throw new FinanceError('INVALID_TRANSITION');if(this.repo.payment(input.id as string))throw new FinanceError('DUPLICATE_ID');this.repo.insertPayment({id:input.id as string,eventId:event.id,liabilityId:input.liabilityId as string,currency:flow.amount.currency,total:flow.amount.minor,principal:flow.type==='LOAN_PAYMENT'?flow.principal?.minor??null:flow.amount.minor,interest:flow.type==='LOAN_PAYMENT'?flow.interest?.minor??null:'0',fees:flow.type==='LOAN_PAYMENT'?flow.fees?.minor??null:'0',status,sourceId:input.sourceId as string,at:utcInstant(input.createdAt)});this.audit('REGISTER','liability-payment',input.id as string,null,input);return input;
   }
  }
 }
 private createEvent(input:unknown,correction=false):FinancialEvent{
  assertFields(input,['event','identity']);const event=validateEvent(input.event);scoped(this.profileId,event.profileId);if(event.classification!==this.classification)throw new FinanceError('CLASSIFICATION_MISMATCH');if(event.status!=='DRAFT'||event.type==='REVERSAL'||event.reversesEventId!==null)throw new FinanceError('INVALID_TRANSITION');
  for(const id of event.sourceIds)this.source(id);if(event.correctsEventId!==null){if(!correction||this.repo.require('event',event.correctsEventId).status!=='REVERSED')throw new FinanceError('INVALID_TRANSITION');}
  const plan=buildFlow(event.payload,{profileId:this.profileId,accounts:this.repo.list('ledger'),journalId:randomUUID(),eventId:event.id,at:event.recordedAt});const value=validateEvent({...event,warnings:plan.warnings,sourceIds:[...event.sourceIds].sort()});const result=this.put('event',value) as FinancialEvent;
  if(input.identity!==null){const identity=validateSourceIdentity(input.identity);scoped(this.profileId,identity.profileId);if(identity.entityKind!=='EVENT'||identity.targetId!==event.id)throw new FinanceError('REFERENCE_MISMATCH');sourceIdentityKey(identity);this.repo.identity(identity,randomUUID());}
  this.options.failpoint?.('event');return result;
 }
 private plan(event:FinancialEvent){
  if(event.type==='REVERSAL')throw new FinanceError('INVALID_TRANSITION');for(const id of event.sourceIds)this.acceptedSource(id);
  const accounts=this.repo.list('ledger');const flow=validateFlow(event.payload);
  if(['TRANSFER','CARD_PAYMENT','LOAN_PAYMENT','INVESTMENT_FUNDING','INVESTMENT_REDEMPTION','FX'].includes(flow.type)&&event.settlementDate===null)throw new FinanceError('INCOMPLETE_EVENT');
  if(flow.type==='CARD_PAYMENT'||flow.type==='LOAN_PAYMENT'){
   const target=this.repo.require('ledger',flow.to);const real=target.financialAccountId===null?null:this.repo.require('account',target.financialAccountId);
   if(!real||!target.isPosition||(flow.type==='CARD_PAYMENT'?real.kind!=='CREDIT_CARD':!['LOAN','OTHER_LIABILITY'].includes(real.kind)))throw new FinanceError('REFERENCE_MISMATCH');
  }
  for(const account of accounts.filter(l=>l.financialAccountId!==null)){const real=this.repo.require('account',account.financialAccountId!);if(real.status!=='ACTIVE'&&JSON.stringify(flow).includes(`"${account.id}"`))throw new FinanceError('INVALID_RECORD');}
  if(flow.type==='FX'){
   if(event.settlementDate===null||flow.settlementDate!==event.settlementDate||flow.quoteDate>flow.settlementDate)throw new FinanceError('INVALID_RECORD');const source=this.acceptedSource(flow.quoteSourceId);if(!event.sourceIds.includes(source.id))throw new FinanceError('INVALID_SOURCE');
  }
  if(flow.type==='REFUND'){
   const original=this.repo.require('event',flow.originalEventId);if(original.type!=='PURCHASE'||!this.repo.journal(original.id)||original.status==='REVERSED')throw new FinanceError('REFERENCE_MISMATCH');const purchase=validateFlow(original.payload);if(purchase.type!=='PURCHASE'||purchase.category!==flow.category||flow.amount.currency!==purchase.amount.currency)throw new FinanceError('REFERENCE_MISMATCH');
   const refunds=this.repo.list('event').filter(e=>e.id!==event.id&&(e.status==='POSTED'||e.status==='DISPUTED')&&e.type==='REFUND'&&this.repo.journal(e.id)!==undefined).map(e=>validateFlow(e.payload)).filter(f=>f.type==='REFUND'&&f.originalEventId===original.id);
   const total=refunds.reduce((n,f)=>n+('amount' in f?Money.fromDTO(f.amount).minor:0n),Money.fromDTO(flow.amount).minor);if(total>Money.fromDTO(purchase.amount).minor)throw new FinanceError('REFUND_REVIEW_REQUIRED');
  }
  const plan=buildFlow(flow,{profileId:this.profileId,accounts,journalId:randomUUID(),eventId:event.id,at:this.now()});if(!plan.journal)throw new FinanceError('INCOMPLETE_EVENT');return plan.journal;
 }
 private post(id:string){
  const event=this.repo.require('event',id);const existing=this.repo.journal(id);if(existing){if(event.status==='POSTED')return {event,journal:existing};throw new FinanceError('INVALID_TRANSITION');}
  if(event.status!=='ACCEPTED')throw new FinanceError('INVALID_TRANSITION');const journal=this.plan(event);this.repo.insertJournal(journal);this.options.failpoint?.('journal');const next=transitionEvent(event,'POSTED');this.repo.eventState(id,'POSTED');this.options.failpoint?.('state');this.audit('POST','event',id,{status:event.status},{status:next.status});return {event:next,journal};
 }
 private reverse(input:unknown){
  assertFields(input,['eventId','id','sourceId','effectiveDate','description']);assertId(input.eventId);assertId(input.id);assertId(input.sourceId);const original=this.repo.require('event',input.eventId);if(!['POSTED','DISPUTED'].includes(original.status)||original.type==='REVERSAL')throw new FinanceError('INVALID_TRANSITION');const originalJournal=this.repo.journal(original.id);if(!originalJournal)throw new FinanceError('INVALID_TRANSITION');this.acceptedSource(input.sourceId);
  const effectiveDate=financialDate(input.effectiveDate);if(effectiveDate<original.effectiveDate)throw new FinanceError('INVALID_DATE');
  const event=validateEvent({profileId:this.profileId,id:input.id,type:'REVERSAL',status:'POSTED',effectiveDate,settlementDate:effectiveDate,recordedAt:this.now(),description:safeText(input.description,1024),payload:{type:'REVERSAL',originalEventId:original.id},warnings:[],sourceIds:[input.sourceId],reversesEventId:original.id,correctsEventId:null,classification:this.classification});
  this.repo.insert('event',event);const journal=validateJournal(reverseJournal(originalJournal,{journalId:randomUUID(),eventId:event.id,at:this.now()}),this.repo.list('ledger'));this.repo.insertJournal(journal);this.options.failpoint?.('journal');this.repo.eventState(original.id,'REVERSED');for(const payment of this.repo.reversePayments(original.id))this.audit('PAYMENT_REVERSED','liability-payment',String(payment.id),payment,{...payment,settlement_status:'REVERSED'});for(const allocation of this.repo.list('allocation').filter(a=>a.paymentEventId===original.id)){const reinstated=validateAllocation({...allocation,status:'EARMARKED',paymentEventId:null,updatedAt:this.now()});this.repo.replaceAllocation(reinstated);this.audit('PAYMENT_REVERSED','allocation',allocation.id,allocation,reinstated);}this.audit('REVERSE','event',original.id,original,{reversalId:event.id});return {event,journal};
 }
 private balances(asOf:string){
  const postings=this.repo.postings(asOf);const accounts=this.repo.list('account');const ledgers=this.repo.list('ledger');const allocations=this.repo.allocationsAt(asOf+'T23:59:59.999Z');
  const balances=ledgers.map(l=>({ledgerAccountId:l.id,financialAccountId:l.financialAccountId,class:l.class,isPosition:l.isPosition,amount:ledgerBalance(l,postings).toDTO()}));
  const byCurrency=new Map<string,{assets:bigint;liabilities:bigint;income:bigint;expense:bigint}>();
  for(const b of balances){const sum=byCurrency.get(b.amount.currency)??{assets:0n,liabilities:0n,income:0n,expense:0n};const n=BigInt(b.amount.minor);if(b.isPosition){if(b.class==='ASSET')sum.assets+=n;if(b.class==='LIABILITY')sum.liabilities+=n;}if(b.class==='INCOME')sum.income+=n;if(b.class==='EXPENSE')sum.expense+=n;byCurrency.set(b.amount.currency,sum);}
  return {basis:'DERIVED_LEDGER' as const,asOf,classification:this.classification,balances,totals:[...byCurrency].map(([currency,s])=>({currency,assets:s.assets.toString(),liabilities:s.liabilities.toString(),netWorth:(s.assets-s.liabilities).toString(),income:s.income.toString(),netExpense:s.expense.toString()})),allocations:accounts.filter(a=>a.financialClass==='ASSET').map(a=>{const b=balances.find(b=>b.financialAccountId===a.id&&b.isPosition);return {accountId:a.id,...allocationSummary({accountId:a.id,balance:b?.amount??null,balanceState:b?'KNOWN':'MISSING',allocations:allocations.filter(v=>v.accountId===a.id),asOf,currency:a.currency})};})};
 }
}
