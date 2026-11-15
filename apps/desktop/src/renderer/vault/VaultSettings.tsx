import { useState } from "react";
import { Badge, Button, Dialog, Select } from "../components/ui";
import { Fact, SettingRow, SettingsCard } from "../settings/common";
import { useOptionalVault } from "./Vault";
import { VaultForm } from "./VaultForm";
import {FinancialCoreSettings} from './FinancialCoreSettings';
export function VaultSettings() {
  const vault = useOptionalVault();
  const [dialog, setDialog] = useState<"change" | "backup" | null>(null);
  const [success,setSuccess] = useState("");
  const status = vault?.status;
  const personal = status?.workspace === "personal" && status.state === "UNLOCKED";
  const session = status?.profile ? {profileId:status.profile.id,epoch:status.epoch} : null;
  return <div className="stack settings-body">
    <FinancialCoreSettings />
    <SettingsCard title="Protected local storage" description="Security is enforced by the trusted desktop runtime.">
      <Fact label="Workspace" value={personal ? "Personal vault" : "Demo · fictional data"} /><Fact label="Vault" value={status?.hasVault ? personal ? "Unlocked · encrypted SQLite storage" : "Locked · inaccessible from Demo" : "Not initialized"} /><Fact label="Unlock method" value="Passphrase only · no automatic OS unlock" />
      <Fact label="Credential protection" value={status?.credentialProtection ? "Operating-system protection available for internal credentials" : "Unavailable · credentials cannot be saved"} />
      {personal ? <><SettingRow title="Automatic lock" description="The trusted runtime locks after inactivity, on system suspend or OS lock, and after restart."><Select label="Automatic lock" value={String(status.autoLockMinutes)} onChange={value => { if(session) void vault?.run(api => api.setAutoLock({session,minutes:Number(value)})); }} options={[1,5,15,30].map(value => ({value:String(value),label:`${value} ${value === 1 ? "minute" : "minutes"}`}))} /></SettingRow><div className="row wrap"><Button busy={!!vault?.busy} onClick={() => void vault?.run(api => api.lock())}>Lock Now</Button><Button onClick={() => {setSuccess("");setDialog("change");}}>Change passphrase</Button></div></> : <Button busy={!!vault?.busy} variant="primary" onClick={() => void vault?.run(api => api.selectWorkspace("personal"))}>Enter Personal</Button>}
      <p className="muted small-copy mt-4">Encryption protects files at rest. An unlocked workspace or a compromised operating system can expose information. Keep this device secure.</p>
    </SettingsCard>
    <SettingsCard title="Backups & recovery" description="Encrypted portable backups are protected with a separate backup passphrase.">
      <Fact label="Backup format" value="MYRITH encrypted backup · version 1" /><Fact label="Last successful backup" value={status?.lastBackupAt ? new Date(status.lastBackupAt).toLocaleString() : "No backup recorded"} /><Fact label="Storage location" value="Local application data · managed by MYRITH" />
      <p className="muted small-copy">Losing your vault passphrase and recovery material can permanently prevent access. Keep a verified encrypted backup and its passphrase separately. Existing backups remain valid after a vault passphrase change.</p>
      {personal ? <><div className="row wrap"><Button onClick={() => {setSuccess("");setDialog("backup");}}>Create encrypted backup</Button><Button busy={!!vault?.busy} onClick={() => void vault?.run(api => api.lock())}>Lock to restore backup</Button></div><p className="muted small-copy">Restoring requires a locked vault. Lock now, then choose Restore encrypted backup on the access screen.</p></> : <p className="muted small-copy">Enter Personal to unlock or restore a vault. Demo Mode cannot create or modify protected backups.</p>}
    </SettingsCard>
    {success && <p role="status">{success}</p>}
    {vault?.error && !dialog && <p className="validation" role="alert">{vault.error}</p>}
    <Dialog open={dialog !== null} onOpenChange={open => {if(!open)setDialog(null);}} title={dialog === "change" ? "Change vault passphrase" : "Create encrypted backup"} description="Credentials are used locally and never saved by this interface.">{dialog && <VaultForm key={dialog} mode={dialog} onDone={() => {setSuccess(dialog === "change" ? "Vault passphrase changed. Existing backups retain their original passphrases." : "Encrypted backup saved.");setDialog(null);}} />}</Dialog>
  </div>;
}
export function VaultProfiles() {
  const vault = useOptionalVault();
  const status = vault?.status;
  const personal = status?.workspace === "personal";
  return <div className="stack settings-body"><SettingsCard title="Local profile" description="One personal vault on this computer. Demo Mode is a separate fictional workspace."><div className="profile-preview"><span className="workspace-avatar">{personal ? status?.profile?.label.slice(0,1) : "D"}</span><div><h3>{personal ? status?.profile?.label : "Demo workspace"}</h3><p className="muted small-copy">{personal ? "Private local profile · encrypted vault" : "Fictional Maya Rao · no personal records"}</p></div><Badge>{personal ? "Personal" : "Demo"}</Badge></div><Fact label="Personal vault" value={status?.hasVault ? personal ? "Unlocked" : "Locked" : "Not created"} /><Button busy={!!vault?.busy} onClick={() => void vault?.run(api => api.selectWorkspace(personal ? "demo" : "personal"))}>{personal ? "Switch to Demo" : "Enter Personal"}</Button></SettingsCard><SettingsCard title="Household access" description="Household sharing and invitations are not available. This build supports one local personal profile."><Fact label="Sharing" value="No access granted" /></SettingsCard>{vault?.error && <p className="validation" role="alert">{vault.error}</p>}</div>;
}
export function TrustedPrivacySummary() {
  const vault = useOptionalVault();
  if(!vault) return null;
  return <SettingsCard title="Trusted privacy boundary" description="Financial context is denied to external destinations by default, independently of the interface previews below."><Fact label="Raw statements & private financial data" value="Cloud and agent destinations denied by default" /><Fact label="Cloud financial summaries" value="Denied · no consent runtime connected" /><Fact label="Provider connections" value="None · no provider receives vault access" /><Fact label="Local inference" value="Requires verification · installation is not authorization" /><p className="muted small-copy">The desktop application blocks unapproved context through its trusted gateway. This is not a system-wide firewall. The twelve scope previews below grant no runtime access.</p><h3>Recent security events</h3>{vault.status?.events.length ? <ul className="vault-events">{vault.status.events.slice(0,8).map((event,index) => <li key={`${event.at}:${index}`}><span>{event.event.replaceAll("_"," ")}</span><time dateTime={event.at}>{new Date(event.at).toLocaleString()}</time></li>)}</ul> : <p className="muted small-copy">No security events in this session.</p>}</SettingsCard>;
}
