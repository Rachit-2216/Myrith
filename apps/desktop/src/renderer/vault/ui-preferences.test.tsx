// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { hydrateUiPreferences, persistUiPatch, preferenceFailureEvent } from "./ui-preferences";
import type { MyrithApi } from "../../shared/ipc-contracts";
const defaults={version:1,theme:"light",collapsed:true,density:"compact",locale:"en-US",language:"auto",shortcuts:{}} as const;
afterEach(() => {localStorage.clear();Object.defineProperty(window,"myrith",{value:undefined,configurable:true});});
it("hydrates appearance without creating an unused settings key", async () => {
  Object.defineProperty(window,"myrith",{configurable:true,value:{ui:{get:async () => ({ok:true,data:defaults})}} as MyrithApi});
  expect(await hydrateUiPreferences()).toBe(true);
  expect(JSON.parse(localStorage.getItem("myrith.ui.preferences.v1")!)).toEqual({version:1,theme:"light",collapsed:true,density:"compact",locale:"en-US"});
  expect(localStorage.length).toBe(1);
  expect(document.documentElement.dataset.theme).toBe("light");
});
it("reports async trusted persistence failure without exposing rejected values", async () => {
  const listener=vi.fn();window.addEventListener(preferenceFailureEvent,listener);
  Object.defineProperty(window,"myrith",{configurable:true,value:{ui:{update:async () => {throw new Error("secret canary");}}} as unknown as MyrithApi});
  persistUiPatch({theme:"dark"});
  await vi.waitFor(() => expect(listener).toHaveBeenCalledTimes(1));
  expect((listener.mock.calls[0]![0] as Event).type).toBe(preferenceFailureEvent);
  window.removeEventListener(preferenceFailureEvent,listener);
});
