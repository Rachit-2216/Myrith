import {
  Link,
  NavLink,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { PageShell } from "../components/Page";
import { Badge, Select } from "../components/ui";
import {
  settingsGroups,
  settingsPath,
  settingsSection,
  settingsSections,
} from "../settings/registry";
import { AIProviders } from "../settings/AIProviders";
import {
  AudioSettings,
  PrivacySettings,
  RetrievalSettings,
  SkillsSettings,
} from "../settings/IntelligenceSettings";
import {
  AboutSettings,
  AppearanceSettings,
  DataSettings,
  FinancialConnectionSettings,
  GeneralSettings,
  HelpSettings,
  ProfileSettings,
  UpdateSettings,
} from "../settings/WorkspaceSettings";
import { KeybindSettings } from "../settings/KeybindSettings";
import { useSettings } from "../settings/SettingsState";
import "../settings/settings.css";
const pages = {
  general: GeneralSettings,
  appearance: AppearanceSettings,
  "ai-providers": AIProviders,
  "retrieval-memory": RetrievalSettings,
  "skills-tools": SkillsSettings,
  "ai-privacy": PrivacySettings,
  keybinds: KeybindSettings,
  audio: AudioSettings,
  "financial-connections": FinancialConnectionSettings,
  "data-backups": DataSettings,
  "profiles-household": ProfileSettings,
  "updates-sync": UpdateSettings,
  "setup-help": HelpSettings,
  about: AboutSettings,
};
export default function Settings() {
  const location = useLocation();
  const navigate = useNavigate();
  const section = settingsSection(location.pathname, location.search);
  const { persistenceError } = useSettings();
  if (location.pathname !== settingsPath(section.id) || location.search)
    return <Navigate to={settingsPath(section.id)} replace />;
  const Page = pages[section.id];
  return (
    <PageShell
      title="Settings"
      description="A workspace shaped around you. Clear choices, deliberate permissions."
      always
    >
      <div className="settings-hub">
        <nav className="settings-categories" aria-label="Settings sections">
          <div className="settings-nav-title">
            <span>YOUR WORKSPACE</span>
            <Badge>Local first</Badge>
          </div>
          <div className="settings-category-links">
            {settingsGroups.map((group) => (
              <div key={group}>
                <p className="settings-group-label">{group}</p>
                {settingsSections
                  .filter((s) => s.group === group)
                  .map((s) => (
                    <NavLink
                      key={s.id}
                      to={settingsPath(s.id)}
                      className="settings-category"
                    >
                      <s.icon size={15} />
                      <span>{s.label}</span>
                    </NavLink>
                  ))}
              </div>
            ))}
          </div>
          <div className="settings-compact-select">
            <Select
              label="Settings section"
              value={section.id}
              onChange={(v) => navigate("/settings/" + v)}
              options={settingsSections.map((s) => ({
                value: s.id,
                label: s.label,
              }))}
            />
          </div>
        </nav>
        <div className="settings-destination" key={section.id}>
          <header className="settings-destination-heading">
            <span className="settings-section-mark">
              <section.icon size={21} />
            </span>
            <div>
              <h2>{section.label}</h2>
              <p>{section.description}</p>
            </div>
          </header>
          {persistenceError && (
            <p role="alert" className="validation">
              This preference works for now, but optional storage is blocked. It
              may reset on reload.
            </p>
          )}
          <Page />
          {import.meta.env.DEV && (
            <Link className="button button-ghost" to="/__showcase">
              Open internal component showcase
            </Link>
          )}
        </div>
      </div>
    </PageShell>
  );
}
