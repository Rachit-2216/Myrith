import {FINANCE_OPERATIONS,type FinanceOperation} from '@myrith/finance-core';
import {FINANCE_CHANNELS,FINANCE_VERIFY,financeFailure,type FinanceApi,type FinanceReply} from '../shared/finance-api';
import {isFinanceRequest,isSyntheticRequest,isFinanceReply} from '../shared/finance-contracts';
import {exactRecord} from '../shared/vault-contracts';
export function createFinanceBridge(invoke:(channel:string,payload:unknown)=>Promise<unknown>):FinanceApi{
 const methods:Record<string,(...args:unknown[])=>Promise<FinanceReply<unknown>>>={};
 for(const operation of [...FINANCE_OPERATIONS,'verifySynthetic'] as const){
  methods[operation]=async(...args)=>{
   const verify=operation==='verifySynthetic';if(args.length!==1||!exactRecord(args[0],verify?['session']:['session','input']))return financeFailure('INVALID_REQUEST');
   const payload={version:1,...args[0]};if(!(verify?isSyntheticRequest([payload]):isFinanceRequest(operation as FinanceOperation,[payload])))return financeFailure('INVALID_REQUEST');
   try{const reply=await invoke(verify?FINANCE_VERIFY:FINANCE_CHANNELS[operation as FinanceOperation],payload);return isFinanceReply(reply)?reply:financeFailure('STORAGE_UNAVAILABLE');}catch{return financeFailure('STORAGE_UNAVAILABLE');}
  };
 }
 return Object.freeze(methods) as FinanceApi;
}
