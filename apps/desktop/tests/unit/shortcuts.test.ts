import { describe, expect, it } from "vitest";
import {
  shortcutActions, normalizeChord, eventChord, displayChord, resolveShortcuts,
  validateShortcut, parseShortcutOverrides, matchShortcut,
} from "../../src/renderer/settings/shortcuts";

describe("shortcut chord normalization", () => {
  it("normalizes modifier order, aliases and shifted punctuation", () => {
    expect(normalizeChord(" shift + mod + k ")).toBe("Mod+Shift+K");
    expect(normalizeChord("control+alt+PageDown")).toBe("Ctrl+Alt+PageDown");
    expect(normalizeChord("Meta+, ")).toBe("Meta+,");
    expect(normalizeChord("Mod+Shift+?")).toBe("Mod+Shift+/");
    expect(normalizeChord("Mod+Plus")).toBe("Mod+Shift+=");
    for (const chord of ["", "Mod", "Shift", "Mod+Mod+K", "Mod+Ctrl+K", "Ctrl+Meta+K", "constructor+K", "__proto__+K", "Hyper+K", "Mod+hello", "Mod++K", "a".repeat(1000)])
      expect(normalizeChord(chord), chord).toBeNull();
  });
  it("maps the actual primary modifier for each platform", () => {
    expect(eventChord({ key: "k", ctrlKey: true }, "other")).toBe("Mod+K");
    expect(eventChord({ key: "k", metaKey: true }, "mac")).toBe("Mod+K");
    expect(eventChord({ key: "k", ctrlKey: true }, "mac")).toBe("Ctrl+K");
    expect(eventChord({ key: "<", ctrlKey: true, shiftKey: true }, "other")).toBe("Mod+Shift+,");
    expect(eventChord({ key: "Control", ctrlKey: true }, "other")).toBeNull();
    expect(displayChord("Mod+Shift+K", "mac")).toBe("⌘⇧K");
    expect(displayChord("Mod+,", "other")).toBe("Ctrl+,");
  });
  it("captures macOS Option characters using a bounded physical-key fallback", () => {
    expect(eventChord({ key: "ß", code: "KeyS", altKey: true }, "mac")).toBe("Alt+S");
    expect(eventChord({ key: "Í", code: "KeyS", altKey: true, shiftKey: true }, "mac")).toBe("Alt+Shift+S");
    expect(eventChord({ key: "™", code: "Digit2", altKey: true }, "mac")).toBe("Alt+2");
    expect(eventChord({ key: "“", code: "BracketLeft", altKey: true }, "mac")).toBe("Alt+[");
    expect(eventChord({ key: "Dead", code: "KeyE", altKey: true }, "mac")).toBeNull();
    expect(eventChord({ key: "ß", code: "Unidentified", altKey: true }, "mac")).toBeNull();
    expect(eventChord({ key: "ß", code: "KeyS", altKey: true }, "other")).toBeNull();
  });
});

describe("bounded shortcut settings", () => {
  it("provides every default and validates fixed, reserved and conflicting chords", () => {
    const defaults = resolveShortcuts({});
    expect(Object.keys(defaults)).toHaveLength(shortcutActions.length);
    expect(defaults.command).toBe("Mod+K");
    expect(defaults["close-overlay"]).toBe("Escape");
    expect(validateShortcut("command", "Mod+Shift+K", {})).toBeNull();
    expect(validateShortcut("command", "Mod+B", {})).toMatch(/already|conflict/i);
    expect(validateShortcut("command", "Ctrl+B", {})).toMatch(/already|conflict|reserved/i);
    expect(validateShortcut("command", "Mod+B", { sidebar: "Mod+Shift+B" })).toMatch(/already|conflict/i);
    expect(validateShortcut("command", "Escape", {})).toMatch(/reserved|fixed/i);
    expect(validateShortcut("close-overlay", "Mod+E", {})).toMatch(/fixed/i);
    for (const chord of ["Alt+F4", "Alt+Tab", "Mod+Q", "Ctrl+W", "Meta+R", "Mod+Shift+R", "Mod+L", "F5", "F11", "F12", "Mod+Shift+I", "Mod+Tab", "Mod+N", "Mod+T", "Mod+C", "Mod+Shift+V", "Mod+ArrowLeft", "Alt+ArrowLeft", "Alt+Backspace", "Mod+Space", "Alt+Escape", "K", "Shift+K"])
      expect(validateShortcut("command", chord, {}), chord).toMatch(/reserved/i);
  });
  it("reserves physical Windows and macOS bindings while retaining portable custom actions", () => {
    for (const chord of ["Meta+E", "Meta+D", "Meta+I", "Meta+V", "Meta+Shift+S", "Meta+1", "Meta+ArrowUp", "Meta+Space", "Meta+.", "Ctrl+A", "Ctrl+B", "Ctrl+D", "Ctrl+E", "Ctrl+F", "Ctrl+H", "Ctrl+K", "Ctrl+N", "Ctrl+O", "Ctrl+P", "Ctrl+T", "Ctrl+U", "Ctrl+W", "Ctrl+Y"])
      expect(validateShortcut("command", chord, {}), chord).toMatch(/reserved/i);
    expect(validateShortcut("command", "Mod+E", {})).toBeNull();
    expect(validateShortcut("command", "Mod+D", {})).toBeNull();
    expect(parseShortcutOverrides({ command: "Meta+E", tywin: "Ctrl+E" })).toEqual({});
    for (const key of ["e", "h"]) {
      expect(matchShortcut({ key, ctrlKey: true, target: { tagName: "INPUT" } }, { command: `Ctrl+${key.toUpperCase()}` }, "mac")).toBeNull();
    }
    expect(shortcutActions.find((action) => action.id === "tywin")?.label).toBe("Open Tywin");
  });
  it("parses only own allowlisted data properties without invoking accessors", () => {
    expect(parseShortcutOverrides({ command: "mod+shift+k", sidebar: "Mod+B", unknown: "Mod+E", tywin: "Mod+W", "close-overlay": "Escape" }))
      .toEqual({ command: "Mod+Shift+K" });
    expect(parseShortcutOverrides(JSON.parse('{"__proto__":{"polluted":true},"constructor":"Mod+E","command":"Mod+Shift+K"}')))
      .toEqual({ command: "Mod+Shift+K" });
    expect(parseShortcutOverrides({ command: "Mod+E", tywin: "Mod+E" })).toEqual({ command: "Mod+E" });
    expect(parseShortcutOverrides(Object.create({ command: "Mod+E" }))).toEqual({});
    const accessor = Object.defineProperty({}, "command", { get() { throw new Error("must not read"); } });
    expect(parseShortcutOverrides(accessor)).toEqual({});
    for (const value of [null, [], "Mod+E", 3]) expect(parseShortcutOverrides(value)).toEqual({});
    expect(resolveShortcuts({ command: "Mod+W" }).command).toBe("Mod+K");
  });
});

