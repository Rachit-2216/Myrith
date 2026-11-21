import { Suspense, useEffect, useRef, lazy, type ReactNode } from "react";
import {
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Monitor,
  Moon,
  Search,
  Sparkles,
  Sun,
} from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { Mark } from "./Mark";
import { routeAt, routePath, routes, type RouteDefinition } from "./routes";
import { useWorkspace } from "./state/Workspace";
import { useRuntime } from "./Runtime";
import { CommandPalette } from "./components/CommandPalette";
import { TywinConversation } from "./components/TywinConversation";
import {
  Badge,
  Button,
  Drawer,
  Dialog,
  EmptyState,
  IconButton,
  LoadingState,
  PageHeader,
  Select,
  Toast,
  Tooltip,
} from "./components/ui";
import { useSettings } from "./settings/SettingsState";
import { useOptionalVault } from "./vault/Vault";
import { PersonalWorkspace } from "./vault/PersonalWorkspace";
import {
  displayChord,
  matchShortcut,
  resolveShortcuts,
} from "./settings/shortcuts";
import {
  settingsPath,
  settingsSection,
  settingsSections,
} from "./settings/registry";
const Showcase = import.meta.env.DEV
  ? lazy(() => import("./pages/Showcase"))
  : null;
export function SidebarItem({
  route,
  collapsed,
}: {
  route: RouteDefinition;
  collapsed: boolean;
}) {
  const Icon = route.icon;
  const link = (
    <NavLink
      to={route.path}
      end={route.id !== "settings"}
      className={({ isActive }) =>
        `sidebar-item ${isActive ? "is-active" : ""}`
      }
      aria-label={collapsed ? route.label : undefined}
    >
      <Icon size={17} />
      {!collapsed && (
        <>
          <span>{route.label}</span>
          {route.id === "tywin" && <span className="nav-preview">Preview</span>}
        </>
      )}
    </NavLink>
  );
  return collapsed ? <Tooltip label={route.label}>{link}</Tooltip> : link;
}
export function SidebarGroup({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="sidebar-group">
      <p className="sidebar-group-label">{label}</p>
      {children}
    </div>
  );
}
export function Breadcrumbs({
  page,
  detail,
}: {
  page: string;
  detail: string;
}) {
  return (
    <nav aria-label="Breadcrumb" className="breadcrumbs">
      <span>{page}</span>
      <ChevronRight size={12} />
      <span>{detail}</span>
    </nav>
  );
}
export function Shell() {
  const vault = useOptionalVault();
  const personal = vault?.status?.workspace === "personal";
  const identity = personal ? vault?.status?.profile?.label ?? "Personal vault" : "Fictional Maya Rao";
  const {
    preferences,
    setPreference,
    mode,
    setMode,
    overlay,
    setOverlay,
    toast,
    clearToast,
  } = useWorkspace();
  const { connection } = useRuntime();
  const { preferences: settingsPreferences } = useSettings();
  const platform = /Mac|iPhone|iPad/.test(navigator.platform) ? "mac" : "other";
  const shortcuts = resolveShortcuts(settingsPreferences.shortcuts);
  const location = useLocation();
  const navigate = useNavigate();
  const route = routeAt(location.pathname);
  const mainRef = useRef<HTMLElement>(null);
  const initial = useRef(true);
  useEffect(() => {
    if (initial.current) {
      initial.current = false;
      return;
    }
    mainRef.current?.scrollTo({ top: 0 });
  }, [location.pathname]);
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      const action = matchShortcut(e, settingsPreferences.shortcuts, platform);
      if (!action) return;
      // Local dialogs and menus own their keyboard lifecycle. Never navigate
      // beneath one, including a shortcut-capture dialog.
      const localDialog = document.querySelector(
        '[role="dialog"], [role="alertdialog"], [role="menu"]',
      );
      if (localDialog && !overlay) return;
      if (overlay && !["command", "tywin", "close-overlay"].includes(action))
        return;
      if (action === "close-overlay") {
        if (overlay) {
          e.preventDefault();
          setOverlay(null);
        }
        return;
      }
      e.preventDefault();
      if (action === "command")
        setOverlay(overlay === "command" ? null : "command");
      else if (action === "tywin")
        setOverlay(overlay === "tywin" ? null : "tywin");
      else if (action === "sidebar")
        setPreference("collapsed", !preferences.collapsed);
      else if (action === "settings") navigate(settingsPath("general"));
      else if (action === "focus-search") {
        const search = mainRef.current?.querySelector<HTMLInputElement>(
          'input[type="search"]:not(:disabled)',
        );
        if (search && search.getClientRects().length) search.focus();
        else setOverlay("command");
      } else if (action === "context-actions") setOverlay("context");
      else {
        // Hash history updates before a lazy route commits. Consecutive
        // navigation keys should advance from that URL, not an older render.
        const activePath = window.location.hash.slice(1).split("?")[0] || "/";
        const paths = activePath.startsWith("/settings")
          ? settingsSections.map((s) => settingsPath(s.id))
          : routes.map((r) => r.path);
        const current = activePath.startsWith("/settings")
          ? settingsPath(settingsSection(activePath).id)
          : activePath;
        const index = paths.indexOf(current);
        const direction = action === "next-section" ? 1 : -1;
        navigate(
          paths[
            (Math.max(index, 0) + direction + paths.length) % paths.length
          ]!,
        );
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [
    overlay,
    preferences.collapsed,
    setOverlay,
    setPreference,
    settingsPreferences.shortcuts,
    platform,
    navigate,
    location.pathname,
  ]);
  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`app-shell ${preferences.collapsed ? "sidebar-collapsed" : ""}`}
      >
        <a
          href="#workspace"
          className="skip-link"
          onClick={(e) => {
            e.preventDefault();
            mainRef.current?.focus();
          }}
        >
          Skip to workspace
        </a>
        <aside className="sidebar" aria-label="Application sidebar">
          <Link
            to={routePath("home")}
            className="sidebar-brand"
            aria-label="MYRITH Home"
          >
            <Mark />
            {!preferences.collapsed && <span>MYRITH</span>}
          </Link>
          <div className="sidebar-workspace">
            {preferences.collapsed ? (
              <span className="workspace-avatar">{personal ? identity.slice(0,1) : "M"}</span>
            ) : (
              <>
                <span className="workspace-avatar">{personal ? identity.slice(0,1) : "M"}</span>
                <span>
                  <strong>{personal ? "Personal workspace" : "Demo workspace"}</strong>
                  <small>{identity}</small>
                </span>
                <span className="workspace-chevron">⌄</span>
              </>
            )}
          </div>
          <nav className="sidebar-nav" aria-label="Main navigation">
            {(["Workspace", "Intelligence", "Management"] as const).map(
              (group) => (
                <SidebarGroup key={group} label={group}>
                  {routes
                    .filter((r) => r.group === group && r.id !== "settings")
                    .map((r) => (
                      <SidebarItem
                        key={r.id}
                        route={r}
                        collapsed={preferences.collapsed}
                      />
                    ))}
                </SidebarGroup>
              ),
            )}
          </nav>
          <div className="sidebar-bottom">
            <SidebarItem
              route={routes.find((r) => r.id === "settings")!}
              collapsed={preferences.collapsed}
            />
            <div className="sidebar-utility">
              <IconButton
                label={
                  preferences.collapsed ? "Expand sidebar" : "Collapse sidebar"
                }
                onClick={() =>
                  setPreference("collapsed", !preferences.collapsed)
                }
              >
                {preferences.collapsed ? (
                  <ChevronRight size={16} />
                ) : (
                  <ChevronLeft size={16} />
                )}
              </IconButton>
              {!preferences.collapsed && (
                <button
                  className="runtime-status"
                  onClick={() => navigate(settingsPath("about"))}
                >
                  <span
                    className={`status-dot ${connection.phase === "ready" ? "positive" : "warning"}`}
                  />
                  {connection.phase === "ready"
                    ? "Desktop ready"
                    : "Check connection"}
                </button>
              )}
            </div>
          </div>
        </aside>
        <div className="workspace-shell">
          <header className="topbar">
            <div className="history-controls">
              <IconButton label="Go back" onClick={() => navigate(-1)}>
                <ArrowLeft size={15} />
              </IconButton>
              <IconButton label="Go forward" onClick={() => navigate(1)}>
                <ArrowRight size={15} />
              </IconButton>
            </div>
            <Breadcrumbs
              page={route?.label || "Workspace"}
              detail={route?.breadcrumb || "Navigation"}
            />
            <div className="topbar-tools">
              <button
                className="command-trigger"
                aria-label={`Find anything${displayChord(shortcuts.command, platform)}`}
                onClick={() => setOverlay("command")}
              >
                <Search size={15} />
                <span>Find anything</span>
                <kbd>{displayChord(shortcuts.command, platform)}</kbd>
              </button>
              <Tooltip label="Change color theme">
                <button
                  className="button icon-button"
                  aria-label={`Switch to ${preferences.theme === "dark" ? "light" : "dark"} theme`}
                  onClick={() =>
                    setPreference(
                      "theme",
                      preferences.theme === "dark" ? "light" : "dark",
                    )
                  }
                >
                  {preferences.theme === "dark" ? (
                    <Sun size={16} />
                  ) : (
                    <Moon size={16} />
                  )}
                </button>
              </Tooltip>
              <Button variant="ghost" onClick={() => setOverlay("tywin")}>
                <Sparkles size={16} />
                <span>Ask Tywin</span>
              </Button>
            </div>
          </header>
          <main
            ref={mainRef}
            className="main-content"
            id="workspace"
            tabIndex={-1}
          >
            <div className="workspace-toolbar">
              <div className="row">
                <Monitor size={13} />
                <Badge tone="accent">
                  {personal ? "Personal vault · unlocked" : mode === "demo" ? "Demo data" : "Demo preview"}
                </Badge>
                <span>
                  {personal ? "Encrypted local vault · private by default" : mode === "demo"
                    ? "Fictional workspace · 12 Nov 2026 · no providers connected"
                    : "Empty workspace · no financial records stored"}
                </span>
              </div>
              {vault ? <div className="row"><Button busy={vault.busy} onClick={() => void vault.run(api => personal ? api.selectWorkspace("demo") : api.selectWorkspace("personal"))}>{personal ? "Explore Demo" : "Enter Personal"}</Button>{personal && <Button busy={vault.busy} onClick={() => void vault.run(api => api.lock())}>Lock Now</Button>}</div> : <Select
                label="Workspace content"
                value={mode}
                onChange={(v) => setMode(v === "empty" ? "empty" : "demo")}
                options={[
                  { value: "demo", label: "Demonstration" },
                  { value: "empty", label: "Empty workspace" },
                ]}
              />}
            </div>
            {vault?.error && <p role="alert" className="validation">{vault.error}</p>}
            <motion.div
              key={location.pathname}
              className="route-content"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
            >
              <Suspense fallback={<LoadingState />}>
                <Routes>
                  {routes.map((r) => (
                    <Route
                      key={r.id}
                      path={r.id === "settings" ? "/settings/*" : r.path}
                      element={personal && r.id !== "settings" && r.id !== "banking" ? <PersonalWorkspace title={r.label} home={r.id === "home"} /> : <r.component />}
                    />
                  ))}
                  {Showcase && (
                    <Route path="/__showcase" element={personal ? <PersonalWorkspace title="Workspace" /> : <Showcase />} />
                  )}
                  <Route
                    path="*"
                    element={
                      <div className="page-shell">
                        <PageHeader
                          title="That page is not here"
                          description="This destination is not registered in your workspace."
                        />
                        <EmptyState
                          description="Choose a destination in the sidebar or return to your overview."
                          action={
                            <Button onClick={() => navigate(routePath("home"))}>
                              Go to Home
                            </Button>
                          }
                        />
                      </div>
                    }
                  />
                </Routes>
              </Suspense>
            </motion.div>
            <footer className="workspace-footer">
              <span>MYRITH · Wisdom in every number.</span>
              <Badge>{personal ? "Protected local workspace" : "Demonstration"}</Badge>
            </footer>
          </main>
        </div>
        <CommandPalette />
        <Dialog
          open={overlay === "context"}
          onOpenChange={(v) => {
            if (!v) setOverlay(null);
          }}
          title="Workspace actions"
          description={`Actions for ${route?.label || "this workspace"}`}
        >
          <div className="stack">
            <Button onClick={() => setOverlay("tywin")}>
              Ask Tywin about this page
            </Button>
            <Button
              onClick={() => {
                setPreference(
                  "theme",
                  preferences.theme === "dark" ? "light" : "dark",
                );
                setOverlay(null);
              }}
            >
              Change color theme
            </Button>
            <Button
              onClick={() => {
                navigate(settingsPath("general"));
                setOverlay(null);
              }}
            >
              Open Settings
            </Button>
          </div>
        </Dialog>
        <Drawer
          open={overlay === "tywin"}
          onOpenChange={(v) => {
            if (!v) setOverlay(null);
          }}
          title="Tywin"
          description={`Context: ${route?.label || "Workspace"}`}
        >
          {personal ? <EmptyState title="No financial context yet" description="Tywin has no provider connection or permission to access your vault. Financial context stays local by default." /> : <TywinConversation context={route?.label || "your workspace"} />}
        </Drawer>
        {toast && <Toast message={toast} onClose={clearToast} />}
      </div>
    </MotionConfig>
  );
}
