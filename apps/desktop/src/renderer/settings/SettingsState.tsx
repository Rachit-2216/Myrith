import { createContext, useContext, useState, type ReactNode } from "react";
import {
  readSettingsPreferences,
  writeSettingsPreferences,
  type SettingsPreferences,
} from "./preferences";
import type { ShortcutOverrides } from "./shortcuts";
type SettingsState = {
  preferences: SettingsPreferences;
  setLanguage: (value: SettingsPreferences["language"]) => void;
  setShortcuts: (value: ShortcutOverrides) => void;
  persistenceError: boolean;
  permissionDrafts: Record<string, string[]>;
  setPermissionDraft: (provider: string, scopes: string[]) => void;
};
const Context = createContext<SettingsState | null>(null);
export function SettingsProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(readSettingsPreferences);
  const [persistenceError, setPersistenceError] = useState(false);
  const [permissionDrafts, setDrafts] = useState<Record<string, string[]>>({});
  function update(next: SettingsPreferences) {
    setPreferences(next);
    setPersistenceError(!writeSettingsPreferences(next));
  }
  return (
    <Context.Provider
      value={{
        preferences,
        persistenceError,
        setLanguage: (language) => update({ ...preferences, language }),
        setShortcuts: (shortcuts) => update({ ...preferences, shortcuts }),
        permissionDrafts,
        setPermissionDraft: (provider, scopes) =>
          setDrafts((p) => ({ ...p, [provider]: scopes })),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useSettings() {
  const value = useContext(Context);
  if (!value) throw new Error("Settings provider missing");
  return value;
}
