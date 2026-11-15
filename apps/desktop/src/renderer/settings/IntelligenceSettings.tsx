import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Badge,
  Button,
  ConfirmationDialog,
  Select,
  Switch,
  Tabs,
  TextInput,
} from "../components/ui";
import { PreviewNote } from "../components/Page";
import {
  Fact,
  PendingActions,
  PendingSelect,
  SettingRow,
  SettingsCard,
} from "./common";
import { providers } from "./providers";
import { useSettings } from "./SettingsState";
import { TrustedPrivacySummary } from "../vault/VaultSettings";
export function RetrievalSettings() {
  const [tab, setTab] = useState("embeddings");
  const [processing, setProcessing] = useState("local");
  return (
    <div className="stack settings-body">
      <div className="settings-status-strip">
        <span className="settings-orbit" aria-hidden="true">
          ◎
        </span>
        <span>
          No index created. Financial records remain the source of truth.
        </span>
        <Badge>Engine pending</Badge>
      </div>
      <Tabs
        label="Retrieval configuration"
        value={tab}
        onChange={setTab}
        options={[
          { value: "embeddings", label: "Embedding models" },
          { value: "rerankers", label: "Rerankers" },
          { value: "index", label: "Index management" },
        ]}
      />
      {tab === "embeddings" ? (
        <SettingsCard
          title="Embedding models"
          description="Choose a processing location before any source is indexed."
        >
          <SettingRow
            title="Processing location"
            description="A layout preview only; this choice does not authorize hosted processing."
          >
            <Select
              label="Embedding processing preview"
              value={processing}
              onChange={setProcessing}
              options={[
                { value: "local", label: "On-device preview" },
                { value: "hosted", label: "Hosted preview · consent required" },
              ]}
            />
          </SettingRow>
          <SettingRow
            title="Embedding model"
            description="Model discovery and downloads are not implemented."
          >
            <PendingSelect
              label="Embedding model"
              text="No verified embedding models"
            />
          </SettingRow>
          <div className="settings-facts-grid">
            <Fact label="Dimensions" value="Unknown until model selection" />
            <Fact label="Index compatibility" value="Not evaluated" />
            <Fact
              label="Storage requirement"
              value="Unknown · nothing downloaded"
            />
            <Fact label="Download status" value="Not started" />
          </div>
          <div className="settings-progress">
            <div className="row between">
              <span>Model download</span>
              <Badge>Unavailable</Badge>
            </div>
            <div className="inactive-progress" aria-hidden="true" />
            <p className="muted small-copy">
              Progress and cancellation become available with the retrieval
              engine.
            </p>
          </div>
          <PendingActions
            actions={["Download model", "Cancel download", "Reindex sources"]}
            reason="No retrieval backend. Changing model or dimensions will require a compatible index rebuild; financial records will remain separate."
          />
        </SettingsCard>
      ) : tab === "rerankers" ? (
        <SettingsCard
          title="Rerankers"
          description="Relevance ordering is separate from financial calculations."
        >
          <SettingRow
            title="Processing"
            description="Hosted reranking will need separate permission for retrieved passages."
          >
            <PendingSelect
              label="Reranker processing"
              text="On-device preferred · engine pending"
            />
          </SettingRow>
          <SettingRow title="Reranker model">
            <PendingSelect
              label="Reranker model"
              text="No verified rerankers"
            />
          </SettingRow>
          <Fact
            label="Fallback behavior"
            value="No automatic hosted fallback"
          />
          <Fact label="Privacy scope" value="No passages authorized" />
          <PendingActions
            actions={["Enable reranking", "Test reranker"]}
            reason="No reranking engine or model has been connected."
          />
        </SettingsCard>
      ) : (
        <SettingsCard
          title="Index management"
          description="Derived search indexes can be rebuilt. They are not your financial ledger."
        >
          <div className="settings-facts-grid">
            <Fact label="Indexed documents" value="None · engine unavailable" />
            <Fact label="MYRITH data scopes" value="None authorized" />
            <Fact label="Index status" value="Not created" />
            <Fact label="Storage usage" value="No index storage allocated" />
            <Fact label="Source freshness" value="Not applicable" />
            <Fact
              label="Conversation memory"
              value="No persistent memory store"
            />
          </div>
          <TextInput
            label="Retrieval test query"
            value=""
            disabled
            placeholder="Available when a permitted index exists"
          />
          <PendingActions
            actions={["Rebuild index", "Delete index", "Run retrieval test"]}
            reason="No index exists. Deletion will affect only derived search data, never authoritative financial records."
          />
        </SettingsCard>
      )}
      <PreviewNote>
        Conversational memory, vector indexes and authoritative financial
        records have separate lifecycles. This interface creates none of them.
      </PreviewNote>
    </div>
  );
}
const permissionScopes = [
  ["banking", "Banking summaries", "Balances and summary totals."],
  [
    "accounts",
    "Specific bank accounts",
    "A future account picker will narrow this scope further.",
  ],
  ["spending", "Spending summaries", "Category and period aggregates."],
  ["transactions", "Imported transactions", "Individual statement records."],
  [
    "holdings",
    "Investment holdings",
    "Portfolio positions and recorded values.",
  ],
  ["cards", "Credit-card details", "Card identities and statement context."],
  ["rewards", "Reward balances", "Programme balances and recorded transfers."],
  ["trips", "Trip budgets", "Planned costs and commitments."],
  [
    "household",
    "Household records",
    "Only records the active profile may access.",
  ],
  ["research", "Research documents", "Explicitly selected source material."],
  [
    "attachments",
    "Attached files",
    "Files deliberately attached to a conversation.",
  ],
  [
    "conversation",
    "Conversation history",
    "Prior exchanges within an authorized scope.",
  ],
] as const;
export function PrivacySettings() {
  const [provider, setProvider] = useState("openai");
  const [confirm, setConfirm] = useState(false);
  const { permissionDrafts, setPermissionDraft } = useSettings();
  const scopes = permissionDrafts[provider] ?? [];
  const current = providers.find((p) => p.id === provider)!;
  return (
    <div className="stack settings-body">
      <TrustedPrivacySummary />
      <div className="settings-status-strip">
        <Badge tone="warning">Permission preview</Badge>
        <span>
          Selections stay in memory. They grant no access and are cleared on
          reload.
        </span>
      </div>
      <SettingsCard
        title="Provider access"
        description="Start with no data, then consider only the context a specific task needs."
      >
        <SettingRow
          title="Provider"
          description="Every provider needs its own authorization."
        >
          <Select
            label="Permission preview provider"
            value={provider}
            onChange={setProvider}
            options={providers.map((p) => ({ value: p.id, label: p.name }))}
          />
        </SettingRow>
        <Fact
          label="Processing boundary"
          value={
            current.group === "cloud"
              ? "Hosted · explicit data consent required"
              : "Local interface · upstream processing unverified"
          }
        />
        <div className="row between wrap">
          <span className="small-copy">
            {scopes.length} {scopes.length === 1 ? "scope" : "scopes"} in this
            preview
          </span>
          <Button disabled={!scopes.length} onClick={() => setConfirm(true)}>
            Clear permission preview
          </Button>
        </div>
        <div className="scope-grid">
          {permissionScopes.map(([id, label, description]) => (
            <div className="scope-item" key={id}>
              <Switch
                label={label}
                checked={scopes.includes(id)}
                onChange={(enabled) =>
                  setPermissionDraft(
                    provider,
                    enabled ? [...scopes, id] : scopes.filter((s) => s !== id),
                  )
                }
              />
              <p>{description}</p>
            </div>
          ))}
        </div>
        <PendingActions
          actions={["Apply permissions", "Revoke granted access"]}
          reason="Secure grants and enforcement require the provider and tool runtime. No access has been granted in this build."
        />
      </SettingsCard>
      <SettingsCard
        title="Capture and fallback"
        description="Sensitive context requires an explicit destination and purpose."
      >
        <Fact
          label="Screenshot capture"
          value="Unavailable · no permission requested"
        />
        <Fact
          label="Microphone capture"
          value="Unavailable · no permission requested"
        />
        <Fact
          label="Cloud fallback"
          value="Never automatic or inferred from installation"
        />
      </SettingsCard>
      <ConfirmationDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Clear this permission preview?"
        description={`Only the in-memory preview for ${current.name} will be reset. No actual grants exist.`}
        confirmLabel="Clear preview"
        onConfirm={() => setPermissionDraft(provider, [])}
      />
    </div>
  );
}
export function SkillsSettings() {
  const [tab, setTab] = useState("catalog");
  return (
    <div className="stack settings-body">
      <SettingsCard
        title="Capability boundary"
        description="A useful assistant needs specific tools, rather than unrestricted access."
      >
        <div className="settings-facts-grid">
          <Fact label="Enabled runtime tools" value="None · runtime pending" />
          <Fact label="Tool test status" value="Not implemented" />
        </div>
        <Link className="button button-ghost" to="/settings/ai-privacy">
          Review financial data scopes ↗
        </Link>
      </SettingsCard>
      <Tabs
        label="Skills and tools"
        value={tab}
        onChange={setTab}
        options={[
          { value: "catalog", label: "Available tool designs" },
          { value: "history", label: "Tool history" },
        ]}
      />
      {tab === "catalog" ? (
        <div className="stack">
          {[
            [
              "Read financial summaries",
              "Read only",
              "Narrow, validated access to permitted financial summaries.",
            ],
            [
              "Calculate and explain",
              "Deterministic",
              "Financial arithmetic will use tested calculation engines, with source references.",
            ],
            [
              "Propose a local change",
              "Approval required",
              "Show the exact record change and ask before applying it.",
            ],
            [
              "Retrieve research",
              "Scoped retrieval",
              "Search only documents and indexes authorized for the active provider.",
            ],
          ].map(([name, permission, description]) => (
            <SettingsCard key={name} title={name!} description={description!}>
              <div className="row between wrap">
                <Badge>{permission}</Badge>
                <Switch
                  label={`Enable ${name}`}
                  checked={false}
                  disabled
                  onChange={() => undefined}
                />
              </div>
              <p className="muted small-copy">
                Runtime and tool tests pending.
              </p>
            </SettingsCard>
          ))}
        </div>
      ) : (
        <SettingsCard
          title="No tool runs"
          description="No tools have executed. Future history will show scope, approval, outcome and source references."
        >
          <Badge>Audit runtime pending</Badge>
        </SettingsCard>
      )}
      <PreviewNote>
        Local agent capabilities do not grant Tywin shell access, filesystem
        access or permission to edit financial records.
      </PreviewNote>
    </div>
  );
}
export function AudioSettings() {
  return (
    <div className="stack settings-body">
      <SettingsCard
        title="Voice input"
        description="Optional speech begins with an explicit capture permission and processing destination."
      >
        <SettingRow
          title="Microphone"
          description="MYRITH has not requested microphone access."
        >
          <Switch
            label="Voice input"
            checked={false}
            disabled
            onChange={() => undefined}
          />
        </SettingRow>
        <SettingRow
          title="Processing location"
          description="On-device and hosted services will have separate consent."
        >
          <PendingSelect
            label="Audio processing"
            text="No audio processor configured"
          />
        </SettingRow>
        <SettingRow title="Transcription provider">
          <PendingSelect label="Transcription provider" />
        </SettingRow>
        <Fact label="Capture status" value="Inactive · no audio recorded" />
      </SettingsCard>
      <SettingsCard
        title="Voice output"
        description="Text-to-speech is an optional, separate capability."
      >
        <SettingRow title="Text-to-speech provider">
          <PendingSelect label="Text-to-speech provider" />
        </SettingRow>
        <PendingActions
          actions={["Preview voice"]}
          reason="No speech provider or audio runtime."
        />
      </SettingsCard>
      <SettingsCard
        title="Retention & deletion"
        description="Capture data must have a visible lifecycle."
      >
        <Fact label="Audio retention" value="No recordings stored" />
        <Fact
          label="Cloud retention policy"
          value="Requires a verified provider and explicit review"
        />
        <PendingActions
          actions={["Delete recordings"]}
          reason="No recordings exist in this build."
        />
      </SettingsCard>
    </div>
  );
}
