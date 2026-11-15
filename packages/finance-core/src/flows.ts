import {FinanceError} from './errors';
import {Money,Rate,convertMoney,type MoneyDTO} from './money';
import type {LedgerAccount,LedgerClass} from './models';
import {assertFields,assertId,enumValue,safeText,scoped} from './validation';
import {validateJournal,type Journal,type Posting} from './ledger';
type Amount=Readonly<{amount:MoneyDTO}>;
export type Flow=
 |Readonly<{type:'OPENING';account:string;equity:string}&Amount>
 |Readonly<{type:'INCOME'|'PURCHASE'|'FEE'|'INTEREST';account:string;category:string}&Amount>
 |Readonly<{type:'TRANSFER'|'CARD_PAYMENT'|'INVESTMENT_FUNDING'|'INVESTMENT_REDEMPTION';from:string;to:string}&Amount>
 |Readonly<{type:'LOAN_PAYMENT';from:string;to:string;category:string;principal:MoneyDTO|null;interest:MoneyDTO|null;fees:MoneyDTO|null}&Amount>
 |Readonly<{type:'REFUND';account:string;category:string;originalEventId:string}&Amount>
 |Readonly<{type:'FX';from:string;to:string;baseClearing:string;quoteClearing:string;quotedRate:string;quoteSourceId:string;quoteDate:string;settlementDate:string;received:MoneyDTO;fee:MoneyDTO;feeCategory:string}&Amount>
 |Readonly<{type:'ADJUSTMENT';reason:string;legs:readonly Readonly<{account:string;side:'DEBIT'|'CREDIT';amount:MoneyDTO}>[]}>;
