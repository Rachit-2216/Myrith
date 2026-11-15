import {FINANCE_OPERATIONS,FinanceError} from '@myrith/finance-core';
import {FINANCE_CHANNELS,FINANCE_VERIFY,financeFailure,type FinanceReply,type SyntheticReport} from '../../shared/finance-api';
import {isFinanceRequest,isSyntheticRequest,isFinanceReply} from '../../shared/finance-contracts';
import {VaultError,type VaultSession} from '../../shared/vault-types';
import {isTrustedSender,type RuntimeContents,type RuntimeEvent} from '../policy';
import type {VaultController} from '../vault/controller';
export function createFinanceHandlers(services:{controller:VaultController;currentContents:()=>RuntimeContents|null;devServerUrl:string;verifySynthetic:(session:VaultSession)=>Promise<SyntheticReport>}){
 const handlers:Record<string,(event:RuntimeEvent,...args:unknown[])=>Promise<FinanceReply<unknown>>>={};
 for(const operation of [...FINANCE_OPERATIONS,'verifySynthetic'] as const){const verify=operation==='verifySynthetic';handlers[verify?FINANCE_VERIFY:FINANCE_CHANNELS[operation]]=async(event,...args)=>{
  if(!isTrustedSender(event,services.currentContents(),services.devServerUrl))return financeFailure('OPERATION_NOT_AUTHORIZED');
  if(!(verify?isSyntheticRequest(args):isFinanceRequest(operation,args)))return financeFailure('INVALID_REQUEST');
  const p=args[0] as {session:VaultSession;input:unknown};
  try{const data=verify?await services.verifySynthetic(p.session):await services.controller.finance(p.session,operation,p.input);const reply={ok:true as const,data};return isFinanceReply(reply)?reply:financeFailure('STORAGE_UNAVAILABLE');}
  catch(error){return financeFailure(error instanceof VaultError||error instanceof FinanceError?error.code:'STORAGE_UNAVAILABLE');}
 };}
 return handlers;
}
