// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyPreferences,
  defaultPreferences,
  readPreferences,
  writePreferences,
} from "./preferences";
afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});
describe("non-sensitive UI preferences", () => {
  it("uses a dark default and validates versioned values", () => {
    expect(readPreferences()).toEqual(defaultPreferences);
    localStorage.setItem(
      "myrith.ui.preferences.v1",
      JSON.stringify({ version: 2, theme: "light" }),
    );
    expect(readPreferences().theme).toBe("dark");
    localStorage.setItem(
      "myrith.ui.preferences.v1",
      JSON.stringify({
        version: 1,
        theme: "invalid",
        collapsed: "true",
        density: "dense",
        locale: "secret",
      }),
    );
    expect(readPreferences()).toEqual(defaultPreferences);
  });
  it("persists only the presentation allowlist and applies both themes", () => {
    const p = {
      ...defaultPreferences,
      theme: "light" as const,
      collapsed: true,
    };
    writePreferences({ ...p, secret: "private" } as typeof p);
    expect(
      JSON.parse(localStorage.getItem("myrith.ui.preferences.v1")!),
    ).toEqual(p);
    expect(readPreferences()).toEqual(p);
    applyPreferences(p);
    expect(document.documentElement.dataset.theme).toBe("light");
    applyPreferences(defaultPreferences);
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
  it("survives malformed or unavailable storage", () => {
    localStorage.setItem("myrith.ui.preferences.v1", "not json");
    expect(readPreferences()).toEqual(defaultPreferences);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readPreferences()).toEqual(defaultPreferences);
    expect(() => writePreferences(defaultPreferences)).not.toThrow();
  });
});
