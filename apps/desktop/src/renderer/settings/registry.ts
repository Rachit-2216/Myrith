import {
  AudioLines,
  BookOpen,
  BrainCircuit,
  Database,
  Globe2,
  Info,
  Keyboard,
  Link2,
  Monitor,
  Palette,
  Settings2,
  ShieldCheck,
  Users,
} from "lucide-react";
export const settingsSections = [
  {
    id: "general",
    label: "General",
    group: "Workspace",
    icon: Settings2,
    description: "The details that make this workspace yours.",
  },
  {
    id: "appearance",
    label: "Appearance",
    group: "Workspace",
    icon: Palette,
    description: "A considered palette. A comfortable rhythm.",
  },
  {
    id: "ai-providers",
    label: "AI Providers",
    group: "Intelligence",
    icon: BrainCircuit,
    description: "Choose how Tywin will think, and where your context will go.",
  },
  {
    id: "retrieval-memory",
    label: "Retrieval & Memory",
    group: "Intelligence",
    icon: Database,
    description: "Source-grounded answers begin with deliberate retrieval.",
  },
  {
    id: "skills-tools",
    label: "Skills & Tools",
    group: "Intelligence",
    icon: BookOpen,
    description:
      "Useful capabilities, with a clear boundary around every action.",
  },
  {
    id: "ai-privacy",
    label: "AI Privacy & Permissions",
    group: "Intelligence",
    icon: ShieldCheck,
    description: "Your records. Your decision about every provider.",
  },
  {
    id: "keybinds",
    label: "Keybinds",
    group: "Workspace",
    icon: Keyboard,
    description:
      "Keep your hands on the keyboard. Make the shortcuts your own.",
  },
  {
    id: "audio",
    label: "Audio",
    group: "Intelligence",
    icon: AudioLines,
    description:
      "A place for optional voice, with explicit capture permission.",
  },
  {
    id: "financial-connections",
    label: "Financial Connections",
    group: "Data & access",
    icon: Link2,
    description: "A clear view of every future source of financial records.",
  },
  {
    id: "data-backups",
    label: "Data & Backups",
    group: "Data & access",
    icon: Database,
    description: "Protected records, portable backups and considered recovery.",
  },
  {
    id: "profiles-household",
    label: "Profiles & Household",
    group: "Data & access",
    icon: Users,
    description:
      "Personal by default. Shared only with a deliberate invitation.",
  },
  {
    id: "updates-sync",
    label: "Updates & Sync",
    group: "Application",
    icon: Globe2,
    description: "Understand what changes and what leaves your device.",
  },
  {
    id: "setup-help",
    label: "Setup & Help",
    group: "Application",
    icon: Monitor,
    description: "Find your way around MYRITH and its current boundaries.",
  },
  {
    id: "about",
    label: "About MYRITH",
    group: "Application",
    icon: Info,
    description: "Wisdom in every number.",
  },
] as const;
export type SettingsSectionId = (typeof settingsSections)[number]["id"];
export const settingsPath = (id: SettingsSectionId) => `/settings/${id}`;
const legacy: Record<string, SettingsSectionId> = {
  General: "general",
  Appearance: "appearance",
  "Local Profile": "profiles-household",
  Security: "data-backups",
  "Data and Backups": "data-backups",
  "AI Providers": "ai-providers",
  Privacy: "ai-privacy",
  Connections: "financial-connections",
  Updates: "updates-sync",
  About: "about",
};
export function settingsSection(path: string, search = "") {
  const slug = path.split("/")[2];
  return (
    settingsSections.find((s) => s.id === slug) ??
    settingsSections.find(
      (s) => s.id === legacy[new URLSearchParams(search).get("section") ?? ""],
    ) ??
    settingsSections[0]
  );
}
// Each category has its own destination even when the main sidebar is collapsed.
export const settingsGroups = [
  "Workspace",
  "Intelligence",
  "Data & access",
  "Application",
] as const;
