import { useState } from "react";
import {
  Badge,
  Button,
  ConfirmationDialog,
  Dialog,
  SearchInput,
  TextInput,
} from "../components/ui";
import { PreviewNote } from "../components/Page";
import { useSettings } from "./SettingsState";
import {
  displayChord,
  eventChord,
  resolveShortcuts,
  shortcutActions,
  validateShortcut,
  type ShortcutActionId,
  type ShortcutPlatform,
} from "./shortcuts";
export const shortcutPlatform = (): ShortcutPlatform =>
  /Mac|iPhone|iPad/.test(navigator.platform) ? "mac" : "other";
export function KeybindSettings() {
  const { preferences, setShortcuts } = useSettings();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<ShortcutActionId | null>(null);
  const [candidate, setCandidate] = useState("");
  const [error, setError] = useState("");
  const [reset, setReset] = useState(false);
  const platform = shortcutPlatform();
  const resolved = resolveShortcuts(preferences.shortcuts);
  const current = shortcutActions.find((a) => a.id === editing);
  return (
    <div className="stack settings-body">
      <div className="settings-status-strip">
        <Badge tone="accent">Application shortcuts</Badge>
        <span>
          Active only while MYRITH is focused. No OS-global shortcuts.
        </span>
      </div>
      <div className="row between wrap">
        <SearchInput
          label="Search shortcuts"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Button
          onClick={() => setReset(true)}
          disabled={!Object.keys(preferences.shortcuts).length}
        >
          Reset all shortcuts
        </Button>
      </div>
      <div className="shortcut-list">
        {shortcutActions
          .filter((a) =>
            `${a.label} ${a.description} ${displayChord(resolved[a.id], platform)}`
              .toLowerCase()
              .includes(query.toLowerCase()),
          )
          .map((a) => (
            <div className="shortcut-item" key={a.id}>
              <div>
                <h3>{a.label}</h3>
                <p>{a.description}</p>
              </div>
              <kbd>{displayChord(resolved[a.id], platform)}</kbd>
              {a.fixed ? (
                <Badge>Fixed</Badge>
              ) : (
                <Button
                  variant="ghost"
                  aria-label={`Edit ${a.label}`}
                  onClick={() => {
                    setEditing(a.id);
                    setCandidate(resolved[a.id]);
                    setError("");
                  }}
                >
                  Edit
                </Button>
              )}
            </div>
          ))}
      </div>
      {!shortcutActions.some((a) =>
        `${a.label} ${a.description} ${displayChord(resolved[a.id], platform)}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ) && (
        <p role="status">No matching shortcuts. Try another action or key.</p>
      )}
      <PreviewNote>
        {platform === "mac"
          ? "⌘ is Command; ⌥ is Option; ⇧ is Shift."
          : "Ctrl is the primary modifier on this platform."}{" "}
        Escape always dismisses overlays. System, browser and text-editing
        shortcuts are reserved. Navigation shortcuts leave text fields
        untouched.
      </PreviewNote>
      <Dialog
        open={!!editing}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
        title={`Edit ${current?.label ?? "shortcut"}`}
        description="Focus the field, then press your new shortcut. Escape cancels."
      >
        <div className="stack">
          <TextInput
            label="New shortcut"
            readOnly
            value={displayChord(candidate, platform)}
            error={error}
            onKeyDown={(e) => {
              if (
                e.key === "Escape" ||
                (e.key === "Tab" && !e.altKey && !e.ctrlKey && !e.metaKey)
              )
                return;
              e.preventDefault();
              e.stopPropagation();
              if (e.nativeEvent.isComposing || e.repeat) return;
              const chord = eventChord(e.nativeEvent, platform);
              if (chord) {
                setCandidate(chord);
                setError("");
              }
            }}
          />
          <div className="row wrap">
            <Button
              variant="primary"
              onClick={() => {
                if (!editing) return;
                const validation = validateShortcut(
                  editing,
                  candidate,
                  preferences.shortcuts,
                );
                if (validation) {
                  setError(validation);
                  return;
                }
                const next = { ...preferences.shortcuts };
                if (candidate === current?.defaultChord) delete next[editing];
                else next[editing] = candidate;
                setShortcuts(next);
                setEditing(null);
              }}
            >
              Save shortcut
            </Button>
            <Button
              onClick={() => {
                if (current) {
                  setCandidate(current.defaultChord);
                  setError("");
                }
              }}
            >
              Use default
            </Button>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
          </div>
        </div>
      </Dialog>
      <ConfirmationDialog
        open={reset}
        onOpenChange={setReset}
        title="Reset all shortcuts?"
        description="Your custom key bindings will be replaced with the MYRITH defaults."
        confirmLabel="Restore defaults"
        onConfirm={() => setShortcuts({})}
      />
    </div>
  );
}
