import { HashRouter } from "react-router-dom";
import { RuntimeProvider } from "./Runtime";
import { WorkspaceProvider } from "./state/Workspace";
import { Shell } from "./Shell";
import { useEffect, useState } from "react";
import { VaultGate, VaultProvider, useOptionalVault } from "./vault/Vault";
import { hydrateUiPreferences, preferenceFailureEvent } from "./vault/ui-preferences";
import { SettingsProvider } from "./settings/SettingsState";
export function App() {
  const [ready,setReady] = useState(false);
  const [persistenceError,setPersistenceError] = useState(false);
  useEffect(() => {
    let active = true;
    const failed = () => setPersistenceError(true);
    window.addEventListener(preferenceFailureEvent,failed);
    void hydrateUiPreferences().then(ok => { if(active) { setPersistenceError(!ok); setReady(true); } });
    return () => {active=false;window.removeEventListener(preferenceFailureEvent,failed);};
  },[]);
  return (
    <RuntimeProvider>
      <VaultProvider>
      {persistenceError && <div className="vault-preferences-error" role="status">Appearance changes are available for this session; durable preferences could not be saved.</div>}
      {ready && <VaultGate><ProtectedWorkspace /></VaultGate>}
      </VaultProvider>
    </RuntimeProvider>
  );
}
function ProtectedWorkspace() {
  const status = useOptionalVault()?.status;
  return <WorkspaceProvider key={`${status?.workspace}:${status?.profile?.id}:${status?.epoch}`}>
          <SettingsProvider>
            <HashRouter>
              <Shell />
            </HashRouter>
          </SettingsProvider>
        </WorkspaceProvider>
  ;
}
