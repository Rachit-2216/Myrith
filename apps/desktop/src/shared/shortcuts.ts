const definitions = [
  {
    id: "command",
    label: "Command palette",
    description: "Find a page or action.",
    defaultChord: "Mod+K",
    allowInInput: true,
  },
  {
    id: "sidebar",
    label: "Toggle sidebar",
    description: "Show or hide the navigation sidebar.",
    defaultChord: "Mod+B",
  },
  {
    id: "tywin",
    label: "Open Tywin",
    description: "Show or hide the Tywin panel.",
    defaultChord: "Mod+J",
    allowInInput: true,
  },
  {
    id: "settings",
    label: "Open settings",
    description: "Open application settings.",
    defaultChord: "Mod+,",
    allowInInput: true,
  },
  {
    id: "focus-search",
    label: "Focus search",
    description: "Move focus to application search.",
    defaultChord: "Mod+Shift+F",
    allowInInput: true,
  },
  {
    id: "next-section",
    label: "Next section",
    description: "Navigate to the next section.",
    defaultChord: "Alt+PageDown",
  },
  {
    id: "previous-section",
    label: "Previous section",
    description: "Navigate to the previous section.",
    defaultChord: "Alt+PageUp",
  },
  {
    id: "close-overlay",
    label: "Close overlay",
    description: "Dismiss the current overlay.",
    defaultChord: "Escape",
    allowInInput: true,
    fixed: true,
  },
  {
    id: "context-actions",
    label: "Context actions",
    description: "Open actions for the focused item.",
    defaultChord: "Shift+F10",
  },
] as const;

export type ShortcutActionId = (typeof definitions)[number]["id"];
export type ShortcutOverrides = Partial<Record<ShortcutActionId, string>>;
export type ShortcutPlatform = "mac" | "other";
export interface ShortcutAction {
  readonly id: ShortcutActionId;
  readonly label: string;
  readonly description: string;
  readonly defaultChord: string;
  readonly allowInInput?: boolean;
  readonly fixed?: boolean;
}
export const shortcutActions: readonly ShortcutAction[] = Object.freeze(
  definitions.map((action) => Object.freeze(action)),
);
export interface ShortcutEvent {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  defaultPrevented?: boolean;
  isComposing?: boolean;
  repeat?: boolean;
  getModifierState?: (key: string) => boolean;
  target?: unknown;
}

const modifierOrder = ["Mod", "Ctrl", "Meta", "Alt", "Shift"] as const;
const modifierAliases: Record<string, string> = {
  mod: "Mod",
  ctrl: "Ctrl",
  control: "Ctrl",
  meta: "Meta",
  cmd: "Meta",
  command: "Meta",
  alt: "Alt",
  option: "Alt",
  shift: "Shift",
};
const namedKeys = [
  "Escape",
  "Enter",
  "Tab",
  "Space",
  "Backspace",
  "Delete",
  "Insert",
  "Home",
  "End",
  "PageUp",
  "PageDown",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  ...Array.from({ length: 12 }, (_, index) => `F${index + 1}`),
];
const shiftedKeys: Record<string, string> = {
  "~": "`",
  "!": "1",
  "@": "2",
  "#": "3",
  $: "4",
  "%": "5",
  "^": "6",
  "&": "7",
  "*": "8",
  "(": "9",
  ")": "0",
  _: "-",
  "+": "=",
  "{": "[",
  "}": "]",
  "|": "\\",
  ":": ";",
  '"': "'",
  "<": ",",
  ">": ".",
  "?": "/",
};

const physicalPunctuation: Record<string, string> = {
  Backquote: "`", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]",
  Backslash: "\\", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/",
};

