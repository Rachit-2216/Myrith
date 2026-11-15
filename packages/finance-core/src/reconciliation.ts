import {FinanceError} from './errors';
import {Money,type MoneyDTO} from './money';
import {assertFields,assertId,enumValue,financialDate,nullableText,safeText} from './validation';
export type MatchState='UNMATCHED'|'CANDIDATE_MATCH'|'MATCHED'|'REJECTED_MATCH'|'NEEDS_REVIEW'|'CONFLICT'|'SUPERSEDED';
export type MatchObservation=Readonly<{sourceId:string;accountScope:string;reference:string|null;counterpartyScope:string|null;date:string;amount:MoneyDTO;direction:'IN'|'OUT'}>;
export function validateMatchObservation(raw:unknown):MatchObservation{
 assertFields(raw,['sourceId','accountScope','reference','counterpartyScope','date','amount','direction']);assertId(raw.sourceId);
 return Object.freeze({sourceId:raw.sourceId,accountScope:safeText(raw.accountScope,256),reference:nullableText(raw.reference,256),counterpartyScope:nullableText(raw.counterpartyScope,256),date:financialDate(raw.date),amount:Money.fromDTO(raw.amount).toDTO(),direction:enumValue(raw.direction,['IN','OUT'])});
}
export function compareBalances(reported:MoneyDTO|null,derived:MoneyDTO|null):Readonly<{state:'MISSING'|'MATCHED'|'DISCREPANCY';difference:MoneyDTO|null}>{
 if(reported===null||derived===null)return Object.freeze({state:'MISSING',difference:null});const difference=Money.fromDTO(reported).subtract(Money.fromDTO(derived));return Object.freeze({state:difference.isZero()?'MATCHED':'DISCREPANCY',difference:difference.toDTO()});
}
/** Pure proposals only. Confirmation is an explicit, audited application action. */
export function matchObservations(a:unknown,b:unknown):Readonly<{status:MatchState;confidence:number;reasons:readonly string[]}>{
 const l=validateMatchObservation(a),r=validateMatchObservation(b);if(l.sourceId===r.sourceId)throw new FinanceError('INVALID_SOURCE');
 const result=(status:MatchState,confidence:number,...reasons:string[])=>Object.freeze({status,confidence,reasons:Object.freeze(reasons)});
 const sameReference=l.reference!==null&&l.reference===r.reference;
 if(l.amount.currency!==r.amount.currency)return result(sameReference?'CONFLICT':'UNMATCHED',0,'CURRENCY_MISMATCH');
 const sameAmount=Money.fromDTO(l.amount).abs().equals(Money.fromDTO(r.amount).abs());
 const sameAccount=l.accountScope===r.accountScope;
 const pairedAccounts=l.counterpartyScope===r.accountScope&&r.counterpartyScope===l.accountScope&&l.direction!==r.direction;
 if(sameReference&&(!sameAmount||(!sameAccount&&!pairedAccounts)))return result('CONFLICT',0,'REFERENCE_FACTS_CONFLICT');
 if(sameReference&&sameAmount&&(sameAccount||pairedAccounts)){
  const days=Math.abs(Date.parse(l.date)-Date.parse(r.date))/86400000;
  if(days>7)return result('NEEDS_REVIEW',65,'REFERENCE_DATE_GAP');
  if(sameAccount&&l.direction!==r.direction)return result('CONFLICT',0,'DIRECTION_CONFLICT');
  return result('CANDIDATE_MATCH',95,pairedAccounts?'TRANSFER_REFERENCE_ACCOUNT_AMOUNT':'REFERENCE_ACCOUNT_AMOUNT');
 }
 if(sameAmount&&l.date===r.date)return result('NEEDS_REVIEW',35,'AMOUNT_DATE_ONLY');
 return result('UNMATCHED',0,'INSUFFICIENT_EVIDENCE');
}
export function matchDecision(current:MatchState,next:MatchState):MatchState{
 const allowed:Record<MatchState,readonly MatchState[]>={UNMATCHED:['CANDIDATE_MATCH','NEEDS_REVIEW','SUPERSEDED'],CANDIDATE_MATCH:['MATCHED','REJECTED_MATCH','NEEDS_REVIEW','CONFLICT','SUPERSEDED'],NEEDS_REVIEW:['MATCHED','REJECTED_MATCH','CONFLICT','SUPERSEDED'],CONFLICT:['REJECTED_MATCH','SUPERSEDED'],MATCHED:['SUPERSEDED'],REJECTED_MATCH:['SUPERSEDED'],SUPERSEDED:[]};
 if(!allowed[current]?.includes(next))throw new FinanceError('INVALID_TRANSITION');return next;
}
