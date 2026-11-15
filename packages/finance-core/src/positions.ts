import {FinanceError} from './errors';
import {createFinancialAccount,createOwner} from './accounts';
import {getCurrency,Money} from './money';
import type {CurrencyCode,MoneyDTO,RoundingMode} from './money';
import type {Acceptance,Coverage,DataClassification,FinancialAccount,FinancialPosition,FxSnapshot,Owner,Ownership,SourceEvidence} from './models';
import {attributeOwnership} from './ownership';
import type {OwnershipAttribution} from './ownership';
import {ACCEPTANCES,COVERAGES,validateSourceEvidence} from './provenance';
import {convertWithFx,observationEpoch,observationTime,sourceEligible,validateFxSnapshot,validateObservationPolicy,validateSourceSupersession} from './snapshots';
import type {ObservationPolicy,ObservationState} from './snapshots';
import {assertFields,assertId,enumValue,safeText,scoped,uniqueIds,utcInstant} from './validation';

export type PositionRepresentation='ACCOUNT_SNAPSHOT'|'LEDGER'|'VALUATION'|'PORTFOLIO_TOTAL';
export type PositionValue=Readonly<{profileId:string;id:string;positionId:string;amount:MoneyDTO|null;sourceId:string;reportedAsOf:string;recordedAt:string;acceptance:Acceptance;coverage:Coverage;representation:PositionRepresentation}>;
export type PositionPolicy=ObservationPolicy&Readonly<{representationPriority:readonly PositionRepresentation[];coverageChoice:'TOTAL'|'DETAIL'|'REJECT_OVERLAP'}>;
export type PositionAggregationInput=Readonly<{profileId:string;classification:DataClassification;accounts:readonly FinancialAccount[];positions:readonly FinancialPosition[];values:readonly PositionValue[];sources:readonly SourceEvidence[];policy:PositionPolicy;owners?:readonly Owner[];ownership?:readonly Ownership[];targetCurrency?:CurrencyCode;fxRates?:readonly FxSnapshot[];rounding?:RoundingMode}>;
export type AggregatedPosition=Readonly<{underlyingKey:string;accountId:string;financialClass:'ASSET'|'LIABILITY';currency:CurrencyCode;amount:MoneyDTO|null;state:ObservationState;coverage:Coverage;valueIds:readonly string[];ownership:OwnershipAttribution|null}>;
export type PositionAggregation=Readonly<{entries:readonly AggregatedPosition[];byCurrency:readonly Readonly<{currency:CurrencyCode;knownAssets:MoneyDTO;knownLiabilities:MoneyDTO;knownNetWorth:MoneyDTO;netWorth:MoneyDTO|null}>[];coverage:Coverage;flags:readonly string[]}>;
const REPRESENTATIONS=['ACCOUNT_SNAPSHOT','LEDGER','VALUATION','PORTFOLIO_TOTAL'] as const;

