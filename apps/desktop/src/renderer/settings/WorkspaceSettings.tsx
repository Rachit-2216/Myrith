import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, Moon, Sun } from "lucide-react";
import {
  Badge,
  Button,
  ConfirmationDialog,
  RadioGroup,
  Select,
  Switch,
} from "../components/ui";
import { PreviewNote } from "../components/Page";
import { CurrencyDisplay } from "../components/financial";
import { RuntimePanel } from "../Runtime";
import { useWorkspace } from "../state/Workspace";
import { useOptionalVault } from "../vault/Vault";
import { VaultSettings, VaultProfiles } from "../vault/VaultSettings";
import {
  Fact,
  PendingActions,
  PendingSelect,
  SettingRow,
  SettingsCard,
} from "./common";
export function GeneralSettings() {
  const vault = useOptionalVault();
  const { preferences, setPreference } = useWorkspace();
  return (
    <div className="stack settings-body">
      <SettingsCard
        title="Display & navigation"
        description="Presentation preferences apply across your workspace."
      >
        <SettingRow
          title="Number locale"
          description="Group digits in the format you read most naturally."
        >
          <Select
            label="Number locale"
            value={preferences.locale}
            onChange={(v) =>
              setPreference("locale", v === "en-US" ? "en-US" : "en-IN")
            }
            options={[
              { value: "en-IN", label: "India · 12,34,567.89" },
              { value: "en-US", label: "International · 1,234,567.89" },
            ]}
          />
        </SettingRow>
        <SettingRow title="Format preview">
          <CurrencyDisplay
            value={{ currency: "INR", minorUnits: "123456789" }}
            locale={preferences.locale}
          />
        </SettingRow>
        <SettingRow
          title="Navigation width"
          description="Collapse the main sidebar for more space."
        >
          <Switch
            label="Compact sidebar"
            checked={preferences.collapsed}
            onChange={(v) => setPreference("collapsed", v)}
          />
        </SettingRow>
        <SettingRow
          title="Keyboard workflow"
          description="Find, edit and restore shortcuts for supported actions."
        >
          <Link className="button button-ghost" to="/settings/keybinds">
            Manage keybinds ↗
          </Link>
        </SettingRow>
      </SettingsCard>
      <SettingsCard
        title="Local-first by design"
        description="UI preferences and financial records have different storage boundaries."
      >
        <Fact label="Financial storage" value={vault ? vault.status?.hasVault ? vault.status.workspace === "personal" ? "Personal vault · encrypted" : "Personal vault locked · Demo selected" : "Not initialized" : "Not initialized"} />
        <Fact
          label="Interface preferences"
          value="Non-sensitive, allowlisted values only"
        />
        <Fact label="Telemetry integration" value="None" />
      </SettingsCard>
      <PreviewNote>
        {vault ? "Only allowlisted appearance, locale, language and shortcut preferences are saved outside the vault. Financial records and credentials never enter these preferences." : "UI preferences survive reloads in this runtime session. Durable storage across application restarts will be established with the protected local storage layer."}
      </PreviewNote>
    </div>
  );
}
export function AppearanceSettings() {
  const { preferences, setPreference } = useWorkspace();
  return (
    <div className="stack settings-body">
      <SettingsCard
        title="Color theme"
        description="Graphite after hours. Porcelain in daylight."
      >
        <div className="theme-options">
          {(["dark", "light"] as const).map((theme) => (
            <button
              key={theme}
              className={`theme-preview theme-preview-${theme}`}
              aria-pressed={preferences.theme === theme}
              onClick={() => setPreference("theme", theme)}
            >
              <span className="theme-mini" aria-hidden="true">
                <i />
                <span>
                  <b />
                  <b />
                  <b />
                </span>
              </span>
              <span className="row between">
                {theme === "dark" ? <Moon size={15} /> : <Sun size={15} />}
                <strong>
                  {theme === "dark" ? "Midnight Graphite" : "Warm Porcelain"}
                </strong>
                {preferences.theme === theme && <Check size={15} />}
              </span>
            </button>
          ))}
        </div>
      </SettingsCard>
      <SettingsCard
        title="Density & motion"
        description="A stable reading surface, without unnecessary movement."
      >
        <RadioGroup
          label="Table density"
          value={preferences.density}
          onChange={(v) =>
            setPreference(
              "density",
              v === "compact" ? "compact" : "comfortable",
            )
          }
          options={[
            { value: "comfortable", label: "Comfortable" },
            { value: "compact", label: "Compact" },
          ]}
        />
        <Fact
          label="Motion preference"
          value="Follows system reduced-motion setting"
        />
        <Fact
          label="Typography"
          value="Locally bundled Manrope & IBM Plex Sans"
        />
      </SettingsCard>
    </div>
  );
}
export function FinancialConnectionSettings() {
  return (
    <div className="stack settings-body">
      <SettingsCard
        title="Source connections"
        description="Each financial source will have its own authorization, scope and health history."
      >
        <div className="settings-facts-grid">
          <Fact label="Connected sources" value="0" />
          <Fact label="Last successful sync" value="No sync has run" />
        </div>
        <Link className="button button-primary" to="/connections">
          Review planned integration catalog ↗
        </Link>
      </SettingsCard>
      <SettingsCard
        title="Import boundaries"
        description="Statements belong in the Spending workflow, where periods and records can be reviewed."
      >
        <Link className="button" to="/spending">
          Open Spending ↗
        </Link>
        <PendingActions
          actions={["Authorize a source", "Revoke source access"]}
          reason="No connector or authorization backend is implemented; no credentials have been collected."
        />
      </SettingsCard>
    </div>
  );
}
export function DataSettings() {
  const vault = useOptionalVault();
  return vault ? <VaultSettings /> : <PreviewDataSettings />;
}
function PreviewDataSettings() {
  const [reset, setReset] = useState(false);
  const { setMode, notify } = useWorkspace();
  return (
    <div className="stack settings-body">
      <SettingsCard
        title="Protected local storage"
        description="Financial vault setup is separate from the current interface preview."
      >
        <Fact label="Vault" value="Not initialized" />
        <Fact label="Passphrase & encryption" value="Not configured" />
        <SettingRow
          title="Automatic lock"
          description="Requires a secure, initialized vault."
        >
          <PendingSelect
            label="Automatic lock"
            text="Unavailable until vault setup"
          />
        </SettingRow>
        <PendingActions
          actions={["Create vault", "Change passphrase", "Recovery settings"]}
          reason="Protected storage and vault lifecycle are not implemented."
        />
      </SettingsCard>
      <SettingsCard
        title="Backups & portability"
        description="Encrypted backups will require an initialized vault and tested restore flow."
      >
        <Fact label="Last backup" value="No vault or backup exists" />
        <Fact label="Backup schedule" value="Unavailable" />
        <PendingActions
          actions={[
            "Create encrypted backup",
            "Restore backup",
            "Export records",
            "Migrate data",
          ]}
          reason="This build has no financial database. No file picker or export is enabled."
        />
      </SettingsCard>
      <SettingsCard
        title="Preview workspace"
        description="Switch the current display to its empty state without creating or deleting financial records."
      >
        <Button onClick={() => setReset(true)}>Show empty workspace</Button>
      </SettingsCard>
      <ConfirmationDialog
        open={reset}
        onOpenChange={setReset}
        title="Show the empty workspace?"
        description="This changes only the demonstration view. No financial record or file is deleted."
        confirmLabel="Show empty view"
        onConfirm={() => {
          setMode("empty");
          notify("Empty workspace view selected.");
        }}
      />
    </div>
  );
}
export function ProfileSettings() {
  const vault = useOptionalVault();
  return vault ? <VaultProfiles /> : <PreviewProfileSettings />;
}
function PreviewProfileSettings() {
  return (
    <div className="stack settings-body">
      <SettingsCard
        title="Personal profile"
        description="The current workspace uses a fictional identity."
      >
        <div className="profile-preview">
          <span className="workspace-avatar">M</span>
          <div>
            <h3>Maya Rao</h3>
            <p className="muted small-copy">
              Demonstration identity · no local profile created
            </p>
          </div>
          <Badge>Demo</Badge>
        </div>
        <PendingActions
          actions={["Create local profile", "Switch profile", "Edit profile"]}
          reason="Profile identity and protected persistence require the local vault."
        />
      </SettingsCard>
      <SettingsCard
        title="Household access"
        description="Private records remain distinct from shared records."
      >
        <Fact label="Sharing enforcement" value="Not implemented" />
        <Fact label="Invitations" value="Unavailable" />
        <Link className="button" to="/household">
          Explore household design ↗
        </Link>
        <PendingActions
          actions={["Invite household member", "Manage access"]}
          reason="Household pages illustrate ownership. No invitation or access grant is issued."
        />
      </SettingsCard>
    </div>
  );
}
export function UpdateSettings() {
  return (
    <div className="stack settings-body">
      <SettingsCard
        title="Application updates"
        description="This local build has a deliberate, manual release boundary."
      >
        <Fact label="Channel" value="Local preview" />
        <Fact label="Code signing" value="Not configured" />
        <SettingRow
          title="Automatic updates"
          description="No updater is included in this build."
        >
          <Switch
            label="Automatic application updates"
            checked={false}
            disabled
            onChange={() => undefined}
          />
        </SettingRow>
        <PendingActions
          actions={["Check for updates"]}
          reason="No signed release channel or updater is configured."
        />
      </SettingsCard>
      <SettingsCard
        title="Sync & devices"
        description="No financial data is synchronized by this interface."
      >
        <SettingRow
          title="Device sync"
          description="Any future sync will require its own protected, opt-in design."
        >
          <Switch
            label="Sync across devices"
            checked={false}
            disabled
            onChange={() => undefined}
          />
        </SettingRow>
        <Fact label="Remote storage" value="None connected" />
        <Fact label="Device pairing" value="Unavailable" />
      </SettingsCard>
    </div>
  );
}
export function HelpSettings() {
  return (
    <div className="stack settings-body">
      <SettingsCard
        title="Your workspace, at a glance"
        description="Explore the interface at your own pace."
      >
        <div className="help-grid">
          {[
            [
              "/",
              "Explore the overview",
              "See the relationships between balances and recorded values.",
            ],
            [
              "/spending",
              "Review statement workflow",
              "Understand the planned import and reconciliation boundary.",
            ],
            [
              "/settings/ai-providers",
              "Plan your AI setup",
              "Review cloud services, local agents and gateways.",
            ],
            [
              "/settings/keybinds",
              "Learn the keyboard",
              "Search, capture and customize application shortcuts.",
            ],
          ].map(([to, title, body]) => (
            <Link className="help-card" key={to} to={to!}>
              <strong>{title} ↗</strong>
              <span>{body}</span>
            </Link>
          ))}
        </div>
      </SettingsCard>
      <SettingsCard
        title="What works in this build"
        description="Navigation, themes, filtering, financial demonstrations, shortcut editing and scripted Tywin examples."
      >
        <Fact label="Data" value="Fictional demonstration records only" />
        <Fact
          label="AI responses"
          value="Scripted examples · no model requests"
        />
        <Fact
          label="Upcoming infrastructure"
          value="Protected storage, imports, provider adapters and retrieval"
        />
      </SettingsCard>
      <SettingsCard
        title="A reliable setup path"
        description="Each connection should be verifiable before you trust it."
      >
        <ol className="settings-checklist">
          <li>Establish protected local storage and profile lifecycle.</li>
          <li>
            Connect sources through explicit authorization and review imported
            records.
          </li>
          <li>
            Verify a provider, model and permitted processing destination.
          </li>
          <li>
            Choose narrow scopes and review tool approvals before execution.
          </li>
        </ol>
        <p className="muted small-copy">
          Setup controls for these backends remain unavailable until
          implemented.
        </p>
      </SettingsCard>
    </div>
  );
}
export function AboutSettings() {
  return (
    <div className="stack settings-body">
      <SettingsCard title="MYRITH" description="Wisdom in every number.">
        <Badge tone="accent">Desktop interface preview</Badge>
        <p className="muted small-copy mt-4">
          A private, local-first financial workspace. This build demonstrates
          the application interface without storing or connecting financial
          records.
        </p>
      </SettingsCard>
      <RuntimePanel />
    </div>
  );
}
