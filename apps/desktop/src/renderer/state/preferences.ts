import { persistUiPatch } from "../vault/ui-preferences";
export type Preferences = {
  version: 1;
  theme: "dark" | "light";
  collapsed: boolean;
  density: "comfortable" | "compact";
  locale: "en-IN" | "en-US";
};
const key = "myrith.ui.preferences.v1";
export const defaultPreferences: Preferences = {
  version: 1,
  theme: "dark",
  collapsed: false,
  density: "comfortable",
  locale: "en-IN",
};
export function readPreferences(): Preferences {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) || "null");
    if (!value || typeof value !== "object") return { ...defaultPreferences };
    const p = value as Record<string, unknown>;
    if (p.version !== 1) return { ...defaultPreferences };
    return {
      version: 1,
      theme: p.theme === "light" ? "light" : "dark",
      collapsed: p.collapsed === true,
      density: p.density === "compact" ? "compact" : "comfortable",
      locale: p.locale === "en-US" ? "en-US" : "en-IN",
    };
  } catch {
    return { ...defaultPreferences };
  }
}
/** Only this allowlisted presentation record may enter renderer storage. */
export function writePreferences(p: Preferences) {
  persistUiPatch({
    theme: p.theme,
    collapsed: p.collapsed,
    density: p.density,
    locale: p.locale,
  });
  try {
    localStorage.setItem(
      key,
      JSON.stringify({
        version: 1,
        theme: p.theme,
        collapsed: p.collapsed,
        density: p.density,
        locale: p.locale,
      }),
    );
  } catch {
    /* Preferences are optional; blocked storage must not prevent opening the UI. */
  }
}
export function applyPreferences(p: Preferences) {
  document.documentElement.lang = p.locale;
  document.documentElement.dataset.theme = p.theme;
  document.documentElement.dataset.density = p.density;
}
