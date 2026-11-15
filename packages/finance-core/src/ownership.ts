import {FinanceError} from './errors';
import {allocateMoney,Money} from './money';
import type {MoneyDTO} from './money';
import type {FinancialAccount,Owner,Ownership} from './models';
import {createFinancialAccount,createOwner} from './accounts';
import {assertFields,assertId,enumValue,scoped,uniqueIds,utcInstant} from './validation';
const UNIT=10n**18n;
function shareWeight(share:string):bigint{if(!/^(?:0(?:\.[0-9]{1,18})?|1(?:\.0{1,18})?)$/.test(share))throw new FinanceError('INVALID_OWNERSHIP');const [whole,fraction='']=share.split('.');return BigInt(whole!)*UNIT+BigInt(fraction.padEnd(18,'0'));}
export function validateOwnership(value:unknown,account:FinancialAccount,owner:Owner):Ownership{
  const real=createFinancialAccount(account);const person=createOwner(owner);scoped(real.profileId,person.profileId);
  assertFields(value,['accountId','ownerId','share','role','visibility','recordedAt']);assertId(value.accountId);assertId(value.ownerId);
  if(value.accountId!==real.id||value.ownerId!==person.id)throw new FinanceError('REFERENCE_MISMATCH');
  if(value.share!==null){if(typeof value.share!=='string')throw new FinanceError('INVALID_OWNERSHIP');shareWeight(value.share);}
  return Object.freeze({accountId:value.accountId,ownerId:value.ownerId,share:value.share,role:enumValue(value.role,['BENEFICIAL','LEGAL','GUARDIAN','VIEWER']),visibility:enumValue(value.visibility,['NONE','VIEW','MANAGE']),recordedAt:utcInstant(value.recordedAt)});
}
export type OwnershipAttribution=Readonly<{household:MoneyDTO;owners:readonly Readonly<{ownerId:string;share:string|null;amount:MoneyDTO|null}>[];unattributed:MoneyDTO;coverage:'FULL'|'PARTIAL'|'UNKNOWN'}>;
export function attributeOwnership(account:FinancialAccount,amount:MoneyDTO,owners:readonly Owner[],links:readonly Ownership[]):OwnershipAttribution{
  const real=createFinancialAccount(account);const money=Money.fromDTO(amount);if(money.currency!==real.currency)throw new FinanceError('CURRENCY_MISMATCH');
  if(owners.length>99||links.length>99)throw new FinanceError('INVALID_OWNERSHIP');uniqueIds(owners);
  const seen=new Set<string>();const valid=links.map(link=>{const owner=owners.find(o=>o.id===link.ownerId);if(!owner)throw new FinanceError('REFERENCE_MISMATCH');const value=validateOwnership(link,real,owner);if(seen.has(value.ownerId))throw new FinanceError('DUPLICATE_ID');seen.add(value.ownerId);return value;});
  const weights=valid.filter(v=>v.role==='BENEFICIAL'&&v.share!==null).map(v=>({id:`owner:${v.ownerId}`,weight:shareWeight(v.share!)}));
  const total=weights.reduce((a,v)=>a+v.weight,0n);if(total>UNIT)throw new FinanceError('INVALID_OWNERSHIP');
  const allocations=allocateMoney(money,[...weights,{id:'unattributed',weight:UNIT-total}]);
  const result=valid.map(v=>Object.freeze({ownerId:v.ownerId,share:v.role==='BENEFICIAL'?v.share:null,amount:v.role!=='BENEFICIAL'?Money.fromMinor(money.currency,0n).toDTO():v.share===null?null:allocations.find(a=>a.id===`owner:${v.ownerId}`)!.amount.toDTO()}));
  return Object.freeze({household:money.toDTO(),owners:Object.freeze(result),unattributed:allocations.find(a=>a.id==='unattributed')!.amount.toDTO(),coverage:total===UNIT?'FULL':total===0n?'UNKNOWN':'PARTIAL'});
}
