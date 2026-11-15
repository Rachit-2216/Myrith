import { expect, test } from 'vitest';
import * as f from '../src/index';

export const instant = '2026-11-15T00:00:00.000Z';
export const accountInput = {profileId:'p',id:'a',kind:'SAVINGS',institutionRef:null,label:'共同 account',maskedIdentifier:'••1234',currency:'INR',status:'ACTIVE',sourceId:'source',createdAt:instant,updatedAt:instant} as const;
export const owner = (id:string) => ({profileId:'p',id,label:id,kind:'PERSON',createdAt:instant} as const);
export const ownership = (ownerId:string,share:string|null,role:'BENEFICIAL'|'GUARDIAN' = 'BENEFICIAL') => ({accountId:'a',ownerId,share,role,visibility:'MANAGE',recordedAt:instant} as const);

test('strict fields reject accessors, symbols, unknown keys and foreign prototypes without executing them',()=>{
  let calls=0; const accessor=Object.defineProperty({},'id',{get(){calls++;return 'a';}});
  for (const value of [accessor,{id:'a',extra:1},{id:'a',[Symbol()]:1},Object.create({id:'a'}),[]]) expect(()=>f.assertFields(value,['id'],[])).toThrow(f.FinanceError);
  expect(calls).toBe(0); expect(()=>f.assertFields({id:'a'},['id'],[])).not.toThrow();
});
test('IDs, UTC instants, dates and text are bounded and canonical',()=>{
  for (const id of ['',':x','é','x y','x'.repeat(129),1]) expect(()=>f.assertId(id)).toThrow(f.FinanceError);
  expect(()=>f.assertId('a_1:.-')).not.toThrow();
  for (const value of ['2026-02-30','2025-02-29','2026-1-01','2026-01-01T00:00:00Z']) expect(()=>f.financialDate(value)).toThrow();
  expect(f.financialDate('2024-02-29')).toBe('2024-02-29');
  expect(()=>f.utcInstant('2026-11-15T00:00:00Z')).toThrow(); expect(f.utcInstant(instant)).toBe(instant);
  for (const text of ['a\n','a\u007f','\ud800','x'.repeat(5),'']) expect(()=>f.safeText(text,4)).toThrow();
  expect(f.safeText('共同',4)).toBe('共同');
});
test('real and ledger accounts have separate derived classifications and strict currency/profile links',()=>{
  const account=f.createFinancialAccount(accountInput); expect(account.financialClass).toBe('ASSET'); expect(Object.isFrozen(account)).toBe(true);
  expect(f.createFinancialAccount({...accountInput,kind:'CREDIT_CARD'}).financialClass).toBe('LIABILITY');
  expect(()=>f.createFinancialAccount({...accountInput,fullAccountNumber:'secret'})).toThrow();
  const ledger=f.createLedgerAccount({profileId:'p',id:'ledger',financialAccountId:'a',class:'ASSET',subtype:'BANK',currency:'INR',label:'Bank',isPosition:true,status:'ACTIVE',createdAt:instant},account);
  expect(ledger.normalSide).toBe('DEBIT');
  expect(()=>f.createLedgerAccount({...ledger,id:'b',currency:'USD'},account)).toThrow();
  expect(()=>f.createLedgerAccount({...ledger,id:'b',profileId:'other'},account)).toThrow();
});
test('account lifecycle preserves identity, refuses reopening closed and never deletes',()=>{
  const account=f.createFinancialAccount(accountInput);
  const archived=f.transitionFinancialAccount(account,'ARCHIVED',instant); expect(f.transitionFinancialAccount(archived,'ACTIVE',instant).status).toBe('ACTIVE');
  const closed=f.transitionFinancialAccount(account,'CLOSED',instant); expect(()=>f.transitionFinancialAccount(closed,'ACTIVE',instant)).toThrow();
  expect(()=>f.transitionFinancialAccount(account,'ACTIVE','2026-01-01T00:00:00.000Z')).toThrow();
});
test('known ownership uses exact largest remainder with a residual bucket and no guardian money',()=>{
  const account=f.createFinancialAccount(accountInput); const owners=[owner('alice'),owner('bob'),owner('guardian')];
  const links=[ownership('alice','0.5'),ownership('bob','0.25'),ownership('guardian',null,'GUARDIAN')];
  const result=f.attributeOwnership(account,f.Money.fromMinor('INR',101n).toDTO(),owners,links);
  expect(result.household.minor).toBe('101'); expect(result.owners.find(x=>x.ownerId==='alice')?.amount?.minor).toBe('51');
  expect(result.owners.find(x=>x.ownerId==='bob')?.amount?.minor).toBe('25'); expect(result.unattributed.minor).toBe('25');
  expect(result.owners.find(x=>x.ownerId==='guardian')?.amount?.minor).toBe('0');
  expect(f.attributeOwnership(account,f.Money.fromMinor('INR',100n).toDTO(),[owner('alice'),owner('bob')],[ownership('alice',null),ownership('bob',null)]).owners.map(x=>x.amount)).toEqual([null,null]);
});
test('ownership rejects overflow, duplicate identity, cross profile, excess precision and mismatched money',()=>{
  const account=f.createFinancialAccount(accountInput);
  for (const links of [[ownership('alice','0.6'),ownership('bob','0.5')],[ownership('alice','0.5'),ownership('alice','0.5')],[ownership('alice','0.0000000000000000001')]]) expect(()=>f.attributeOwnership(account,{currency:'INR',minor:'1'},[owner('alice'),owner('bob')],links)).toThrow();
  expect(()=>f.attributeOwnership(account,{currency:'USD',minor:'1'},[owner('alice')],[ownership('alice','1')])).toThrow();
  expect(()=>f.attributeOwnership(account,{currency:'INR',minor:'1'},[{...owner('alice'),profileId:'other'}],[ownership('alice','1')])).toThrow();
});
