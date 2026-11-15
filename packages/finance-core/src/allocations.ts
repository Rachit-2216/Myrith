import {FinanceError} from './errors';
import {getCurrency,Money,type MoneyDTO} from './money';
import {assertFields,assertId,enumValue,financialDate,nullableId,nullableText,safeText,utcInstant} from './validation';
export type AllocationStatus='PLANNED'|'EARMARKED'|'COMMITTED'|'PAID'|'RECONCILED'|'RELEASED';
export type FundAllocation=Readonly<{profileId:string;id:string;accountId:string;ownerId:string|null;purpose:string;amount:MoneyDTO;effectiveDate:string;status:AllocationStatus;goalRef:string|null;paymentEventId:string|null;createdAt:string;updatedAt:string}>;
export function validateAllocation(raw:unknown):FundAllocation{
 assertFields(raw,['profileId','id','accountId','ownerId','purpose','amount','effectiveDate','status','goalRef','paymentEventId','createdAt','updatedAt']);assertId(raw.profileId);assertId(raw.id);assertId(raw.accountId);
 const amount=Money.fromDTO(raw.amount);if(amount.minor<=0n)throw new FinanceError('INVALID_ALLOCATION');
 const status=enumValue(raw.status,['PLANNED','EARMARKED','COMMITTED','PAID','RECONCILED','RELEASED']);const paymentEventId=nullableId(raw.paymentEventId);
 if((status==='PAID'||status==='RECONCILED')&&paymentEventId===null)throw new FinanceError('REFERENCE_MISMATCH');
 const createdAt=utcInstant(raw.createdAt),updatedAt=utcInstant(raw.updatedAt);if(updatedAt<createdAt)throw new FinanceError('INVALID_INSTANT');
 return Object.freeze({profileId:raw.profileId,id:raw.id,accountId:raw.accountId,ownerId:nullableId(raw.ownerId),purpose:safeText(raw.purpose,160),amount:amount.toDTO(),effectiveDate:financialDate(raw.effectiveDate),status,goalRef:nullableText(raw.goalRef,128),paymentEventId,createdAt,updatedAt});
}
const transitions:Record<AllocationStatus,readonly AllocationStatus[]>={PLANNED:['EARMARKED','RELEASED'],EARMARKED:['COMMITTED','PAID','RELEASED'],COMMITTED:['PAID','RELEASED'],PAID:['RECONCILED'],RECONCILED:[],RELEASED:[]};
export function allocationTransition(value:FundAllocation,status:AllocationStatus,at:string,paymentEventId:string|null=value.paymentEventId):FundAllocation{
 const current=validateAllocation(value);utcInstant(at);if(at<current.updatedAt||!transitions[current.status].includes(status))throw new FinanceError('INVALID_TRANSITION');return validateAllocation({...current,status,paymentEventId,updatedAt:at});
}
export function allocationSummary(input:Readonly<{accountId:string;balance:MoneyDTO|null;balanceState:'KNOWN'|'STALE'|'MISSING'|'CONFLICT';allocations:readonly FundAllocation[];asOf:string;currency?:string}>):Readonly<{balance:MoneyDTO|null;earmarked:MoneyDTO;unallocated:MoneyDTO|null;overAllocated:boolean;balanceState:typeof input.balanceState}>{
 assertId(input.accountId);financialDate(input.asOf);enumValue(input.balanceState,['KNOWN','STALE','MISSING','CONFLICT']);
 const records=input.allocations.map(validateAllocation).filter(a=>a.accountId===input.accountId&&a.effectiveDate<=input.asOf);
 const balance=input.balance===null?null:Money.fromDTO(input.balance);const currency=getCurrency(balance?.currency??input.currency??records[0]?.amount.currency).code;
 let earmarked=Money.fromMinor(currency,0n);for(const a of records){if(a.amount.currency!==currency)throw new FinanceError('CURRENCY_MISMATCH');if(a.status==='EARMARKED'||a.status==='COMMITTED')earmarked=earmarked.add(Money.fromDTO(a.amount));}
 return Object.freeze({balance:balance?.toDTO()??null,earmarked:earmarked.toDTO(),unallocated:balance!==null&&input.balanceState==='KNOWN'?balance.subtract(earmarked).toDTO():null,overAllocated:balance!==null&&earmarked.compare(balance)>0,balanceState:input.balanceState});
}
