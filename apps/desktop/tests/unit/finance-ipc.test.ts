import {describe,it,expect,vi} from 'vitest';
import {FINANCE_OPERATIONS,FinanceError} from '@myrith/finance-core';
import {createFinanceHandlers} from '../../src/main/finance/ipc';
import {createFinanceBridge} from '../../src/preload/finance-bridge';
import {boundedFinanceValue,isFinanceRequest} from '../../src/shared/finance-contracts';
import {FINANCE_CHANNELS} from '../../src/shared/finance-api';
import type {VaultController} from '../../src/main/vault/controller';
const session={profileId:'a0b34eb8-1d97-4b53-bfe4-57a39d13294e',epoch:3};
function fixture(){const frame={url:'myrith://app/index.html#/'},contents={mainFrame:frame,isDestroyed:()=>false};const finance=vi.fn(async()=>({}));const verifySynthetic=vi.fn();const handlers=createFinanceHandlers({controller:{finance} as unknown as VaultController,currentContents:()=>contents,devServerUrl:'',verifySynthetic});return {handlers,finance,verifySynthetic,frame,contents,event:{sender:contents,senderFrame:frame}};}
describe('financial capability boundary',()=>{
 it('has only named capabilities and rejects untrusted contents and subframes before services',async()=>{
  const f=fixture();for(const event of [{sender:{...f.contents},senderFrame:f.frame},{sender:f.contents,senderFrame:{...f.frame}},{sender:f.contents,senderFrame:null}])expect(await f.handlers[FINANCE_CHANNELS.getStatus]!(event,{version:1,session,input:{}})).toMatchObject({ok:false,error:{code:'OPERATION_NOT_AUTHORIZED'}});
  expect(f.finance).not.toHaveBeenCalled();expect(f.handlers['myrith:finance:runSql']).toBeUndefined();expect(f.handlers['myrith:finance:updateBalance']).toBeUndefined();
 });
 it('rejects extra fields, accessors, cycles, exotic objects and oversized data',async()=>{
  const f=fixture();expect(await f.handlers[FINANCE_CHANNELS.getBalances]!(f.event,{version:1,session,input:{asOf:'2026-11-15',sql:'SELECT 1'}})).toMatchObject({ok:false,error:{code:'INVALID_REQUEST'}});
  const cycle:Record<string,unknown>={};cycle.self=cycle;for(const v of [cycle,new Date(),new Map(),{get secret(){throw new Error('No getter may run');}}, {secret:'x'.repeat(70000)}])expect(boundedFinanceValue(v)).toBe(false);
  const amount={currency:'INR',minor:'100'};expect(boundedFinanceValue({knownNetWorth:amount,netWorth:amount})).toBe(true);
  expect(isFinanceRequest('getStatus',[{version:1,session,input:{profileId:'other'}}])).toBe(false);expect(f.finance).not.toHaveBeenCalled();
 });
 it('uses finite static errors and never forwards financial exception text',async()=>{
  const f=fixture();f.finance.mockRejectedValueOnce(new Error('PRIVATE_CANARY ₹120000'));let reply=await f.handlers[FINANCE_CHANNELS.getStatus]!(f.event,{version:1,session,input:{}});expect(reply).toMatchObject({ok:false,error:{code:'STORAGE_UNAVAILABLE'}});expect(JSON.stringify(reply)).not.toContain('CANARY');
  f.finance.mockRejectedValueOnce(new FinanceError('CURRENCY_MISMATCH'));reply=await f.handlers[FINANCE_CHANNELS.getStatus]!(f.event,{version:1,session,input:{}});expect(reply).toMatchObject({ok:false,error:{code:'CURRENCY_MISMATCH'}});
 });
 it('preload is frozen, bounds requests and sanitizes malformed replies',async()=>{
  const invoke=vi.fn(async()=>({ok:false,error:{code:'UNKNOWN',message:'PRIVATE_CANARY'}}));const bridge=createFinanceBridge(invoke);expect(Object.isFrozen(bridge)).toBe(true);expect(Object.keys(bridge)).toEqual([...FINANCE_OPERATIONS,'verifySynthetic']);
  expect(await bridge.getStatus({session,input:{}})).toMatchObject({ok:false,error:{code:'STORAGE_UNAVAILABLE'}});
  expect(await Reflect.apply(bridge.getStatus,undefined,[{session,input:{},path:'C:/untrusted'}])).toMatchObject({ok:false,error:{code:'INVALID_REQUEST'}});expect(invoke).toHaveBeenCalledTimes(1);
 });
});
