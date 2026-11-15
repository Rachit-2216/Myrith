import {useEffect,useRef,useState} from 'react';
import {Button,Badge} from '../components/ui';
import {SettingsCard,Fact} from '../settings/common';
import {useOptionalVault} from './Vault';
import type {FinanceApi,FinanceStatus,SyntheticReport} from '../../shared/finance-api';
import {Money} from '@myrith/finance-core';
export function FinancialCoreSettings({api=window.myrith?.finance}:{api?:FinanceApi}){
 const vault=useOptionalVault(),status=vault?.status;
 const profileId=status?.profile?.id,epoch=status?.epoch,unlocked=status?.state==='UNLOCKED'&&status.workspace==='personal';
 const [core,setCore]=useState<FinanceStatus|null>(null),[report,setReport]=useState<SyntheticReport|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const generation=useRef(0);
 useEffect(()=>{
  const current=++generation.current;setCore(null);setReport(null);setError('');setBusy(false);
  if(unlocked&&profileId&&epoch!==undefined&&api)void api.getStatus({session:{profileId,epoch},input:{}}).then(reply=>{if(current!==generation.current)return;if(reply.ok)setCore(reply.data);else setError(reply.error.message);});
  return()=>{generation.current++;};
 },[api,unlocked,profileId,epoch]);
 const check=async()=>{
  if(!api||!unlocked||!profileId||epoch===undefined||busy)return;const current=generation.current;setBusy(true);setError('');setReport(null);
  try{const reply=await api.verifySynthetic({session:{profileId,epoch}});if(current!==generation.current)return;if(reply.ok)setReport(reply.data);else setError(reply.error.message);}
  catch{if(current===generation.current)setError('The local check could not finish. Try again.');}
  finally{if(current===generation.current)setBusy(false);}
 };
 return <SettingsCard title="Financial core" description="Exact money, linked evidence and balanced financial records in your encrypted vault.">
  {unlocked?<>
   <Fact label="Storage" value={core?'Encrypted relational storage · ready':'Checking local storage…'}/>
   {core&&<><Fact label="Your records" value={`${core.counts.account} accounts · ${core.counts.event} events · ${core.counts.balance+core.counts.valuation} observations`}/><Fact label="Evidence" value={`${core.counts.source} sources · ${core.counts.allocation} allocations`}/></>}
   <div className="row wrap"><Button busy={busy} disabled={!api||busy} onClick={()=>void check()}>Run synthetic core check</Button><Badge tone="positive">Local only</Badge></div>
   <p className="muted small-copy">Uses isolated fictional records to check exact postings, encrypted persistence, restart, backup and restore, and locked access. Your Personal records stay in their own vault.</p>
   {busy&&<p role="status">Checking isolated encrypted vaults…</p>}
   {report&&<div role="status" className="stack"><p><strong>Synthetic check passed</strong> · {report.checks.length} checks</p><Fact label="Synthetic net worth" value={Money.fromDTO(report.values.netWorth).format('en-IN')}/><Fact label="Synthetic expense" value={Money.fromDTO(report.values.netExpense).format('en-IN')}/><p className="muted small-copy">Fictional results · derived from the ledger. Synthetic vault files have been removed.</p></div>}
   {error&&<p role="alert" className="validation">{error}</p>}
  </>:<p className="muted small-copy">Unlock Personal to inspect protected storage or run the isolated synthetic check.</p>}
 </SettingsCard>;
}
