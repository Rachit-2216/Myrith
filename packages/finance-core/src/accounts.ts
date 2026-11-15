import {FinanceError} from './errors';
import {getCurrency} from './money';
import type {FinancialAccount,LedgerAccount,Owner} from './models';
import {assertFields,assertId,enumValue,nullableText,safeText,utcInstant,scoped} from './validation';
const KINDS=['SAVINGS','CURRENT','CASH','CREDIT_CARD','LOAN','FIXED_DEPOSIT','RECURRING_DEPOSIT','BROKERAGE_CASH','INVESTMENT','RECEIVABLE','OTHER_ASSET','OTHER_LIABILITY'] as const;
const FINANCIAL_FIELDS=['profileId','id','kind','institutionRef','label','maskedIdentifier','currency','status','sourceId','createdAt','updatedAt'] as const;
export function createFinancialAccount(value:unknown): FinancialAccount {
  assertFields(value,FINANCIAL_FIELDS,['financialClass']); assertId(value.profileId);assertId(value.id);assertId(value.sourceId);
  const kind=enumValue(value.kind,KINDS); const financialClass=['CREDIT_CARD','LOAN','OTHER_LIABILITY'].includes(kind)?'LIABILITY':'ASSET';
  if(value.financialClass!==undefined&&value.financialClass!==financialClass)throw new FinanceError('INVALID_RECORD');
  const createdAt=utcInstant(value.createdAt),updatedAt=utcInstant(value.updatedAt);if(updatedAt<createdAt)throw new FinanceError('INVALID_INSTANT');
  const maskedIdentifier=nullableText(value.maskedIdentifier,32);
  // Identifiers may expose at most a suffix, never an uninterrupted full number.
  if(maskedIdentifier!==null&&(/[0-9]{5}/.test(maskedIdentifier)||!/[•*xX…]/.test(maskedIdentifier)))throw new FinanceError('INVALID_RECORD');
  return Object.freeze({profileId:value.profileId,id:value.id,kind,financialClass,institutionRef:nullableText(value.institutionRef,128),label:safeText(value.label,256),maskedIdentifier,currency:getCurrency(value.currency).code,status:enumValue(value.status,['ACTIVE','ARCHIVED','CLOSED']),sourceId:value.sourceId,createdAt,updatedAt});
}
export function validateFinancialAccount(value:unknown): FinancialAccount { return createFinancialAccount(value); }
export function transitionFinancialAccount(value:FinancialAccount,status:FinancialAccount['status'],at:string): FinancialAccount {
  const account=createFinancialAccount(value);enumValue(status,['ACTIVE','ARCHIVED','CLOSED']);utcInstant(at);
  if((account.status==='CLOSED'&&status!=='CLOSED')||at<account.updatedAt)throw new FinanceError('INVALID_TRANSITION');
  return createFinancialAccount({...account,status,updatedAt:at});
}
export function createLedgerAccount(value:unknown,financialAccount?:FinancialAccount): LedgerAccount {
  assertFields(value,['profileId','id','financialAccountId','class','subtype','currency','label','isPosition','status','createdAt'],['normalSide']);assertId(value.profileId);assertId(value.id);
  if(value.financialAccountId!==null)assertId(value.financialAccountId);
  const accountClass=enumValue(value.class,['ASSET','LIABILITY','EQUITY','INCOME','EXPENSE','CLEARING']);const normalSide=['ASSET','EXPENSE','CLEARING'].includes(accountClass)?'DEBIT':'CREDIT';
  if(value.normalSide!==undefined&&value.normalSide!==normalSide)throw new FinanceError('INVALID_RECORD');
  const currency=getCurrency(value.currency).code;
  if(value.financialAccountId!==null){ if(!financialAccount)throw new FinanceError('REFERENCE_MISMATCH'); const real=createFinancialAccount(financialAccount);scoped(value.profileId,real.profileId);if(real.id!==value.financialAccountId)throw new FinanceError('REFERENCE_MISMATCH');if(real.currency!==currency)throw new FinanceError('CURRENCY_MISMATCH');if(accountClass!==real.financialClass)throw new FinanceError('INVALID_RECORD'); }
  if(typeof value.isPosition!=='boolean')throw new FinanceError('INVALID_RECORD');
  return Object.freeze({profileId:value.profileId,id:value.id,financialAccountId:value.financialAccountId,class:accountClass,subtype:safeText(value.subtype,64),currency,label:safeText(value.label,256),normalSide,isPosition:value.isPosition,status:enumValue(value.status,['ACTIVE','ARCHIVED']),createdAt:utcInstant(value.createdAt)});
}
export function validateLedgerAccount(value:unknown,financialAccount?:FinancialAccount): LedgerAccount{return createLedgerAccount(value,financialAccount);}
export function createOwner(value:unknown):Owner{assertFields(value,['profileId','id','label','kind','createdAt']);assertId(value.id);assertId(value.profileId);return Object.freeze({profileId:value.profileId,id:value.id,label:safeText(value.label,256),kind:enumValue(value.kind,['PERSON','ORGANIZATION']),createdAt:utcInstant(value.createdAt)});}
export function transitionLedgerAccount(value:LedgerAccount,status:LedgerAccount['status'],financialAccount?:FinancialAccount):LedgerAccount{return createLedgerAccount({...value,status},financialAccount);}
