import { HashRouter } from "react-router-dom";
import { RuntimeProvider } from "./Runtime";
import { WorkspaceProvider } from "./state/Workspace";
import { Shell } from "./Shell";
import { WorkspaceAccessBoundary } from "./components/WorkspaceAccessBoundary";
import { SettingsProvider } from "./settings/SettingsState";
export function App() {
  return (
    <RuntimeProvider>
      <WorkspaceAccessBoundary state="preview">
        <WorkspaceProvider>
          <SettingsProvider>
            <HashRouter>
              <Shell />
            </HashRouter>
          </SettingsProvider>
        </WorkspaceProvider>
      </WorkspaceAccessBoundary>
    </RuntimeProvider>
  );
}
