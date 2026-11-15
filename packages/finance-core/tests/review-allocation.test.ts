import {it,expect} from 'vitest';
import {Money,allocationSummary,validateAllocation,allocationTransition,compareBalances,matchObservations} from '../src/index';
const at='2026-11-15T00:00:00.000Z';
const allocation={profileId:'p',id:'reserve',accountId:'b',ownerId:null,purpose:'Travel',amount:{currency:'INR',minor:'2000000'},effectiveDate:'2026-11-15',status:'EARMARKED',goalRef:null,paymentEventId:null,createdAt:at,updatedAt:at} as const;
it('earmarks existing money without changing account or ledger value',()=>{
 const a=validateAllocation(allocation);const s=allocationSummary({accountId:'b',balance:Money.parse('INR','60000').toDTO(),balanceState:'KNOWN',allocations:[a],asOf:'2026-11-15'});
 expect(s.earmarked.minor).toBe('2000000');expect(s.unallocated?.minor).toBe('4000000');expect(s.balance?.minor).toBe('6000000');
 expect(allocationSummary({accountId:'b',balance:null,balanceState:'MISSING',allocations:[a],asOf:'2026-11-15'}).unallocated).toBeNull();
 expect(allocationSummary({accountId:'b',balance:Money.parse('INR','10000').toDTO(),balanceState:'STALE',allocations:[a],asOf:'2026-11-15'})).toMatchObject({unallocated:null,overAllocated:true});
 expect(allocationSummary({accountId:'b',balance:Money.parse('INR','60000').toDTO(),balanceState:'KNOWN',allocations:[allocationTransition(a,'RELEASED',at)],asOf:'2026-11-15'}).earmarked.minor).toBe('0');
 expect(()=>allocationTransition(a,'RECONCILED',at)).toThrow();
 expect(()=>allocationTransition({...a,createdAt:'2026-11-10T00:00:00.000Z'},'COMMITTED','2026-11-11T00:00:00.000Z')).toThrow();
});
it('reports exact discrepancy and never invents an adjustment',()=>{
 expect(compareBalances(Money.parse('INR','80000').toDTO(),Money.parse('INR','77500').toDTO())).toEqual({state:'DISCREPANCY',difference:{currency:'INR',minor:'250000'}});
 expect(compareBalances(null,Money.parse('INR','77500').toDTO())).toEqual({state:'MISSING',difference:null});
});
it('amount and date alone only suggest review; reference and account explain stronger matching',()=>{
 const left={sourceId:'l',accountScope:'a',reference:null,counterpartyScope:null,date:'2026-11-15',amount:Money.parse('INR','100').toDTO(),direction:'OUT'} as const;
 expect(matchObservations(left,{...left,sourceId:'r'})).toMatchObject({status:'NEEDS_REVIEW',reasons:['AMOUNT_DATE_ONLY']});
 expect(matchObservations({...left,reference:'ref'}, {...left,sourceId:'r',reference:'ref'})).toMatchObject({status:'CANDIDATE_MATCH',confidence:95});
 expect(matchObservations({...left,reference:'ref'}, {...left,sourceId:'r',reference:'ref',accountScope:'other'})).toMatchObject({status:'CONFLICT'});
 expect(matchObservations({...left,reference:'ref'}, {...left,sourceId:'r',reference:'ref',amount:Money.parse('INR','101').toDTO()})).toMatchObject({status:'CONFLICT'});
});
