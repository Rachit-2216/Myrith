import { parseShortcutOverrides, type ShortcutOverrides } from "./shortcuts";
import { persistUiPatch } from "../vault/ui-preferences";
export type SettingsPreferences = {
  version: 1;
  language: "auto" | "en" | "hi";
  shortcuts: ShortcutOverrides;
};
export const settingsStorageKey = "myrith.ui.settings.v1";
export function parseSettingsPreferences(value: unknown): SettingsPreferences {
  const fallback: SettingsPreferences = {
    version: 1,
    language: "auto",
    shortcuts: {},
  };
  if (!value || typeof value !== "object" || Array.isArray(value))
    return fallback;
  const p = value as Record<string, unknown>;
  if (p.version !== 1) return fallback;
  return {
    version: 1,
    language: p.language === "en" || p.language === "hi" ? p.language : "auto",
    shortcuts: parseShortcutOverrides(p.shortcuts),
  };
}
export function serializeSettingsPreferences(p: SettingsPreferences) {
  return JSON.stringify(parseSettingsPreferences(p));
}
export function readSettingsPreferences(): SettingsPreferences {
  try {
    return parseSettingsPreferences(
      JSON.parse(localStorage.getItem(settingsStorageKey) ?? "null"),
    );
  } catch {
    return parseSettingsPreferences(null);
  }
}
export function writeSettingsPreferences(p: SettingsPreferences): boolean {
  const safe = parseSettingsPreferences(p);
  persistUiPatch({language:safe.language,shortcuts:safe.shortcuts});
  try {
    localStorage.setItem(settingsStorageKey, serializeSettingsPreferences(p));
    return true;
  } catch {
    return false;
  }
}