const shape={OPENING:['account','equity','amount'],INCOME:['account','category','amount'],PURCHASE:['account','category','amount'],FEE:['account','category','amount'],INTEREST:['account','category','amount'],TRANSFER:['from','to','amount'],CARD_PAYMENT:['from','to','amount'],INVESTMENT_FUNDING:['from','to','amount'],INVESTMENT_REDEMPTION:['from','to','amount'],LOAN_PAYMENT:['from','to','category','amount','principal','interest','fees'],REFUND:['account','category','amount','originalEventId'],FX:['amount','from','to','baseClearing','quoteClearing','quotedRate','quoteSourceId','quoteDate','settlementDate','received','fee','feeCategory'],ADJUSTMENT:['reason','legs']} as const;
export function validateFlow(raw:unknown):Flow{
 // Read descriptors before reading a caller-controlled discriminator.
 if(raw===null||typeof raw!=='object')throw new FinanceError('INVALID_RECORD');
 const descriptor=Object.getOwnPropertyDescriptor(raw,'type');if(!descriptor||!Object.hasOwn(descriptor,'value'))throw new FinanceError('INVALID_RECORD');
 const type=enumValue(descriptor.value,Object.keys(shape));const keys=shape[type as keyof typeof shape];assertFields(raw,['type',...keys]);
 const result:Record<string,unknown>={type};
 for(const key of keys){
  const v=raw[key];
  if(['amount','received','fee','principal','interest','fees'].includes(key)){result[key]=v===null&&['principal','interest','fees'].includes(key)?null:Money.fromDTO(v).toDTO();}
  else if(key==='legs'){
   if(!Array.isArray(v)||v.length<2||v.length>64)throw new FinanceError('INVALID_RECORD');result.legs=Object.freeze(v.map((leg:unknown)=>{assertFields(leg,['account','side','amount']);assertId(leg.account);return Object.freeze({account:leg.account,side:enumValue(leg.side,['DEBIT','CREDIT']),amount:Money.fromDTO(leg.amount).toDTO()});}));
  }else if(key==='reason'){result[key]=safeText(v,1024);}
  else if(key==='quotedRate'){const rate=Rate.parse(v as string);if(rate.toDecimal().startsWith('-')||rate.toDecimal()==='0')throw new FinanceError('INVALID_RATE');result[key]=rate.toDecimal();}
  else if(key==='quoteDate'||key==='settlementDate'){result[key]=financialDate(v);}
  else{assertId(v);result[key]=v;}
 }
 return Object.freeze(result) as Flow;
}
import {financialDate} from './validation';
export type FlowContext=Readonly<{profileId:string;accounts:readonly LedgerAccount[];journalId:string;eventId:string;at:string}>;
export function buildFlow(raw:unknown,context:FlowContext):Readonly<{journal:Journal|null;warnings:readonly string[]}>{
 const flow=validateFlow(raw),postings:Posting[]=[],warnings:string[]=[];
 const account=(id:string,classes:readonly LedgerClass[])=>{const a=context.accounts.find(a=>a.id===id);if(!a)throw new FinanceError('REFERENCE_MISMATCH');scoped(context.profileId,a.profileId);if(a.status!=='ACTIVE'||!classes.includes(a.class))throw new FinanceError('INVALID_RECORD');return a;};
 const leg=(id:string,side:Posting['side'],amount:MoneyDTO,classes:readonly LedgerClass[])=>{account(id,classes);postings.push({id:`${context.journalId}:${postings.length}`,ledgerAccountId:id,side,amount});};
 const pair=(debit:string,credit:string,m:MoneyDTO,dc:readonly LedgerClass[],cc:readonly LedgerClass[])=>{if(debit===credit)throw new FinanceError('INVALID_RECORD');if(Money.fromDTO(m).minor<=0n)throw new FinanceError('INVALID_RECORD');leg(debit,'DEBIT',m,dc);leg(credit,'CREDIT',m,cc);};
 switch(flow.type){
  case 'OPENING':{const a=account(flow.account,['ASSET','LIABILITY']);account(flow.equity,['EQUITY']);const m=Money.fromDTO(flow.amount);if(m.isZero())throw new FinanceError('INVALID_RECORD');const normal=m.sign()>0?a.normalSide:a.normalSide==='DEBIT'?'CREDIT':'DEBIT';leg(a.id,normal,m.abs().toDTO(),['ASSET','LIABILITY']);leg(flow.equity,normal==='DEBIT'?'CREDIT':'DEBIT',m.abs().toDTO(),['EQUITY']);break;}
  case 'INCOME':pair(flow.account,flow.category,flow.amount,['ASSET'],['INCOME']);break;
  case 'PURCHASE':case 'FEE':case 'INTEREST':pair(flow.category,flow.account,flow.amount,['EXPENSE'],['ASSET','LIABILITY']);break;
  case 'REFUND':pair(flow.account,flow.category,flow.amount,['ASSET','LIABILITY'],['EXPENSE']);break;
  case 'TRANSFER':case 'INVESTMENT_FUNDING':case 'INVESTMENT_REDEMPTION':pair(flow.to,flow.from,flow.amount,['ASSET'],['ASSET']);break;
  case 'CARD_PAYMENT':pair(flow.to,flow.from,flow.amount,['LIABILITY'],['ASSET']);break;
  case 'LOAN_PAYMENT':{
   account(flow.from,['ASSET']);account(flow.to,['LIABILITY']);account(flow.category,['EXPENSE']);
   const total=Money.fromDTO(flow.amount);if(total.minor<=0n)throw new FinanceError('INVALID_RECORD');
   for(const part of [flow.principal,flow.interest,flow.fees])if(part!==null){const m=Money.fromDTO(part);if(m.minor<0n)throw new FinanceError('INVALID_RECORD');if(m.currency!==total.currency)throw new FinanceError('CURRENCY_MISMATCH');}
   if([flow.principal,flow.interest,flow.fees].some(x=>x===null))return Object.freeze({journal:null,warnings:Object.freeze(['UNKNOWN_LOAN_SPLIT'])});
   const parts=[flow.principal!,flow.interest!,flow.fees!].map(Money.fromDTO);
   if(parts.some(p=>p.minor<0n)||!parts[0]!.add(parts[1]!).add(parts[2]!).equals(Money.fromDTO(flow.amount)))throw new FinanceError('INVALID_RECORD');
   if(parts[0]!.minor>0n)leg(flow.to,'DEBIT',parts[0]!.toDTO(),['LIABILITY']);const expense=parts[1]!.add(parts[2]!);if(expense.minor>0n)leg(flow.category,'DEBIT',expense.toDTO(),['EXPENSE']);leg(flow.from,'CREDIT',flow.amount,['ASSET']);break;
  }
  case 'FX':{
   const sent=Money.fromDTO(flow.amount),received=Money.fromDTO(flow.received),fee=Money.fromDTO(flow.fee);
   if(sent.currency===received.currency||fee.currency!==sent.currency||fee.minor<0n)throw new FinanceError('CURRENCY_MISMATCH');
   pair(flow.baseClearing,flow.from,flow.amount,['CLEARING'],['ASSET']);pair(flow.to,flow.quoteClearing,flow.received,['ASSET'],['CLEARING']);
   if(fee.minor>0n)pair(flow.feeCategory,flow.from,fee.toDTO(),['EXPENSE'],['ASSET']);
   if(!convertMoney(sent,sent.currency,received.currency,Rate.parse(flow.quotedRate),'HALF_EVEN').equals(received))warnings.push('QUOTE_SETTLEMENT_DIFFERENCE');break;
  }
  case 'ADJUSTMENT':for(const l of flow.legs)leg(l.account,l.side,l.amount,['ASSET','LIABILITY','EQUITY','INCOME','EXPENSE','CLEARING']);break;
 }
 return Object.freeze({journal:validateJournal({profileId:context.profileId,id:context.journalId,eventId:context.eventId,reversesJournalId:null,createdAt:context.at,postings},context.accounts),warnings:Object.freeze(warnings)});
}