export function validateFinancialPosition(value:unknown,account:FinancialAccount,source:SourceEvidence):FinancialPosition{
  assertFields(value,['profileId','id','accountId','underlyingKey','kind','currency','label','sourceId','status','createdAt']);assertId(value.profileId);assertId(value.id);assertId(value.accountId);assertId(value.sourceId);const real=createFinancialAccount(account);scoped(real.profileId,value.profileId);scoped(real.profileId,source.profileId);
  if(real.id!==value.accountId||source.id!==value.sourceId)throw new FinanceError('REFERENCE_MISMATCH');const currency=getCurrency(value.currency).code;if(currency!==real.currency)throw new FinanceError('CURRENCY_MISMATCH');
  const kind=enumValue(value.kind,['CASH','DEPOSIT','INSTRUMENT','LIABILITY','RECEIVABLE']);if((kind==='LIABILITY')!==(real.financialClass==='LIABILITY'))throw new FinanceError('INVALID_RECORD');
  return Object.freeze({profileId:value.profileId,id:value.id,accountId:value.accountId,underlyingKey:safeText(value.underlyingKey,256),kind,currency,label:safeText(value.label,256),sourceId:value.sourceId,status:enumValue(value.status,['ACTIVE','ARCHIVED']),createdAt:utcInstant(value.createdAt)});
}
export function validatePositionValue(value:unknown,position:FinancialPosition,source:SourceEvidence):PositionValue{
  assertFields(value,['profileId','id','positionId','amount','sourceId','reportedAsOf','recordedAt','acceptance','coverage','representation']);assertId(value.profileId);assertId(value.id);assertId(value.positionId);assertId(value.sourceId);scoped(position.profileId,value.profileId);scoped(position.profileId,source.profileId);
  if(value.positionId!==position.id||value.sourceId!==source.id)throw new FinanceError('REFERENCE_MISMATCH');const amount=value.amount===null?null:Money.fromDTO(value.amount).toDTO();if(amount!==null&&amount.currency!==position.currency)throw new FinanceError('CURRENCY_MISMATCH');
  return Object.freeze({profileId:value.profileId,id:value.id,positionId:value.positionId,amount,sourceId:value.sourceId,reportedAsOf:observationTime(value.reportedAsOf),recordedAt:utcInstant(value.recordedAt),acceptance:enumValue(value.acceptance,ACCEPTANCES),coverage:enumValue(value.coverage,COVERAGES),representation:enumValue(value.representation,REPRESENTATIONS)});
}

