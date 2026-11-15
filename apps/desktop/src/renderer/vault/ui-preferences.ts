import type { UiPreferencePatch } from "../../shared/vault-api";
export const preferenceFailureEvent = "myrith:preference-persistence-failed";
export function persistUiPatch(patch: UiPreferencePatch) {
  const api = window.myrith?.ui;
  if (!api) return;
  void api.update(patch).then(reply => {
    if (!reply.ok) window.dispatchEvent(new Event(preferenceFailureEvent));
  }).catch(() => window.dispatchEvent(new Event(preferenceFailureEvent)));
}
export async function hydrateUiPreferences(): Promise<boolean> {
  const api = window.myrith?.ui;
  if (!api) return true;
  try {
    const reply = await Promise.race([api.get(),new Promise<never>((_,reject) => window.setTimeout(() => reject(new Error("Preference runtime unavailable")),8000))]);
    if (!reply.ok) return false;
    const p = reply.data;
    localStorage.setItem("myrith.ui.preferences.v1", JSON.stringify({version:1,theme:p.theme,collapsed:p.collapsed,density:p.density,locale:p.locale}));
    if (p.language !== "auto" || Object.keys(p.shortcuts).length || localStorage.getItem("myrith.ui.settings.v1") !== null)
      localStorage.setItem("myrith.ui.settings.v1", JSON.stringify({version:1,language:p.language,shortcuts:p.shortcuts}));
    document.documentElement.dataset.theme = p.theme;
    document.documentElement.dataset.density = p.density;
    return true;
  } catch { return false; }
}
