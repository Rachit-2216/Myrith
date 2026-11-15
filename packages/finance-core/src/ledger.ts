import {FinanceError} from './errors';
import {Money,type MoneyDTO} from './money';
import type {LedgerAccount} from './models';
import {assertFields,assertId,enumValue,scoped,utcInstant} from './validation';
export type Posting=Readonly<{id:string;ledgerAccountId:string;side:'DEBIT'|'CREDIT';amount:MoneyDTO}>;
export type Journal=Readonly<{profileId:string;id:string;eventId:string;reversesJournalId:string|null;createdAt:string;postings:readonly Posting[]}>;
/** Per-currency exact balance. There is deliberately no cross-currency sum. */
export function validateJournal(value:unknown,accounts:readonly LedgerAccount[]):Journal{
 assertFields(value,['profileId','id','eventId','reversesJournalId','createdAt','postings']);assertId(value.profileId);assertId(value.id);assertId(value.eventId);
 if(value.reversesJournalId!==null)assertId(value.reversesJournalId);
 if(value.reversesJournalId===value.id)throw new FinanceError('INVALID_RECORD');
 if(!Array.isArray(value.postings)||value.postings.length<2||value.postings.length>64)throw new FinanceError('INVALID_RECORD');
 const totals=new Map<string,bigint>(),ids=new Set<string>();
 const postings=value.postings.map((raw:unknown)=>{
  assertFields(raw,['id','ledgerAccountId','side','amount']);assertId(raw.id);assertId(raw.ledgerAccountId);
  if(ids.has(raw.id))throw new FinanceError('DUPLICATE_ID');ids.add(raw.id);
  const account=accounts.find(a=>a.id===raw.ledgerAccountId);if(!account)throw new FinanceError('REFERENCE_MISMATCH');scoped(value.profileId as string,account.profileId);
  const side=enumValue(raw.side,['DEBIT','CREDIT']);const money=Money.fromDTO(raw.amount);
  if(money.minor<=0n)throw new FinanceError('INVALID_RECORD');if(money.currency!==account.currency)throw new FinanceError('CURRENCY_MISMATCH');
  totals.set(money.currency,(totals.get(money.currency)??0n)+(side==='DEBIT'?money.minor:-money.minor));
  return Object.freeze({id:raw.id,ledgerAccountId:raw.ledgerAccountId,side,amount:money.toDTO()});
 });
 if([...totals.values()].some(n=>n!==0n))throw new FinanceError('UNBALANCED_JOURNAL');
 return Object.freeze({profileId:value.profileId,id:value.id,eventId:value.eventId,reversesJournalId:value.reversesJournalId,createdAt:utcInstant(value.createdAt),postings:Object.freeze(postings)});
}
export function ledgerBalance(account:LedgerAccount,postings:readonly Posting[]):Money{
 let minor=0n;for(const p of postings){if(p.ledgerAccountId!==account.id)continue;const m=Money.fromDTO(p.amount);if(m.currency!==account.currency)throw new FinanceError('CURRENCY_MISMATCH');minor+=p.side===account.normalSide?m.minor:-m.minor;}
 return Money.fromMinor(account.currency,minor);
}
export function reverseJournal(journal:Journal,reference:Readonly<{journalId:string;eventId:string;at:string}>):Journal{
 assertId(reference.journalId);assertId(reference.eventId);utcInstant(reference.at);
 if(reference.journalId===journal.id||reference.eventId===journal.eventId||journal.reversesJournalId!==null)throw new FinanceError('INVALID_TRANSITION');
 return Object.freeze({profileId:journal.profileId,id:reference.journalId,eventId:reference.eventId,reversesJournalId:journal.id,createdAt:reference.at,postings:Object.freeze(journal.postings.map((p,i)=>Object.freeze({...p,id:`${reference.journalId}:${i}`,side:p.side==='DEBIT'?'CREDIT' as const:'DEBIT' as const})))});
}
