import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { FileOperationResult, VaultApi } from "../../shared/vault-api";
import { vaultErrorMessages, type VaultReply, type VaultStatus } from "../../shared/vault-types";
import { Mark } from "../Mark";
import { Button, LoadingState } from "../components/ui";
import { VaultForm } from "./VaultForm";
import "./vault.css";
type Result = VaultStatus | FileOperationResult;
type VaultContextValue = {
  status: VaultStatus | null; api: VaultApi | undefined; busy: boolean; error: string;
  run: (action: (api: VaultApi) => Promise<VaultReply<Result>>) => Promise<boolean>;
};
const Context = createContext<VaultContextValue | null>(null);
export function useOptionalVault() { return useContext(Context); }
export function VaultProvider({ children, api = window.myrith?.vault }: { children: ReactNode; api?: VaultApi }) {
  const [status, setStatus] = useState<VaultStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(api ? "" : "The trusted local runtime is unavailable. Open MYRITH in the desktop application.");
  const revision = useRef(-1);
  const alive = useRef(true);
  const running = useRef(false);
  const accept = useCallback((next: VaultStatus) => {
    if (alive.current && next.revision > revision.current) {
      revision.current = next.revision;
      setStatus(next);
      setError("");
    }
  }, []);
  useEffect(() => {
    alive.current = true;
    if (!api) return;
    let unsubscribe = () => {};
    try { unsubscribe = api.subscribe(accept); } catch {
      setError("The trusted local runtime is unavailable. Restart MYRITH to reconnect.");
      return;
    }
    const timer = window.setTimeout(() => { if(alive.current && revision.current < 0) setError("The trusted local runtime is unavailable. Restart MYRITH to reconnect."); },8000);
    void api.getStatus().then(reply => {
      if (!alive.current) return;
      if (reply.ok) accept(reply.data);
      else setError(vaultErrorMessages[reply.error.code]);
    }).catch(() => { if (alive.current) setError("The trusted local runtime is unavailable. Restart MYRITH to reconnect."); });
    return () => { alive.current = false; window.clearTimeout(timer); unsubscribe(); };
  }, [api, accept]);
  useEffect(() => {
    if (!status?.retryAfter) return;
    const elapsed = Math.min(status.retryAfter,1000);
    const timer = window.setTimeout(() => setStatus(current => current?.revision === status.revision ? {...current,retryAfter:Math.max(0,current.retryAfter-elapsed)} : current),elapsed);
    return () => window.clearTimeout(timer);
  },[status]);
  const run = useCallback(async (action: (bridge: VaultApi) => Promise<VaultReply<Result>>) => {
    if (!api || running.current) return false;
    running.current = true; setBusy(true); setError("");
    try {
      const reply = await action(api);
      if (!alive.current) return false;
      if (!reply.ok) { setError(vaultErrorMessages[reply.error.code]); return false; }
      const result = reply.data;
      accept("status" in result ? result.status : result);
      return !("cancelled" in result && result.cancelled);
    } catch {
      if (alive.current) setError("The trusted local runtime could not complete this request. Please try again.");
      return false;
    } finally { running.current = false; if (alive.current) setBusy(false); }
  }, [api, accept]);
  return <Context.Provider value={{status, api, busy, error, run}}>{children}</Context.Provider>;
}
export function VaultGate({ children }: { children: ReactNode }) {
  const vault = useOptionalVault();
  const [view, setView] = useState<"welcome" | "create" | "restore">("welcome");
  const status = vault?.status;
  const protectedReady = status?.workspace === "personal" && status.state === "UNLOCKED";
  const demoReady = status?.workspace === "demo" && ["NOT_INITIALIZED", "LOCKED", "UNLOCKED", "ERROR", "RECOVERY_REQUIRED"].includes(status.state);
  if (protectedReady || demoReady) return <div key={`${status.workspace}:${status.profile?.id ?? "demo"}:${status.epoch}`} className="vault-workspace">{children}</div>;
  const existing = !!status?.hasVault;
  const recovering = status?.state === "RECOVERY_REQUIRED" || status?.state === "ERROR";
  const transition = status && ["INITIALIZING", "UNLOCKING", "LOCKING"].includes(status.state);
  return <main className="vault-gate"><div className="vault-brand"><Mark /><span>MYRITH</span></div><section className="vault-card" aria-label="Local vault access">
    {!status ? <><h1>Your private workspace</h1>{!vault?.error && <LoadingState />}</> : transition ? <><h1>Securing your workspace</h1><LoadingState /></> : view === "restore" ? <VaultForm mode="restore" onBack={() => setView("welcome")} onDone={() => setView("welcome")} /> : view === "create" && !existing ? <VaultForm mode="create" onBack={() => setView("welcome")} /> : existing && !recovering ? <>
      <p className="vault-eyebrow">PERSONAL VAULT · LOCKED</p><h1>Welcome back</h1><p className="muted">Unlock your local workspace. Your passphrase stays on this device.</p><VaultForm mode="unlock" />
      <div className="vault-secondary"><Button variant="ghost" onClick={() => setView("restore")}>Restore encrypted backup</Button><Button variant="ghost" busy={vault?.busy} onClick={() => void vault?.run(api => api.selectWorkspace("demo"))}>Explore Demo Mode</Button></div>
    </> : <><p className="vault-eyebrow">WISDOM IN EVERY NUMBER.</p><h1>{recovering ? "Recover your local vault" : "A home for your financial life"}</h1><p className="muted">{recovering ? "Protected storage could not be verified. Restore a valid encrypted backup to recover your workspace." : "Create a private, encrypted workspace on this computer, or explore MYRITH with fictional demonstration data."}</p><div className="stack">
      {!existing && <Button variant="primary" onClick={() => setView("create")}>Create personal vault</Button>}
      <Button busy={vault?.busy} onClick={() => void vault?.run(api => api.selectWorkspace("demo"))}>Explore Demo Mode</Button><Button variant="ghost" onClick={() => setView("restore")}>Restore encrypted backup</Button>
    </div><p className="small-copy muted">No cloud account. No automatic financial data sharing. Record bank accounts and balances privately on this device.</p></>}
    {vault?.error && (!status || transition || (view === "welcome" && (!existing || recovering))) && <p role="alert" className="validation">{vault.error}</p>}
  </section><p className="vault-footnote">Local by default. Keep your passphrase and encrypted backups safe.</p></main>;
}
