import { useId, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowUpRight, Command, Search } from "lucide-react";
import { routes } from "../routes";
import { useWorkspace } from "../state/Workspace";
import { settingsPath, settingsSections } from "../settings/registry";
import { useSettings } from "../settings/SettingsState";
import { displayChord, resolveShortcuts } from "../settings/shortcuts";
import { Dialog, EmptyState } from "./ui";
export type SearchResult = {
  id: string;
  label: string;
  description: string;
  kind: "Route" | "Action";
  perform: () => void;
};
export interface SearchProvider {
  id: string;
  search: (query: string) => SearchResult[];
}
export function searchProviders(
  providers: readonly SearchProvider[],
  query: string,
) {
  return providers.flatMap((p) => p.search(query));
}
export function CommandPalette() {
  const navigate = useNavigate();
  const { overlay, setOverlay, preferences, setPreference, setMode } =
    useWorkspace();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const id = useId();
  const { preferences: settingsPreferences } = useSettings();
  const platform = /Mac|iPhone|iPad/.test(navigator.platform) ? "mac" : "other";
  const results = useMemo(() => {
    const actions: SearchResult[] = [
      {
        id: "theme",
        label:
          preferences.theme === "dark"
            ? "Switch to light theme"
            : "Switch to dark theme",
        description: "Appearance",
        kind: "Action",
        perform: () =>
          setPreference(
            "theme",
            preferences.theme === "dark" ? "light" : "dark",
          ),
      },
      {
        id: "sidebar",
        label: preferences.collapsed ? "Expand sidebar" : "Collapse sidebar",
        description: displayChord(
          resolveShortcuts(settingsPreferences.shortcuts).sidebar,
          platform,
        ),
        kind: "Action",
        perform: () => setPreference("collapsed", !preferences.collapsed),
      },
      {
        id: "empty",
        label: "Show empty workspace",
        description: "Interface state · no financial data stored",
        kind: "Action",
        perform: () => setMode("empty"),
      },
      {
        id: "demo",
        label: "Explore demonstration",
        description: "Fictional workspace",
        kind: "Action",
        perform: () => setMode("demo"),
      },
    ];
    const filter = (items: SearchResult[]) =>
      items.filter((i) =>
        `${i.label} ${i.description}`
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      );
    return searchProviders(
      [
        {
          id: "routes",
          search: () =>
            filter(
              routes.map((r) => ({
                id: r.id,
                label: r.label,
                description: r.breadcrumb,
                kind: "Route",
                perform: () => navigate(r.path),
              })),
            ),
        },
        { id: "actions", search: () => filter(actions) },
        {
          id: "settings",
          search: () =>
            filter(
              settingsSections.map((s) => ({
                id: `settings-${s.id}`,
                label: s.label,
                description: `Settings · ${s.description}`,
                kind: "Route" as const,
                perform: () => navigate(settingsPath(s.id)),
              })),
            ),
        },
      ],
      query,
    );
  }, [
    query,
    navigate,
    preferences,
    setPreference,
    setMode,
    settingsPreferences.shortcuts,
    platform,
  ]);
  const index = Math.min(active, Math.max(0, results.length - 1));
  function select(result: SearchResult | undefined) {
    if (!result) return;
    setOverlay(null);
    result.perform();
    setQuery("");
    setActive(0);
  }
  return (
    <Dialog
      open={overlay === "command"}
      onOpenChange={(v) => {
        if (!v) {
          setOverlay(null);
          setQuery("");
          setActive(0);
        }
      }}
      title="Find your way"
      description="Search pages and interface commands. Real financial records are not indexed."
    >
      <div className="command-search">
        <Search size={18} />
        <input
          autoFocus
          aria-label="Search pages and commands"
          role="combobox"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-controls={`${id}-results`}
          aria-activedescendant={
            results[index] ? `${id}-${results[index]!.id}` : undefined
          }
          placeholder="Where would you like to go?"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const next =
                (index + (e.key === "ArrowDown" ? 1 : -1) + results.length) %
                Math.max(1, results.length);
              setActive(next);
              document
                .getElementById(`${id}-${results[next]?.id}`)
                ?.scrollIntoView({ block: "nearest" });
            }
            if (e.key === "Enter") {
              e.preventDefault();
              select(results[index]);
            }
          }}
        />
        <kbd>↵</kbd>
      </div>
      {results.length ? (
        <ul
          className="command-results"
          role="listbox"
          id={`${id}-results`}
          aria-label="Commands"
        >
          {results.map((result, i) => (
            <li
              key={result.id}
              role="option"
              id={`${id}-${result.id}`}
              aria-selected={i === index}
              onPointerMove={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(result)}
            >
              <span className="command-result-icon">
                {result.kind === "Route" ? (
                  <ArrowUpRight size={16} />
                ) : (
                  <Command size={16} />
                )}
              </span>
              <span className="grow">
                <strong>{result.label}</strong>
                <small>{result.description}</small>
              </span>
              <span className="command-kind">{result.kind}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div id={`${id}-results`} role="listbox" aria-label="Commands">
          <EmptyState
            title="No matching commands"
            description="Try a page name or “theme”."
          />
        </div>
      )}
      <div className="command-footer">
        <span>↑ ↓ Navigate</span>
        <span>↵ Open</span>
        <span>Esc Close</span>
      </div>
    </Dialog>
  );
}