describe("shortcut event matching", () => {
  it("matches defaults and valid overrides across platforms", () => {
    expect(matchShortcut({ key: "k", ctrlKey: true }, {}, "other")).toBe("command");
    expect(matchShortcut({ key: "j", metaKey: true }, {}, "mac")).toBe("tywin");
    expect(matchShortcut({ key: ",", metaKey: true }, {}, "mac")).toBe("settings");
    expect(matchShortcut({ key: "PageDown", altKey: true }, {}, "other")).toBe("next-section");
    expect(matchShortcut({ key: "Escape" }, {}, "other")).toBe("close-overlay");
    expect(matchShortcut({ key: "F9", ctrlKey: true, altKey: true }, { command: "Ctrl+Alt+F9" }, "other")).toBe("command");
    expect(matchShortcut({ key: "F9", metaKey: true, altKey: true }, { command: "Ctrl+Alt+F9" }, "mac")).toBeNull();
  });
  it("ignores handled, composing, repeated and AltGraph events", () => {
    for (const flags of [{ defaultPrevented: true }, { repeat: true }, { isComposing: true }, { getModifierState: (key: string) => key === "AltGraph" }])
      expect(matchShortcut({ key: "k", ctrlKey: true, ...flags }, {}, "other")).toBeNull();
  });
  it("keeps ordinary typing and editing contexts safe", () => {
    for (const target of [{ tagName: "INPUT" }, { tagName: "textarea" }, { tagName: "SELECT" }, { isContentEditable: true }, { closest: () => ({}) }]) {
      expect(matchShortcut({ key: "b", ctrlKey: true, target }, {}, "other")).toBeNull();
      expect(matchShortcut({ key: "F10", shiftKey: true, target }, {}, "other")).toBeNull();
      expect(matchShortcut({ key: "k", ctrlKey: true, target }, {}, "other")).toBe("command");
    }
    expect(matchShortcut({ key: "b" }, {}, "other")).toBeNull();
    expect(matchShortcut({ key: "b", ctrlKey: true }, {}, "other")).toBe("sidebar");
  });
  it("matches Option overrides without treating ordinary physical-key typing as shortcuts", () => {
    const overrides = { sidebar: "Alt+S" };
    expect(parseShortcutOverrides(overrides)).toEqual(overrides);
    expect(matchShortcut({ key: "ß", code: "KeyS", altKey: true }, overrides, "mac")).toBe("sidebar");
    expect(matchShortcut({ key: "s", code: "KeyS", altKey: true }, overrides, "mac")).toBe("sidebar");
    for (const key of ["s", "ß"]) {
      expect(matchShortcut({ key, code: "KeyS" }, overrides, "mac")).toBeNull();
      expect(matchShortcut({ key, code: "KeyS", altKey: true, target: { tagName: "INPUT" } }, overrides, "mac")).toBeNull();
    }
    expect(matchShortcut({ key: "“", code: "BracketLeft", altKey: true }, { sidebar: "Alt+[" }, "mac")).toBe("sidebar");
  });
});