export function aggregatePositions(input:PositionAggregationInput):PositionAggregation{
  assertId(input.profileId);enumValue(input.classification,['PRIVATE_FINANCIAL','SYNTHETIC']);validateObservationPolicy(input.policy);enumValue(input.policy.coverageChoice,['TOTAL','DETAIL','REJECT_OVERLAP']);
  if(!Array.isArray(input.policy.representationPriority)||input.policy.representationPriority.length===0||new Set(input.policy.representationPriority).size!==input.policy.representationPriority.length)throw new FinanceError('INVALID_POLICY');for(const representation of input.policy.representationPriority)enumValue(representation,REPRESENTATIONS);
  for(const records of [input.accounts,input.positions,input.values,input.sources,input.owners??[],input.fxRates??[]])uniqueIds(records);
  const accounts=new Map(input.accounts.map(a=>{const valid=createFinancialAccount(a);scoped(input.profileId,valid.profileId);return [valid.id,valid];}));
  const sources=new Map(input.sources.map(s=>{const valid=validateSourceEvidence(s,{profileId:input.profileId,classification:input.classification});return [valid.id,valid];}));
  validateSourceSupersession(sources);
  const positions=new Map(input.positions.map(p=>{const account=accounts.get(p.accountId),source=sources.get(p.sourceId);if(!account||!source)throw new FinanceError('REFERENCE_MISMATCH');const valid=validateFinancialPosition(p,account,source);return [valid.id,valid];}));
  const values=input.values.map(v=>{const position=positions.get(v.positionId),source=sources.get(v.sourceId);if(!position||!source)throw new FinanceError('REFERENCE_MISMATCH');return validatePositionValue(v,position,source);});
  const owners=(input.owners??[]).map(o=>{const valid=createOwner(o);scoped(input.profileId,valid.profileId);return valid;});
  const rates=(input.fxRates??[]).map(r=>{const source=sources.get(r.sourceId);if(!source)throw new FinanceError('REFERENCE_MISMATCH');const valid=validateFxSnapshot(r,source);scoped(input.profileId,valid.profileId);return valid;});
  const target=input.targetCurrency===undefined?undefined:getCurrency(input.targetCurrency).code;
  const flags=new Set<string>();const entries:AggregatedPosition[]=[];
  const asOf=observationEpoch(input.policy.asOf);
  for(const account of accounts.values()){
    const accountPositions=[...positions.values()].filter(p=>p.accountId===account.id&&p.status==='ACTIVE'&&p.createdAt<=input.policy.asOf);
    if(accountPositions.length===0){
      if(account.status==='ACTIVE'&&account.createdAt<=input.policy.asOf){flags.add('MISSING');entries.push(Object.freeze({underlyingKey:`coverage:${account.id}`,accountId:account.id,financialClass:account.financialClass,currency:target??account.currency,amount:null,state:'MISSING',coverage:'UNKNOWN',valueIds:Object.freeze([]),ownership:null}));}
      continue;
    }
    const ids=new Set(accountPositions.map(p=>p.id));const accountValues=values.filter(v=>ids.has(v.positionId));
    const eligibleValues=accountValues.filter(v=>{
      const source=sources.get(v.sourceId)!;
      return (v.acceptance==='ACCEPTED'||v.acceptance==='CONFLICT')&&v.recordedAt<=input.policy.asOf&&observationEpoch(v.reportedAsOf)<=asOf&&(sourceEligible(source,input.policy,sources)||(source.status==='CONFLICT'&&sourceEligible({...source,status:'ACCEPTED'},input.policy)))&&input.policy.representationPriority.includes(v.representation);
    });
    const hasTotal=eligibleValues.some(v=>v.representation==='PORTFOLIO_TOTAL');const hasDetail=eligibleValues.some(v=>v.representation!=='PORTFOLIO_TOTAL');
    if(hasTotal&&hasDetail&&input.policy.coverageChoice==='REJECT_OVERLAP'){
      flags.add('OVERLAPPING_COVERAGE');entries.push(Object.freeze({underlyingKey:`coverage:${account.id}`,accountId:account.id,financialClass:account.financialClass,currency:target??account.currency,amount:null,state:'CONFLICT',coverage:'UNKNOWN',valueIds:Object.freeze([]),ownership:null}));continue;
    }
    const useTotal=hasTotal&&(!hasDetail||input.policy.coverageChoice==='TOTAL');
    const allowedValues=eligibleValues.filter(v=>useTotal?v.representation==='PORTFOLIO_TOTAL':v.representation!=='PORTFOLIO_TOTAL');
    const selectedPositions=accountPositions.filter(p=>{
      if(useTotal)return allowedValues.some(v=>v.positionId===p.id);
      // A portfolio-total position is an alternative view of the detail, not an additional missing asset.
      const observed=accountValues.filter(v=>v.positionId===p.id);
      return !hasDetail||observed.length===0||observed.some(v=>v.representation!=='PORTFOLIO_TOTAL');
    });
    const groups=new Map<string,FinancialPosition[]>();for(const position of selectedPositions){const existing=groups.get(position.underlyingKey)??[];existing.push(position);groups.set(position.underlyingKey,existing);}
    for(const [underlyingKey,group] of groups){
      const groupIds=new Set(group.map(p=>p.id));const candidates=allowedValues.filter(v=>groupIds.has(v.positionId));
      let state:ObservationState='MISSING',amount:MoneyDTO|null=null,coverage:Coverage='UNKNOWN';let chosen:PositionValue[]=[];
      if(candidates.length){
        const sourceRank=Math.min(...candidates.map(v=>input.policy.sourcePriority.indexOf(sources.get(v.sourceId)!.sourceType)));const authority=candidates.filter(v=>input.policy.sourcePriority.indexOf(sources.get(v.sourceId)!.sourceType)===sourceRank);
        const representationRank=Math.min(...authority.map(v=>input.policy.representationPriority.indexOf(v.representation)));const ranked=authority.filter(v=>input.policy.representationPriority.indexOf(v.representation)===representationRank);
        const newest=Math.max(...ranked.map(v=>observationEpoch(v.reportedAsOf)));chosen=ranked.filter(v=>observationEpoch(v.reportedAsOf)===newest);const first=chosen[0]!;
        const same=chosen.every(v=>v.amount===null?first.amount===null:first.amount!==null&&Money.fromDTO(v.amount).equals(Money.fromDTO(first.amount)));
        if(!same||chosen.some(v=>v.acceptance==='CONFLICT'||sources.get(v.sourceId)!.status==='CONFLICT'))state='CONFLICT';else if(first.amount!==null){state=asOf-newest>input.policy.staleAfterMs?'STALE':'KNOWN';amount=first.amount;coverage=chosen.every(v=>v.coverage==='FULL'&&sources.get(v.sourceId)!.coverage==='FULL')?'FULL':'PARTIAL';}
      }
      if(state!=='KNOWN')flags.add(state);else if(coverage!=='FULL')flags.add('PARTIAL_COVERAGE');
      if(target!==undefined&&target!==account.currency&&amount!==null&&state!=='KNOWN')amount=null;
      if(target!==undefined&&target!==account.currency&&amount!==null&&state==='KNOWN'){
        const matching=rates.filter(r=>{const s=sources.get(r.sourceId)!;return r.base===account.currency&&r.quote===target&&r.effectiveAt<=input.policy.asOf&&r.retrievedAt<=input.policy.asOf&&r.verification==='SOURCE_VERIFIED'&&s.verification==='SOURCE_VERIFIED'&&s.status==='ACCEPTED'&&s.recordedAt<=input.policy.asOf&&s.retrievedAt<=input.policy.asOf;}).sort((a,b)=>b.effectiveAt.localeCompare(a.effectiveAt));const rate=matching[0];
        if(rate&&matching.some(r=>r.effectiveAt===rate.effectiveAt&&r.rate!==rate.rate)){flags.add('CONFLICT_FX');state='CONFLICT';amount=null;}
        else if(!rate){flags.add('MISSING_FX');state='MISSING';amount=null;}
        else{try{amount=convertWithFx(amount,target,rate,sources.get(rate.sourceId)!,{profileId:input.profileId,asOf:input.policy.asOf,staleAfterMs:input.policy.staleAfterMs,rounding:input.rounding??'HALF_EVEN'});}catch(error){if(!(error instanceof FinanceError))throw error;flags.add(error.code==='STALE_EVIDENCE'?'STALE_FX':'MISSING_FX');state=error.code==='STALE_EVIDENCE'?'STALE':'MISSING';amount=null;}}
      }
      const historicalOwners=owners.filter(o=>o.createdAt<=input.policy.asOf);
      const ownership=amount!==null&&state==='KNOWN'?attributeOwnership({...account,currency:amount.currency},amount,historicalOwners,(input.ownership??[]).filter(o=>o.accountId===account.id&&o.recordedAt<=input.policy.asOf&&historicalOwners.some(owner=>owner.id===o.ownerId))):null;
      entries.push(Object.freeze({underlyingKey,accountId:account.id,financialClass:account.financialClass,currency:target??account.currency,amount,state,coverage,valueIds:Object.freeze(chosen.map(v=>v.id)),ownership}));
    }
  }
  // An underlying identity cannot appear in multiple real accounts: caller must resolve that alias first.
  const seen=new Set<string>();for(const entry of entries){if(seen.has(entry.underlyingKey))throw new FinanceError('DUPLICATE_ID');seen.add(entry.underlyingKey);}
  const currencies=[...new Set(entries.map(e=>e.currency))].sort();const byCurrency=currencies.map(currency=>{
    const group=entries.filter(e=>e.currency===currency);let assets=Money.fromMinor(currency,0n),liabilities=Money.fromMinor(currency,0n);
    for(const e of group){if(e.state!=='KNOWN'||e.amount===null)continue;if(e.financialClass==='ASSET')assets=assets.add(Money.fromDTO(e.amount));else liabilities=liabilities.add(Money.fromDTO(e.amount));}
    const net=assets.subtract(liabilities).toDTO();return Object.freeze({currency,knownAssets:assets.toDTO(),knownLiabilities:liabilities.toDTO(),knownNetWorth:net,netWorth:group.every(e=>e.state==='KNOWN'&&e.coverage==='FULL')?net:null});
  });
  return Object.freeze({entries:Object.freeze(entries),byCurrency:Object.freeze(byCurrency),coverage:entries.length===0?'UNKNOWN':entries.every(e=>e.state==='KNOWN'&&e.coverage==='FULL')?'FULL':'PARTIAL',flags:Object.freeze([...flags].sort())});
}
