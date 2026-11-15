import {assertFields,type FinanceOperation} from '@myrith/finance-core';
import {isVaultSession} from './vault-contracts';
import {financeMessages,type FinanceReply} from './finance-api';
/** Reject accessors, exotic prototypes, nonfinite numbers, cycles, huge/deep
 * values, functions and transferable objects before crossing the bridge. */
export function boundedFinanceValue(value:unknown,maxBytes=131072):boolean{
 let nodes=0,bytes=0;const seen=new Set<object>();
 function walk(v:unknown,depth:number):boolean{
  if(++nodes>12000||depth>14)return false;
  if(v===null||typeof v==='boolean')return true;
  if(typeof v==='string'){bytes+=v.length*2;return bytes<=maxBytes;}
  if(typeof v==='number')return Number.isFinite(v)&&Number.isSafeInteger(v);
  if(typeof v!=='object'||seen.has(v))return false;seen.add(v);
  if(!Array.isArray(v)&&Object.getPrototypeOf(v)!==Object.prototype&&Object.getPrototypeOf(v)!==null)return false;
  const descriptors=Object.getOwnPropertyDescriptors(v);const keys=Reflect.ownKeys(v);
  if(keys.some(k=>typeof k!=='string'||k==='__proto__'||k==='constructor'||k==='prototype'))return false;
  if(Array.isArray(v)&&v.length>2048)return false;
  const valid=keys.every(k=>{if(Array.isArray(v)&&k==='length')return true;const d=descriptors[k as string]!;bytes+=String(k).length*2;return Object.hasOwn(d,'value')&&d.enumerable&&walk(d.value,depth+1)&&bytes<=maxBytes;});
  seen.delete(v);return valid;
 }
 try{return walk(value,0);}catch{return false;}
}
const fields:Record<FinanceOperation,readonly string[]>={recordSource:['profileId','id','sourceType','providerRef','accountScope','externalId','sourceVersion','observedDate','observedAt','retrievedAt','recordedAt','periodStart','periodEnd','verification','status','coverage','fingerprint','description','supersedesId','classification'],registerOwner:['profileId','id','label','kind','createdAt'],registerAccount:['profileId','id','kind','financialClass','institutionRef','label','maskedIdentifier','currency','status','sourceId','createdAt','updatedAt'],registerLedger:['profileId','id','financialAccountId','class','subtype','currency','label','normalSide','isPosition','status','createdAt'],registerPosition:['profileId','id','accountId','underlyingKey','kind','currency','label','sourceId','status','createdAt'],setOwnership:['accountId','ownership'],changeAccountStatus:['accountId','status','at'],changeAccountLabel:['accountId','label','at'],linkSourceIdentity:['profileId','provider','accountScope','externalId','version','entityKind','targetId'],getAcceptedBalance:['accountId','policy'],getBalanceHistory:['accountId','balanceType','from','to','limit','afterId'],recordIssue:['id','kind','accountId','eventIds','sourceId','difference','severity','reason','createdAt'],getAccountHistory:['accountId','from','to','limit','afterId'],getAllocationSummary:['accountId','policy'],getOwnedTotals:['policy','balanceType','targetCurrency'],getSourceFreshness:['accountId','policy'],getReconciliation:['status','limit'],recordBalance:['profileId','id','accountId','balanceType','currency','reportedMoney','sourceId','reportedAsOf','recordedAt','acceptance','coverage','supersedesId'],recordValuation:['profileId','id','positionId','amount','quantity','unitPrice','sourceId','reportedAsOf','recordedAt','acceptance','coverage','supersedesId'],recordFx:['profileId','id','base','quote','rate','sourceId','effectiveAt','retrievedAt','verification'],createEvent:['event','identity'],transitionEvent:['eventId','status'],postEvent:['eventId'],reverseEvent:['eventId','id','sourceId','effectiveDate','description'],correctEvent:['reversal','replacement'],recordAllocation:['profileId','id','accountId','ownerId','purpose','amount','effectiveDate','status','goalRef','paymentEventId','createdAt','updatedAt'],transitionAllocation:['allocationId','status','paymentEventId','at'],reconcileBalance:['id','accountId','snapshotId','asOf'],proposeMatch:['id','left','right','kind'],decideMatch:['id','status','reason'],resolveIssue:['id','status','reason'],registerLiability:['id','accountId','kind','sourceId','createdAt'],recordLiabilityPayment:['id','eventId','liabilityId','sourceId','settlementStatus','createdAt'],getStatus:[],getBalances:['asOf'],getHistory:['from','to','limit','afterId'],getEvent:['eventId'],getAccount:['accountId']};
export function isFinanceRequest(operation:FinanceOperation,args:readonly unknown[]):boolean{
 if(args.length!==1||!boundedFinanceValue(args[0],65536))return false;
 try{assertFields(args[0],['version','session','input']);const request=args[0];if(request.version!==1||!isVaultSession(request.session))return false;assertFields(request.input,fields[operation]);return true;}catch{return false;}
}
export function isSyntheticRequest(args:readonly unknown[]):boolean{try{if(args.length!==1||!boundedFinanceValue(args[0],2048))return false;assertFields(args[0],['version','session']);return args[0].version===1&&isVaultSession(args[0].session);}catch{return false;}}
export function isFinanceReply(value:unknown):value is FinanceReply<unknown>{
 if(!boundedFinanceValue(value,524288))return false;
 try{if(value===null||typeof value!=='object')return false;const p=value as Record<string,unknown>;
 if(p.ok===true){assertFields(p,['ok','data']);return true;}
 assertFields(p,['ok','error']);assertFields(p.error,['code','message']);return p.ok===false&&typeof p.error.code==='string'&&Object.hasOwn(financeMessages,p.error.code)&&p.error.message===financeMessages[p.error.code as keyof typeof financeMessages];
 }catch{return false;}
}