/** Portable chords use Mod; explicit Ctrl and Meta retain their physical meaning. */
export function normalizeChord(value: string): string | null {
  if (typeof value !== "string" || value.length > 80) return null;
  const parts = value
    .trim()
    .split("+")
    .map((part) => part.trim());
  if (!parts.length || parts.some((part) => !part)) return null;
  const keyPart = parts.pop()!;
  const modifiers = new Set<string>();
  for (const part of parts) {
    const alias = part.toLowerCase();
    const modifier = Object.hasOwn(modifierAliases, alias)
      ? modifierAliases[alias]
      : undefined;
    if (!modifier || modifiers.has(modifier)) return null;
    modifiers.add(modifier);
  }
  // A semantic modifier combined with its physical alias is ambiguous across platforms.
  if (
    ["Mod", "Ctrl", "Meta"].filter((modifier) => modifiers.has(modifier))
      .length > 1
  )
    return null;
  let key =
    keyPart.toLowerCase() === "esc"
      ? "Escape"
      : keyPart.toLowerCase() === "plus"
        ? "+"
        : keyPart;
  if (Object.hasOwn(shiftedKeys, key)) {
    key = shiftedKeys[key]!;
    modifiers.add("Shift");
  }
  if (/^[a-z0-9]$/i.test(key)) key = key.toUpperCase();
  else if (!(key.length === 1 && "`,./;'[]\\=-".includes(key))) {
    const namedKey = namedKeys.find(
      (entry) => entry.toLowerCase() === key.toLowerCase(),
    );
    if (!namedKey) return null;
    key = namedKey;
  }
  return [
    ...modifierOrder.filter((modifier) => modifiers.has(modifier)),
    key,
  ].join("+");
}

export function eventChord(
  event: ShortcutEvent,
  platform: ShortcutPlatform,
): string | null {
  if (
    event.key === "Dead" ||
    event.key === "Process" ||
    event.getModifierState?.("AltGraph")
  )
    return null;
  const modifiers: string[] = [];
  if (event.ctrlKey) modifiers.push(platform === "other" ? "Mod" : "Ctrl");
  if (event.metaKey) modifiers.push(platform === "mac" ? "Mod" : "Meta");
  if (event.altKey) modifiers.push("Alt");
  if (event.shiftKey) modifiers.push("Shift");
  let key =
    event.key === " " ? "Space" : event.key === "+" ? "Plus" : event.key;
  // Option changes printable key values on macOS (Option+S is "ß"). Only
  // fall back for these modified characters; ordinary text keeps its layout.
  if (platform === "mac" && event.altKey && (event.key.codePointAt(0) ?? 0) > 0x7f) {
    const code = event.code ?? "";
    const alphanumeric = /^(?:Key([A-Z])|Digit([0-9]))$/.exec(code);
    const physical = alphanumeric?.[1] ?? alphanumeric?.[2] ??
      (Object.hasOwn(physicalPunctuation, code) ? physicalPunctuation[code] : undefined);
    if (!physical) return null;
    key = physical;
  }
  return normalizeChord([...modifiers, key].join("+"));
}

export function displayChord(
  chord: string,
  platform: ShortcutPlatform,
): string {
  const normalized = normalizeChord(chord);
  if (!normalized) return "";
  if (platform === "other") return normalized.replace(/^Mod(?=\+)/, "Ctrl");
  const symbols: Record<string, string> = {
    Mod: "⌘",
    Ctrl: "⌃",
    Meta: "⌘",
    Alt: "⌥",
    Shift: "⇧",
  };
  return normalized
    .split("+")
    .map((part) => symbols[part] ?? part)
    .join("");
}

// Settings are shared across platforms; reject collisions on either primary modifier.
function portableChord(chord: string): string {
  return chord.replace(/(?:Ctrl|Meta)(?=\+)/g, "Mod");
}
function reserved(chord: string): boolean {
  const physicalParts = chord.split("+");
  const physicalKey = physicalParts.pop()!;
  // Explicit Meta can become the Windows key; portable Mod is the app modifier.
  if (physicalParts.includes("Meta")) return true;
  // macOS and Unix text controls use physical Control-letter editing bindings.
  // Keep these distinct from portable Mod-letter actions such as Mod+E.
  if (physicalParts.includes("Ctrl") && /^[A-Z]$/.test(physicalKey))
    return true;
  const portable = portableChord(chord);
  const parts = portable.split("+");
  const key = parts.pop()!;
  const modifiers = new Set(parts);
  if (["Escape", "F5", "F11", "F12"].includes(key)) return true;
  if (
    modifiers.has("Alt") &&
    [
      "F4",
      "Tab",
      "Escape",
      "ArrowLeft",
      "ArrowRight",
      "Space",
      "Backspace",
      "Delete",
    ].includes(key)
  )
    return true;
  if (
    modifiers.has("Mod") &&
    [
      "Q",
      "W",
      "R",
      "L",
      "Tab",
      "N",
      "T",
      "A",
      "C",
      "V",
      "X",
      "Z",
      "Y",
      "Backspace",
      "Delete",
      "Home",
      "End",
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "Insert",
      "Space",
    ].includes(key)
  )
    return true;
  if (modifiers.has("Mod") && modifiers.has("Shift") && key === "I")
    return true;
  if (modifiers.has("Shift") && ["Insert", "Delete"].includes(key)) return true;
  // Ordinary typing, navigation, and editing must remain available in the document.
  if (!modifiers.has("Mod") && !modifiers.has("Alt")) {
    return (
      !(modifiers.has("Shift") && /^F\d+$/.test(key)) && !/^F\d+$/.test(key)
    );
  }
  return false;
}

