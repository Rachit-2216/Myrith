import { describe, expect, it } from "vitest";
import {
  parseSettingsPreferences,
  serializeSettingsPreferences,
} from "../../src/renderer/settings/preferences";
describe("Settings preference boundary", () => {
  it("accepts only a versioned language and shortcut record", () => {
    const result = parseSettingsPreferences({
      version: 1,
      language: "hi",
      shortcuts: { tywin: "Mod+Shift+J" },
      apiKey: "secret",
      scopes: ["banking"],
      endpoint: "private",
    });
    expect(result).toEqual({
      version: 1,
      language: "hi",
      shortcuts: { tywin: "Mod+Shift+J" },
    });
    expect(
      serializeSettingsPreferences({
        ...result,
        apiKey: "secret",
      } as typeof result),
    ).not.toContain("secret");
  });
  it("handles malformed and future records without enabling anything", () => {
    for (const value of [
      null,
      [],
      "oops",
      { version: 2, language: "hi" },
      { version: 1, language: "unknown", shortcuts: { tywin: "Alt+F4" } },
    ]) {
      expect(parseSettingsPreferences(value)).toEqual({
        version: 1,
        language: "auto",
        shortcuts: {},
      });
    }
  });
});
