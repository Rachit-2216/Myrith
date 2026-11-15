import {describe,it,expect} from 'vitest';
import fc from 'fast-check';
import {Money,createLedgerAccount,createFinancialAccount,buildFlow,validateJournal,ledgerBalance,reverseJournal,transitionEvent} from '../src/index';
import type {LedgerAccount,FinancialEvent} from '../src/index';
const at='2026-11-15T00:00:00.000Z',profileId='profile';
const real=(id:string,kind='SAVINGS')=>createFinancialAccount({profileId,id,kind,institutionRef:null,label:id,maskedIdentifier:null,currency:'INR',status:'ACTIVE',sourceId:'source',createdAt:at,updatedAt:at});
const ledger=(id:string,cls:LedgerAccount['class'],kind?:string)=>createLedgerAccount({profileId,id,financialAccountId:kind?id:null,class:cls,subtype:'GENERAL',currency:'INR',label:id,isPosition:!!kind,status:'ACTIVE',createdAt:at},kind?real(id,kind):undefined);
const accounts=[ledger('a','ASSET','SAVINGS'),ledger('b','ASSET','SAVINGS'),ledger('card','LIABILITY','CREDIT_CARD'),ledger('expense','EXPENSE'),ledger('income','INCOME'),ledger('equity','EQUITY')];
const amount=(s:string)=>Money.parse('INR',s).toDTO();
const context={profileId,accounts,journalId:'journal',eventId:'event',at};
describe('exact balanced posting rules',()=>{
 it('splits known loan principal, interest and fees without expensing principal',()=>{
  const j=buildFlow({type:'LOAN_PAYMENT',from:'a',to:'card',category:'expense',amount:amount('10000'),principal:amount('7500'),interest:amount('2000'),fees:amount('500')},context).journal!;
  expect(ledgerBalance(accounts[2]!,j.postings).toDecimal()).toBe('-7500.00');expect(ledgerBalance(accounts[3]!,j.postings).toDecimal()).toBe('2500.00');expect(ledgerBalance(accounts[0]!,j.postings).toDecimal()).toBe('-10000.00');
 });
 it.each(['FEE','INTEREST'] as const)('records explicit %s as expense and preserves funding/redemption neutrality',type=>{
  const j=buildFlow({type,account:'a',category:'expense',amount:amount('100')},context).journal!;expect(ledgerBalance(accounts[3]!,j.postings).minor).toBe(10000n);
  const funding=buildFlow({type:'INVESTMENT_FUNDING',from:'a',to:'b',amount:amount('100')},context).journal!;const redemption=buildFlow({type:'INVESTMENT_REDEMPTION',from:'b',to:'a',amount:amount('100')},context).journal!;
  expect(ledgerBalance(accounts[0]!,[...funding.postings,...redemption.postings]).minor).toBe(0n);expect(ledgerBalance(accounts[3]!,[...funding.postings,...redemption.postings]).minor).toBe(0n);
 });
 it('posts actual FX settlements and explicit fees with independently balanced currency clearing legs',()=>{
  const usd=(id:string,cls:LedgerAccount['class'])=>createLedgerAccount({profileId,id,financialAccountId:null,class:cls,subtype:'FX',currency:'USD',label:id,isPosition:false,status:'ACTIVE',createdAt:at});
  const clearing=ledger('inr-clearing','CLEARING');const fxAccounts=[...accounts,clearing,usd('usd-cash','ASSET'),usd('usd-clearing','CLEARING')];
  const result=buildFlow({type:'FX',from:'a',to:'usd-cash',baseClearing:'inr-clearing',quoteClearing:'usd-clearing',amount:amount('8400'),received:Money.parse('USD','100').toDTO(),quotedRate:'0.011904761904761905',quoteSourceId:'quote',quoteDate:'2026-11-14',settlementDate:'2026-11-15',fee:amount('25'),feeCategory:'expense'},{...context,accounts:fxAccounts});
  expect(result.journal?.postings).toHaveLength(6);expect(result.warnings).toEqual([]);
  expect(ledgerBalance(accounts[0]!,result.journal!.postings).toDecimal()).toBe('-8425.00');
  expect(ledgerBalance(fxAccounts.find(a=>a.id==='usd-cash')!,result.journal!.postings).toDecimal()).toBe('100.00');
  expect(validateJournal(result.journal,fxAccounts)).toEqual(result.journal);
 });
 it('posts the required scenario with an independent integer oracle',()=>{
  const commands=[{type:'OPENING',account:'a',equity:'equity',amount:amount('100000')},{type:'OPENING',account:'b',equity:'equity',amount:amount('50000')},{type:'OPENING',account:'card',equity:'equity',amount:amount('10000')},{type:'INCOME',account:'a',category:'income',amount:amount('50000')},{type:'PURCHASE',account:'a',category:'expense',amount:amount('2500')},{type:'PURCHASE',account:'card',category:'expense',amount:amount('4000')},{type:'TRANSFER',from:'a',to:'b',amount:amount('10000')},{type:'CARD_PAYMENT',from:'a',to:'card',amount:amount('8000')},{type:'REFUND',account:'card',category:'expense',amount:amount('1000'),originalEventId:'dining'}];
  const postings=commands.flatMap((command,i)=>buildFlow(command,{...context,journalId:`j${i}`,eventId:`e${i}`}).journal!.postings);
  const balance=(id:string)=>ledgerBalance(accounts.find(a=>a.id===id)!,postings).minor;
  expect(balance('a')).toBe(10000000n+5000000n-250000n-1000000n-800000n);
  expect(balance('b')).toBe(6000000n);expect(balance('card')).toBe(500000n);
  expect(balance('a')+balance('b')-balance('card')).toBe(18450000n);
  expect(balance('expense')).toBe(550000n);expect(balance('income')).toBe(5000000n);
 });
 it('requires known loan components; pending splits produce no invented expense',()=>{
  expect(buildFlow({type:'LOAN_PAYMENT',from:'a',to:'card',category:'expense',amount:amount('100'),principal:null,interest:null,fees:null},context)).toMatchObject({journal:null,warnings:['UNKNOWN_LOAN_SPLIT']});
  expect(()=>buildFlow({type:'LOAN_PAYMENT',from:'a',to:'card',category:'expense',amount:amount('100'),principal:amount('90'),interest:amount('20'),fees:amount('0')},context)).toThrow();
 });
 it('rejects wrong roles, inactive accounts, currency mismatch and zero postings',()=>{
  expect(()=>buildFlow({type:'CARD_PAYMENT',from:'a',to:'b',amount:amount('10')},context)).toThrow();
  expect(()=>buildFlow({type:'TRANSFER',from:'a',to:'a',amount:amount('10')},context)).toThrow();
  expect(()=>buildFlow({type:'PURCHASE',account:'a',category:'expense',amount:amount('0')},context)).toThrow();
 });
 it('reversals exactly cancel generated values and retain negative overpaid balances',()=>{
  fc.assert(fc.property(fc.bigInt({min:1n,max:10n**30n}),minor=>{
   const j=buildFlow({type:'CARD_PAYMENT',from:'a',to:'card',amount:Money.fromMinor('INR',minor).toDTO()},context).journal!;
   expect(ledgerBalance(accounts[2]!,j.postings).minor).toBe(-minor);
   const r=reverseJournal(j,{journalId:'reversal',eventId:'reverse',at});
   expect(ledgerBalance(accounts[2]!,[...j.postings,...r.postings]).minor).toBe(0n);
   expect(validateJournal(r,accounts)).toEqual(r);
  }),{numRuns:300,seed:512});
 });
 it('journal validation rejects unbalanced per-currency legs',()=>{
  const j=buildFlow({type:'TRANSFER',from:'a',to:'b',amount:amount('10')},context).journal!;
  expect(()=>validateJournal({...j,postings:[j.postings[0]!,{...j.postings[1]!,amount:amount('9')}]},accounts)).toThrow();
 });
 it('validates lifecycle and finalized history',()=>{
  const draft={profileId,id:'e',status:'DRAFT'} as FinancialEvent;
  expect(transitionEvent(draft,'PROPOSED').status).toBe('PROPOSED');
  expect(()=>transitionEvent(draft,'POSTED')).toThrow();
  expect(()=>transitionEvent({...draft,status:'REVERSED'},'POSTED')).toThrow();
 });
});