function validationError(
  id: ShortcutActionId,
  candidate: string,
  accepted: ShortcutOverrides,
): string | null {
  const action = shortcutActions.find((entry) => entry.id === id);
  if (!action) return "Unknown shortcut action.";
  if (action.fixed) return "This shortcut is fixed and cannot be changed.";
  const normalized = normalizeChord(candidate);
  if (!normalized)
    return "Enter a valid shortcut with one key and supported modifiers.";
  if (reserved(normalized))
    return "This shortcut is reserved for the system, browser, or text editing.";
  const portable = portableChord(normalized);
  for (const other of shortcutActions) {
    if (other.id === id) continue;
    if (
      portableChord(other.defaultChord) === portable ||
      (accepted[other.id] && portableChord(accepted[other.id]!) === portable)
    )
      return `This shortcut is already assigned to ${other.label}.`;
  }
  return null;
}

/** Read a fixed number of own data properties; imported JSON cannot add action IDs. */
export function parseShortcutOverrides(value: unknown): ShortcutOverrides {
  const accepted: ShortcutOverrides = {};
  if (!value || typeof value !== "object" || Array.isArray(value))
    return accepted;
  try {
    const prototype: unknown = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return accepted;
    for (const action of shortcutActions) {
      const descriptor = Object.getOwnPropertyDescriptor(value, action.id);
      if (
        !descriptor ||
        !("value" in descriptor) ||
        typeof descriptor.value !== "string"
      )
        continue;
      const normalized = normalizeChord(descriptor.value);
      if (
        !normalized ||
        normalized === action.defaultChord ||
        validationError(action.id, normalized, accepted)
      )
        continue;
      accepted[action.id] = normalized;
    }
  } catch {
    return {};
  }
  return accepted;
}

export function validateShortcut(
  id: ShortcutActionId,
  candidate: string,
  overrides: ShortcutOverrides,
): string | null {
  return validationError(id, candidate, parseShortcutOverrides(overrides));
}

export function resolveShortcuts(
  overrides: ShortcutOverrides,
): Record<ShortcutActionId, string> {
  const safe = parseShortcutOverrides(overrides);
  return Object.fromEntries(
    shortcutActions.map((action) => [
      action.id,
      safe[action.id] ?? action.defaultChord,
    ]),
  ) as Record<ShortcutActionId, string>;
}

function editingTarget(target: unknown): boolean {
  if (!target || typeof target !== "object") return false;
  const element = target as {
    tagName?: string;
    isContentEditable?: boolean;
    closest?: (selector: string) => unknown;
  };
  if (
    element.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/i.test(element.tagName ?? "")
  )
    return true;
  return Boolean(
    element.closest?.(
      'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"]',
    ),
  );
}

export function matchShortcut(
  event: ShortcutEvent,
  overrides: ShortcutOverrides,
  platform: ShortcutPlatform,
): ShortcutActionId | null {
  if (
    event.defaultPrevented ||
    event.repeat ||
    event.isComposing ||
    event.getModifierState?.("AltGraph")
  )
    return null;
  const chord = eventChord(event, platform);
  if (!chord) return null;
  const resolved = resolveShortcuts(overrides);
  const isEditing = editingTarget(event.target);
  for (const action of shortcutActions) {
    if (isEditing && !action.allowInInput) continue;
    const physical = resolved[action.id].replace(
      platform === "mac" ? /^Meta(?=\+)/ : /^Ctrl(?=\+)/,
      "Mod",
    );
    if (physical === chord) return action.id;
  }
  return null;
}
