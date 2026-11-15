import {randomBytes,randomUUID} from 'node:crypto';
import {join,relative,isAbsolute,sep} from 'node:path';
import {rm,realpath} from 'node:fs/promises';
import {VaultController} from '../vault/controller';
import {privateDirectory} from '../vault/files';
import type {StorageFactory} from '../vault/storage';
import type {CredentialStore} from '../vault/credentials';
import type {VaultSession} from '../../shared/vault-types';
import type {SyntheticReport} from '../../shared/finance-api';
import {runFinancialScenario,verifyFinancialScenario,type ScenarioBalances} from './scenario';
/** Real services, independent encrypted vaults and real backup wrapper. There
 * is no renderer-supplied fixture, path, passphrase, financial record or SQL. */
export function qualifyFinancialCore(parent:VaultController,session:VaultSession,storage:StorageFactory,credentials:CredentialStore):Promise<SyntheticReport>{
 return parent.qualifySynthetic(session,async assertCurrent=>{
  const directory=join(parent.root,`qualification-${randomUUID()}`);await privateDirectory(directory);
  const sourceRoot=join(directory,'source'),restoredRoot=join(directory,'restored');
  const controllers:VaultController[]=[];const secrets=[randomBytes(48),randomBytes(48),randomBytes(48)];
  const pass=()=>secrets[0]!.toString('base64'),backupPass=()=>secrets[1]!.toString('base64'),restoredPass=()=>secrets[2]!.toString('base64');
  const controller=async(root:string)=>{const c=new VaultController({root,storage,credentials,classification:'SYNTHETIC'});controllers.push(c);await c.initialize();assertCurrent();return c;};
  try{
   const source=await controller(sourceRoot);await source.create('Synthetic financial qualification',pass());assertCurrent();const initialSession=source.session();
   const execute=async(op:Parameters<typeof source.finance>[1],input:unknown)=>{assertCurrent();const result=await source.finance(initialSession,op,input);assertCurrent();return result;};
   const result=await runFinancialScenario(execute,initialSession.profileId);assertCurrent();
   await source.lock();assertCurrent();let denied=false;try{await source.finance(initialSession,'getBalances',{asOf:'2026-11-15'});}catch{denied=true;}if(!denied)throw new Error('Synthetic lock verification failed');
   const restarted=await controller(sourceRoot);await restarted.unlock(pass());assertCurrent();verifyFinancialScenario(await restarted.finance(restarted.session(),'getBalances',{asOf:'2026-11-15'}) as ScenarioBalances);
   const backupPath=join(directory,'synthetic.myrith-backup');await restarted.backupTo(restarted.session(),backupPath,backupPass());assertCurrent();await restarted.lock();
   const restored=await controller(restoredRoot);await restored.restoreFrom(backupPath,backupPass(),restoredPass(),false);assertCurrent();await restored.unlock(restoredPass());assertCurrent();verifyFinancialScenario(await restored.finance(restored.session(),'getBalances',{asOf:'2026-11-15'}) as ScenarioBalances);
   const money=(minor:string)=>({currency:'INR' as const,minor});
   return {classification:'SYNTHETIC',passed:true,checks:['Posting rules','Encrypted persistence','Restart','Backup and restore','Locked access'].map(name=>({name:name as SyntheticReport['checks'][number]['name'],passed:true})),values:{bankA:money(result.bankA),bankB:money(result.bankB),cardLiability:money(result.cardLiability),netWorth:money(result.netWorth),income:money(result.income),netExpense:money(result.netExpense),earmarked:money(result.earmarked),unallocated:money(result.unallocated)}};
  }finally{
   for(const c of controllers)await c.lock().catch(()=>undefined);for(const secret of secrets)secret.fill(0);
   // Delete only this function's fresh, resolved child; never enumerate/sweep
   // arbitrary data roots or unknown recovery generations.
   const base=await realpath(parent.root),target=await realpath(directory);const rel=relative(base,target);
   if(rel&&rel!=='..'&&!rel.startsWith(`..${sep}`)&&!isAbsolute(rel))await rm(target,{recursive:true,force:true});
  }
 });
}
