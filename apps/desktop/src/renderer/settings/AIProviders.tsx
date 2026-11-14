import { useState } from "react";
import { ArrowUpRight, Cpu, Globe2, ShieldCheck, Terminal } from "lucide-react";
import { Link } from "react-router-dom";
import {
  Badge,
  Button,
  Drawer,
  Select,
  Switch,
  Tabs,
  TextInput,
} from "../components/ui";
import { PreviewNote } from "../components/Page";
import { useSettings } from "./SettingsState";
import {
  Fact,
  PendingActions,
  PendingSelect,
  SettingRow,
  SettingsCard,
} from "./common";
import {
  providers,
  type ProviderDefinition,
  type ProviderGroup,
} from "./providers";
export function AIProviders() {
  const [group, setGroup] = useState<ProviderGroup>("cloud");
  const [selected, setSelected] = useState<ProviderDefinition | null>(null);
  const { preferences, setLanguage } = useSettings();
  return (
    <div className="stack settings-body">
      <div className="settings-status-strip">
        <ShieldCheck size={16} />
        <span>
          No model connected. Your financial context stays in this interface.
        </span>
        <Badge>0 verified models</Badge>
      </div>
      <SettingsCard
        title="Model routing"
        description="A primary model for your questions. An optional background model for lighter work."
      >
        <SettingRow
          title="Active Model"
          description="Provider and capabilities appear only after an authorized connection check."
        >
          <PendingSelect label="Active model" text="No verified models" />
        </SettingRow>
        <SettingRow
          title="Background Model"
          description="Auto will require the same authorized data scopes. There is no cloud fallback."
        >
          <PendingSelect
            label="Background model"
            text="Auto · awaiting active model"
          />
        </SettingRow>
        <SettingRow
          title="AI Response Language"
          description="Preference for future provider responses. Scripted examples remain in English."
        >
          <Select
            label="AI response language"
            value={preferences.language}
            onChange={(v) =>
              setLanguage(v === "hi" ? "hi" : v === "en" ? "en" : "auto")
            }
            options={[
              { value: "auto", label: "Automatic detection" },
              { value: "en", label: "English" },
              { value: "hi", label: "Hindi · हिन्दी" },
            ]}
          />
        </SettingRow>
        <SettingRow
          title="Fast Response Mode"
          description="Routing is unavailable until provider capabilities and data permissions are verified."
        >
          <Switch
            label="Fast response routing"
            checked={false}
            disabled
            onChange={() => undefined}
          />
        </SettingRow>
      </SettingsCard>
      <div className="row between wrap">
        <div>
          <h3>Provider library</h3>
          <p className="muted small-copy">
            Review the connection design before authorizing a provider.
          </p>
        </div>
        <Link className="button button-ghost" to="/settings/ai-privacy">
          Data permissions <ArrowUpRight size={14} />
        </Link>
      </div>
      <Tabs
        label="Provider groups"
        value={group}
        onChange={(v) => setGroup(v as ProviderGroup)}
        options={[
          { value: "cloud", label: "Cloud providers" },
          { value: "agents", label: "Local agents" },
          { value: "local", label: "Local models & gateways" },
        ]}
      />
      <p className="muted small-copy">
        {group === "cloud"
          ? "Hosted processing requires separate consent for every destination. No authentication or requests are available here."
          : group === "agents"
            ? "A locally installed agent can still use hosted models and powerful tools. Installation, authorization and containment are not verified by this build."
            : "A local endpoint does not prove on-device processing. Gateway upstreams and capabilities must be verified before any context can be sent."}
      </p>
      <div className="provider-grid">
        {providers
          .filter((p) => p.group === group)
          .map((p) => (
            <article className="provider-card" key={p.id}>
              <div className="row between">
                <span className={`provider-mark ${group}`} aria-hidden="true">
                  {p.mark}
                </span>
                <Badge>Not connected</Badge>
              </div>
              <h3>{p.name}</h3>
              <p>{p.description}</p>
              <div className="provider-card-footer">
                <span className="muted small-copy">
                  {group === "cloud" ? (
                    <Globe2 size={13} />
                  ) : group === "agents" ? (
                    <Terminal size={13} />
                  ) : (
                    <Cpu size={13} />
                  )}{" "}
                  {group === "cloud" ? "Hosted" : "Verification pending"}
                </span>
                <Button
                  variant="ghost"
                  aria-label={`Configure ${p.name}`}
                  onClick={() => setSelected(p)}
                >
                  Configure <ArrowUpRight size={13} />
                </Button>
              </div>
            </article>
          ))}
      </div>
      <PreviewNote>
        Provider cards describe planned adapters. No API keys are collected, no
        agent is launched and no subscription entitlement is assumed.
      </PreviewNote>
      <ProviderDetails provider={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
function ProviderDetails({
  provider,
  onClose,
}: {
  provider: ProviderDefinition | null;
  onClose: () => void;
}) {
  const [tab, setTab] = useState("connection");
  return (
    <Drawer
      open={!!provider}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
          setTab("connection");
        }
      }}
      title={provider?.name ?? "Provider"}
      description="Configuration preview · no connection is made"
    >
      {provider && (
        <div className="stack">
          <Badge tone="warning">Not connected · adapter pending</Badge>
          <Tabs
            label="Provider configuration"
            value={tab}
            onChange={setTab}
            options={[
              { value: "connection", label: "Connection" },
              { value: "models", label: "Models" },
              { value: "policy", label: "Policy" },
            ]}
          />
          {tab === "connection" ? (
            <>
              <Fact label="Integration surface" value={provider.interface} />
              <Fact label="Authorization" value={provider.auth} />
              {provider.group === "agents" ? (
                <>
                  <Fact
                    label="Installation / version"
                    value="Not checked by MYRITH"
                  />
                  <Fact label="Capabilities" value="Not discovered" />
                  <p className="muted small-copy">
                    {provider.id === "codex"
                      ? "The SDK simplifies programmatic workflows; app-server exposes conversation, event and approval lifecycles. Neither grants generic inference or subscription access automatically."
                      : "Headless CLI, SDK and interactive IDE access are separate capabilities. Structured output and SDK policy documentation do not prove installed compatibility or OS sandboxing."}
                  </p>
                </>
              ) : provider.group === "local" ? (
                <>
                  <TextInput
                    label="Endpoint"
                    value=""
                    placeholder="Endpoint configuration requires the secure adapter"
                    disabled
                  />
                  <Fact
                    label="Upstream destination"
                    value="Unverified · no routing allowed"
                  />
                </>
              ) : (
                <Fact
                  label="Credential storage"
                  value="Unavailable until protected local storage"
                />
              )}
              <Fact label="Official documentation" value={provider.reference} />
              <PendingActions
                actions={[
                  "Authorize provider",
                  "Manage credentials",
                  "Test connection",
                  "Disconnect",
                  "Remove provider",
                ]}
                reason="A verified adapter and protected configuration store are required. No connection exists to remove."
              />
            </>
          ) : tab === "models" ? (
            <>
              <SettingRow
                title="Model"
                description="Only discovered, verified models can be selected."
              >
                <PendingSelect
                  label="Provider model"
                  text="No models discovered"
                />
              </SettingRow>
              <SettingRow
                title="Reasoning effort"
                description="Support and allowed values have not been verified."
              >
                <PendingSelect
                  label="Reasoning effort"
                  text="Capability unknown"
                />
              </SettingRow>
              <SettingRow
                title="Service tier"
                description="Only shown as configurable when the chosen provider supports it."
              >
                <PendingSelect label="Service tier" text="Support unverified" />
              </SettingRow>
              <div className="settings-fields">
                <TextInput
                  label="Maximum output tokens"
                  value=""
                  disabled
                  placeholder="Unknown until model discovery"
                />
                <TextInput
                  label="Request timeout"
                  value=""
                  disabled
                  placeholder="Adapter-defined bounded timeout"
                />
              </div>
              <Fact label="Context limit" value="Unknown · no model selected" />
              <Fact label="Streaming" value="Capability unverified" />
              <PendingActions
                actions={["Discover models", "Cancel request"]}
                reason="No adapter or active request. Cancellation and timeout must be tested before enabling this provider."
              />
            </>
          ) : (
            <>
              <Fact label="Data access" value="None granted" />
              <Fact label="Tools" value="Unavailable · deny by default" />
              <Fact
                label="Financial edits"
                value="Explicit approval required by the future runtime"
              />
              <PreviewNote>
                Local agents receive sanitized context through scoped MYRITH
                tools. Vault paths, credential folders and arbitrary shell
                access must never be exposed. No dangerous auto-approval or
                unauthorized cloud fallback.
              </PreviewNote>
              <Link
                className="button"
                to="/settings/ai-privacy"
                onClick={onClose}
              >
                Review permission preview
              </Link>
            </>
          )}
        </div>
      )}
    </Drawer>
  );
}
