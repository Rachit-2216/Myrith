import { useState, type FormEvent } from "react";
import { Button, TextInput } from "../components/ui";
import { useOptionalVault } from "./Vault";
import { validatePassphrase } from "./passphrase";
export function VaultForm({ mode, onBack, onDone }: { mode: "create" | "unlock" | "restore" | "change" | "backup"; onBack?: () => void; onDone?: () => void }) {
  const vault = useOptionalVault();
  const [name, setName] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [newPassphrase, setNewPassphrase] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const newSecret = mode === "create" || mode === "change" || mode === "restore";
  const phraseLabel = mode === "change" ? "Current passphrase" : mode === "restore" ? "Backup passphrase" : mode === "backup" ? "Backup passphrase" : "Passphrase";
  const labels = {create:"Create vault", unlock:"Unlock vault", restore:"Choose backup and restore", change:"Change passphrase", backup:"Save encrypted backup"};
  async function submit(event: FormEvent) {
    event.preventDefault();
    const chosen = mode === "create" ? passphrase : newPassphrase;
    if (mode === "create" && !name.trim()) { setError("Enter a profile name."); return; }
    const invalid = newSecret ? validatePassphrase(chosen) : mode === "backup" ? validatePassphrase(passphrase) : "";
    if (invalid) { setError(invalid); return; }
    if ((newSecret || mode === "backup") && confirmation !== (mode === "backup" ? passphrase : chosen)) { setError("Passphrases do not match."); return; }
    if ((newSecret || mode === "backup") && !acknowledged) { setError(mode === "change" ? "Confirm that old copies and backups remain valid." : "Confirm that you understand the recovery responsibility."); return; }
    setError("");
    const status = vault?.status;
    const session = status?.profile ? {profileId:status.profile.id, epoch:status.epoch} : null;
    const old = passphrase; const next = chosen;
    // Clear rendered credentials before crossing the asynchronous IPC boundary.
    setPassphrase(""); setNewPassphrase(""); setConfirmation(""); setShow(false);
    const success = await vault?.run(api => {
      if (mode === "create") return api.create({name:name.trim(),passphrase:old});
      if (mode === "unlock") return api.unlock({passphrase:old});
      if (mode === "restore") return api.restore({backupPassphrase:old,newPassphrase:next});
      if (!session) return Promise.resolve({ok:false,error:{code:"VAULT_LOCKED",message:""}});
      if (mode === "change") return api.changePassphrase({session,oldPassphrase:old,newPassphrase:next});
      return api.backup({session,passphrase:old});
    });
    if (success) onDone?.();
  }
  return <form className="stack vault-form" onSubmit={event => void submit(event)} autoComplete="off">
    {mode === "create" && <><h1>Create your personal vault</h1><TextInput label="Profile name" value={name} maxLength={80} autoFocus onChange={e => setName(e.target.value)} /></>}
    {mode === "restore" && <><h1>Restore an encrypted backup</h1><p className="muted small-copy">Choose a MYRITH backup using the trusted desktop dialog. MYRITH verifies the backup before replacing the current vault and retains one encrypted previous generation.</p></>}
    <TextInput label={phraseLabel} type={show ? "text" : "password"} value={passphrase} maxLength={2048} required autoFocus={mode !== "create"} autoComplete={mode === "unlock" || mode === "change" ? "current-password" : "new-password"} onChange={e => setPassphrase(e.target.value)} />
    {(mode === "change" || mode === "restore") && <TextInput label="New vault passphrase" type={show ? "text" : "password"} value={newPassphrase} maxLength={2048} autoComplete="new-password" required onChange={e => setNewPassphrase(e.target.value)} />}
    {(newSecret || mode === "backup") && <TextInput label="Confirm passphrase" type={show ? "text" : "password"} value={confirmation} maxLength={2048} autoComplete="new-password" required onChange={e => setConfirmation(e.target.value)} description="Use 12 to 1024 characters. Spaces and Unicode are welcome; passphrases are used exactly as entered." />}
    <label className="vault-check"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} />Show passphrases</label>
    {(mode === "create" || mode === "restore" || mode === "backup") && <label className="vault-check"><input type="checkbox" checked={acknowledged} onChange={e => setAcknowledged(e.target.checked)} /><span>I understand that losing the passphrase and recovery material can permanently prevent access. MYRITH cannot reset it.</span></label>}
    {mode === "change" && <p className="muted small-copy">This changes protection of your vault key; it does not rotate the data key. Existing encrypted backups keep their original backup passphrases.</p>}
    {mode === "change" && <label className="vault-check"><input type="checkbox" checked={acknowledged} onChange={e => setAcknowledged(e.target.checked)} /><span>I understand that old backups remain valid and changing this passphrase cannot revoke earlier vault copies.</span></label>}
    {mode === "backup" && <p className="muted small-copy">Choose an independent backup passphrase. Save it separately; you will need it to restore this encrypted file.</p>}
    {error && <p className="validation" role="alert">{error}</p>}
    {vault?.error && <p className="validation" role="alert">{vault.error}</p>}
    <Button type="submit" variant="primary" busy={!!vault?.busy} disabled={!vault?.api || (mode === "unlock" && (vault.status?.retryAfter ?? 0) > 0)}>{labels[mode]}</Button>
    {mode === "unlock" && (vault?.status?.retryAfter ?? 0) > 0 && <p role="status" className="muted small-copy">Please wait before trying again. Retry in {Math.ceil((vault?.status?.retryAfter ?? 0)/1000)} seconds.</p>}
    {onBack && <Button type="button" variant="ghost" onClick={onBack}>Back</Button>}
  </form>;
}
