import {FinanceError} from './errors';
import {convertMoney,getCurrency,Money,Price,Quantity,Rate} from './money';
import type {CurrencyCode,MoneyDTO,RoundingMode} from './money';
import type {BalanceSnapshot,BalanceType,Coverage,FinancialAccount,FinancialPosition,FxSnapshot,SourceEvidence,SourceType,ValuationSnapshot,Verification} from './models';
import {createFinancialAccount} from './accounts';
import {ACCEPTANCES,COVERAGES,SOURCE_TYPES,validateSourceEvidence,VERIFICATIONS} from './provenance';
import {assertFields,assertId,enumValue,financialDate,nullableId,scoped,uniqueIds,utcInstant} from './validation';
const BALANCE_TYPES=['CURRENT_REPORTED','STATEMENT_CLOSING','AVAILABLE','BOOK','OUTSTANDING_LIABILITY','MINIMUM_DUE','BROKER_CASH','PORTFOLIO_TOTAL'] as const;
/** Date-only observations retain their date; evaluation uses UTC start of that date. */
export function observationTime(value:unknown):string{return typeof value==='string'&&value.length===10?financialDate(value):utcInstant(value);}
export function observationEpoch(value:string):number{return new Date(value.length===10?`${value}T00:00:00.000Z`:value).getTime();}
function checkedSource(source:SourceEvidence,profileId:string,sourceId:string):SourceEvidence{
  const valid=validateSourceEvidence(source,{profileId,classification:source.classification});if(valid.id!==sourceId)throw new FinanceError('REFERENCE_MISMATCH');return valid;
}
function observationFields(value:Record<string,unknown>,profileId:string,source:SourceEvidence){assertId(value.profileId);assertId(value.id);assertId(value.sourceId);scoped(profileId,value.profileId);checkedSource(source,value.profileId,value.sourceId);const supersedesId=nullableId(value.supersedesId);if(supersedesId===value.id)throw new FinanceError('INVALID_RECORD');return {profileId:value.profileId,id:value.id,sourceId:value.sourceId,reportedAsOf:observationTime(value.reportedAsOf),recordedAt:utcInstant(value.recordedAt),acceptance:enumValue(value.acceptance,ACCEPTANCES),coverage:enumValue(value.coverage,COVERAGES),supersedesId};}
export function validateBalanceSnapshot(value:unknown,account:FinancialAccount,source:SourceEvidence):BalanceSnapshot{
  assertFields(value,['profileId','id','accountId','balanceType','currency','reportedMoney','sourceId','reportedAsOf','recordedAt','acceptance','coverage','supersedesId']);const real=createFinancialAccount(account);assertId(value.accountId);if(value.accountId!==real.id)throw new FinanceError('REFERENCE_MISMATCH');
  const currency=getCurrency(value.currency).code;const reportedMoney=value.reportedMoney===null?null:Money.fromDTO(value.reportedMoney).toDTO();if(currency!==real.currency||(reportedMoney!==null&&reportedMoney.currency!==currency))throw new FinanceError('CURRENCY_MISMATCH');
  return Object.freeze({...observationFields(value,real.profileId,source),accountId:value.accountId,balanceType:enumValue(value.balanceType,BALANCE_TYPES),currency,reportedMoney});
}
export function validateValuationSnapshot(value:unknown,position:FinancialPosition,source:SourceEvidence):ValuationSnapshot{
  assertFields(value,['profileId','id','positionId','amount','quantity','unitPrice','sourceId','reportedAsOf','recordedAt','acceptance','coverage','supersedesId']);assertId(position.id);assertId(position.profileId);assertId(value.positionId);if(value.positionId!==position.id)throw new FinanceError('REFERENCE_MISMATCH');
  const amount=value.amount===null?null:Money.fromDTO(value.amount).toDTO();if(amount!==null&&amount.currency!==position.currency)throw new FinanceError('CURRENCY_MISMATCH');
  let quantity:string|null=null;if(value.quantity!==null){if(typeof value.quantity!=='string')throw new FinanceError('INVALID_DECIMAL');quantity=Quantity.parse(value.quantity).value;if(quantity!==value.quantity)throw new FinanceError('INVALID_DECIMAL');}
  let unitPrice:ValuationSnapshot['unitPrice']=null;if(value.unitPrice!==null){assertFields(value.unitPrice,['currency','value']);const currency=getCurrency(value.unitPrice.currency).code;if(currency!==position.currency)throw new FinanceError('CURRENCY_MISMATCH');if(typeof value.unitPrice.value!=='string')throw new FinanceError('INVALID_DECIMAL');const price=Price.parse(currency,value.unitPrice.value);if(price.value!==value.unitPrice.value)throw new FinanceError('INVALID_DECIMAL');unitPrice=Object.freeze({currency,value:price.value});}
  return Object.freeze({...observationFields(value,position.profileId,source),positionId:value.positionId,amount,quantity,unitPrice});
}
export type ObservationPolicy=Readonly<{asOf:string;staleAfterMs:number;sourcePriority:readonly SourceType[];verification:readonly Verification[]}>;
export type BalanceSelectionPolicy=ObservationPolicy&Readonly<{balanceType:BalanceType}>;
export type ObservationState='KNOWN'|'MISSING'|'STALE'|'CONFLICT';
export type ObservationSelection=Readonly<{state:ObservationState;reportedMoney:MoneyDTO|null;coverage:Coverage;snapshotIds:readonly string[];sourceIds:readonly string[];flags:readonly string[]}>;
export function validateObservationPolicy(policy:ObservationPolicy):void{
  utcInstant(policy.asOf);if(!Number.isSafeInteger(policy.staleAfterMs)||policy.staleAfterMs<0||!Array.isArray(policy.sourcePriority)||policy.sourcePriority.length===0||new Set(policy.sourcePriority).size!==policy.sourcePriority.length||!Array.isArray(policy.verification)||policy.verification.length===0||new Set(policy.verification).size!==policy.verification.length)throw new FinanceError('INVALID_POLICY');
  for(const type of policy.sourcePriority)enumValue(type,SOURCE_TYPES);for(const v of policy.verification){enumValue(v,VERIFICATIONS);if(v==='UNVERIFIED'||v==='REJECTED')throw new FinanceError('INVALID_POLICY');}
}
export function sourceEligible(source:SourceEvidence,policy:ObservationPolicy,sources?:ReadonlyMap<string,SourceEvidence>):boolean{
 const eligible=(s:SourceEvidence)=>s.status==='ACCEPTED'&&policy.verification.includes(s.verification)&&policy.sourcePriority.includes(s.sourceType)&&s.recordedAt<=policy.asOf&&s.retrievedAt<=policy.asOf;
 // A revised document alone does not supply a replacement monetary observation.
 // Snapshot/valuation lineage resolves supersession in that balance context.
 if(sources&&!sources.has(source.id))return false;
 return eligible(source);
}
/** Validate links over the complete, already validated source collection before selecting evidence. */
export function validateSourceSupersession(sources:ReadonlyMap<string,SourceEvidence>):void{
  for(const source of sources.values()){
    const path=new Set<string>();let current=source;
    while(current.supersedesId!==null){
      if(path.has(current.id))throw new FinanceError('INVALID_SOURCE');path.add(current.id);
      const previous=sources.get(current.supersedesId);if(!previous)throw new FinanceError('REFERENCE_MISMATCH');
      if(previous.profileId!==current.profileId||previous.classification!==current.classification||previous.sourceType!==current.sourceType||previous.providerRef!==current.providerRef||previous.accountScope!==current.accountScope||previous.externalId!==current.externalId||previous.recordedAt>current.recordedAt||previous.retrievedAt>current.retrievedAt)throw new FinanceError('INVALID_SOURCE');
      current=previous;
    }
  }
}
export function selectBalanceSnapshot(account:FinancialAccount,snapshots:readonly BalanceSnapshot[],sources:readonly SourceEvidence[],policy:BalanceSelectionPolicy):ObservationSelection{
  validateObservationPolicy(policy);enumValue(policy.balanceType,BALANCE_TYPES);uniqueIds(snapshots);uniqueIds(sources);const real=createFinancialAccount(account);
  const bySource=new Map(sources.map(s=>{const source=validateSourceEvidence(s,{profileId:real.profileId,classification:s.classification});return [s.id,source];}));
  validateSourceSupersession(bySource);
  const valid=snapshots.map(s=>{const source=bySource.get(s.sourceId);if(!source)throw new FinanceError('REFERENCE_MISMATCH');return validateBalanceSnapshot(s,real,source);});
  const byId=new Map(valid.map(s=>[s.id,s]));
  for(const snapshot of valid){
    const path=new Set<string>();let current=snapshot;
    while(current.supersedesId!==null){
      if(path.has(current.id))throw new FinanceError('INVALID_RECORD');path.add(current.id);
      const previous=byId.get(current.supersedesId);if(!previous)throw new FinanceError('REFERENCE_MISMATCH');
      if(previous.balanceType!==current.balanceType||previous.currency!==current.currency||previous.accountId!==current.accountId||observationEpoch(previous.reportedAsOf)>observationEpoch(current.reportedAsOf)||previous.recordedAt>current.recordedAt)throw new FinanceError('INVALID_RECORD');
      current=previous;
    }
  }
  const asOf=observationEpoch(policy.asOf);const eligible=valid.filter(s=>{
    const source=bySource.get(s.sourceId)!;
    return s.balanceType===policy.balanceType&&(s.acceptance==='ACCEPTED'||s.acceptance==='CONFLICT')&&observationEpoch(s.reportedAsOf)<=asOf&&s.recordedAt<=policy.asOf&&(sourceEligible(source,policy,bySource)||(source.status==='CONFLICT'&&sourceEligible({...source,status:'ACCEPTED'},policy,bySource)));
  });
  // An unresolved conflict cannot supersede another observation or resolve itself.
  const superseded=new Set<string>();
  for(const snapshot of eligible){
    if(snapshot.acceptance!=='ACCEPTED'||bySource.get(snapshot.sourceId)!.status!=='ACCEPTED')continue;
    let current=snapshot;
    while(current.supersedesId!==null){superseded.add(current.supersedesId);current=byId.get(current.supersedesId)!;}
  }
  const candidates=eligible.filter(s=>!superseded.has(s.id));
  if(candidates.length===0)return selection('MISSING',null,'UNKNOWN',[],[],['MISSING']);
  const bestRank=Math.min(...candidates.map(s=>policy.sourcePriority.indexOf(bySource.get(s.sourceId)!.sourceType)));
  const ranked=candidates.filter(s=>policy.sourcePriority.indexOf(bySource.get(s.sourceId)!.sourceType)===bestRank);
  const newest=Math.max(...ranked.map(s=>observationEpoch(s.reportedAsOf)));const chosen=ranked.filter(s=>observationEpoch(s.reportedAsOf)===newest).sort((a,b)=>a.id.localeCompare(b.id));
  const first=chosen[0]!;const same=chosen.every(s=>s.reportedMoney===null?first.reportedMoney===null:first.reportedMoney!==null&&Money.fromDTO(s.reportedMoney).equals(Money.fromDTO(first.reportedMoney)));
  const ids=chosen.map(s=>s.id),sourceIds=[...new Set(chosen.map(s=>s.sourceId))];
  if(!same||chosen.some(s=>s.acceptance==='CONFLICT'||bySource.get(s.sourceId)!.status==='CONFLICT'))return selection('CONFLICT',null,'UNKNOWN',ids,sourceIds,['CONFLICT']);
  const coverage=chosen.every(s=>s.coverage==='FULL'&&bySource.get(s.sourceId)!.coverage==='FULL')?'FULL':chosen.some(s=>s.coverage==='UNKNOWN'||bySource.get(s.sourceId)!.coverage==='UNKNOWN')?'UNKNOWN':'PARTIAL';
  if(first.reportedMoney===null)return selection('MISSING',null,coverage,ids,sourceIds,['MISSING']);
  const stale=asOf-newest>policy.staleAfterMs;return selection(stale?'STALE':'KNOWN',first.reportedMoney,coverage,ids,sourceIds,stale?['STALE']:coverage==='FULL'?[]:['PARTIAL_COVERAGE']);
}
function selection(state:ObservationState,reportedMoney:MoneyDTO|null,coverage:Coverage,snapshotIds:readonly string[],sourceIds:readonly string[],flags:readonly string[]):ObservationSelection{return Object.freeze({state,reportedMoney,coverage,snapshotIds:Object.freeze([...snapshotIds]),sourceIds:Object.freeze([...sourceIds]),flags:Object.freeze([...flags])});}
export function validateFxSnapshot(value:unknown,source:SourceEvidence):FxSnapshot{
  assertFields(value,['profileId','id','base','quote','rate','sourceId','effectiveAt','retrievedAt','verification']);assertId(value.profileId);assertId(value.id);assertId(value.sourceId);checkedSource(source,value.profileId,value.sourceId);
  const base=getCurrency(value.base).code,quote=getCurrency(value.quote).code;if(base===quote)throw new FinanceError('FX_DIRECTION_MISMATCH');
  if(typeof value.rate!=='string')throw new FinanceError('INVALID_RATE');const rate=Rate.parse(value.rate).value;if(rate!==value.rate||rate==='0'||rate.startsWith('-'))throw new FinanceError('INVALID_RATE');
  return Object.freeze({profileId:value.profileId,id:value.id,base,quote,rate,sourceId:value.sourceId,effectiveAt:utcInstant(value.effectiveAt),retrievedAt:utcInstant(value.retrievedAt),verification:enumValue(value.verification,VERIFICATIONS)});
}
export type FxConversionPolicy=Readonly<{profileId:string;asOf:string;staleAfterMs:number;rounding:RoundingMode}>;
export function convertWithFx(amount:MoneyDTO,quote:CurrencyCode,snapshot:FxSnapshot|null,source:SourceEvidence|null,policy:FxConversionPolicy):MoneyDTO{
  const money=Money.fromDTO(amount);getCurrency(quote);assertId(policy.profileId);utcInstant(policy.asOf);if(!Number.isSafeInteger(policy.staleAfterMs)||policy.staleAfterMs<0)throw new FinanceError('INVALID_POLICY');
  if(snapshot===null||source===null)throw new FinanceError('MISSING_FX_RATE');const rate=validateFxSnapshot(snapshot,source);scoped(policy.profileId,rate.profileId);
  if(rate.base!==money.currency||rate.quote!==quote)throw new FinanceError('FX_DIRECTION_MISMATCH');
  if(rate.verification!=='SOURCE_VERIFIED'||source.verification!=='SOURCE_VERIFIED'||source.status!=='ACCEPTED')throw new FinanceError('MISSING_FX_RATE');
  const age=observationEpoch(policy.asOf)-observationEpoch(rate.effectiveAt);if(age<0||age>policy.staleAfterMs||rate.retrievedAt>policy.asOf||source.recordedAt>policy.asOf)throw new FinanceError('STALE_EVIDENCE');
  return convertMoney(money,rate.base,rate.quote,Rate.parse(rate.rate),policy.rounding).toDTO();
}
export function reportPartialCoverage(results:readonly ObservationSelection[]):Readonly<{coverage:Coverage;missing:number;stale:number;conflicts:number}>{const missing=results.filter(r=>r.state==='MISSING').length,stale=results.filter(r=>r.state==='STALE').length,conflicts=results.filter(r=>r.state==='CONFLICT').length;return Object.freeze({coverage:results.length===0||results.every(r=>r.state==='MISSING')?'UNKNOWN':results.every(r=>r.state==='KNOWN'&&r.coverage==='FULL')?'FULL':'PARTIAL',missing,stale,conflicts});}
