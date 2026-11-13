import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  CircleHelp,
  GitBranch,
  LoaderCircle,
  Monitor,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { isAppInfo, isHealth, isNull, isReply } from "../shared/ipc-contracts";
import type {
  AppInfo,
  ExternalLinkTarget,
  MyrithApi,
  RuntimeHealth,
} from "../shared/ipc-contracts";
import { Mark } from "./Mark";

type Connection =
  | { phase: "checking" }
  | { phase: "error"; reason: "missing" | "interrupted" }
  | { phase: "ready"; info: AppInfo; health: RuntimeHealth };
const platformName = { win32: "Windows", darwin: "macOS", linux: "Linux" };

function getBridge(): MyrithApi | undefined {
  const api = window.myrith;
  return api &&
    typeof api.app?.getInfo === "function" &&
    typeof api.app?.getHealth === "function" &&
    typeof api.links?.open === "function"
    ? api
    : undefined;
}

/** A stalled bridge must remain recoverable, even if its promise never settles. */
function bounded<T>(operation: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(
      () => reject(new Error("Runtime request timed out")),
      8000,
    );
    operation.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      () => {
        window.clearTimeout(timer);
        reject(new Error("Runtime request failed"));
      },
    );
  });
}

export function App() {
  const [connection, setConnection] = useState<Connection>({
    phase: "checking",
  });
  const [attempt, setAttempt] = useState(0);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkMessage, setLinkMessage] = useState("");
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    let current = true;
    setConnection({ phase: "checking" });
    async function connect() {
      try {
        const api = getBridge();
        if (!api) {
          if (current) setConnection({ phase: "error", reason: "missing" });
          return;
        }
        const [info, health] = await bounded(
          Promise.all([api.app.getInfo(), api.app.getHealth()]),
        );
        if (
          !isReply(info, isAppInfo) ||
          !info.ok ||
          !isReply(health, isHealth) ||
          !health.ok
        )
          throw new Error("Invalid runtime response");
        if (current)
          setConnection({
            phase: "ready",
            info: info.data,
            health: health.data,
          });
      } catch {
        if (current) setConnection({ phase: "error", reason: "interrupted" });
      }
    }
    void connect();
    return () => {
      current = false;
    };
  }, [attempt]);

  async function openLink(target: ExternalLinkTarget) {
    if (linkBusy) return;
    setLinkBusy(true);
    setLinkMessage("");
    try {
      const api = getBridge();
      if (!api) throw new Error("Bridge unavailable");
      const result = await bounded(api.links.open(target));
      if (!isReply(result, isNull) || !result.ok)
        throw new Error("Link unavailable");
      if (mounted.current) setLinkMessage("Opened in your default browser.");
    } catch {
      if (mounted.current)
        setLinkMessage("The link could not be opened. Please try again.");
    } finally {
      if (mounted.current) setLinkBusy(false);
    }
  }

  const ready = connection.phase === "ready";
  const checking = connection.phase === "checking";
  const title = ready
    ? "Runtime connected"
    : checking
      ? "Checking runtime connection"
      : connection.reason === "missing"
        ? "Desktop connection unavailable"
        : "Runtime check interrupted";

  return (
    <div className="desktop-app">
      <a className="skip-link" href="#workspace">
        Skip to workspace
      </a>
      <header className="app-header">
        <div className="brand">
          <Mark />
          <span>MYRITH</span>
          <span className="brand-divider" />
          <span className="brand-caption">Desktop</span>
        </div>
        <div className="build-label">
          <span className="build-dot" />
          Foundation build
        </div>
      </header>

      <main id="workspace" className="workspace" tabIndex={-1}>
        <section className="welcome" aria-labelledby="welcome-title">
          <div className="welcome-copy">
            <div className="eyebrow">
              <span className="eyebrow-line" />A considered beginning
            </div>
            <h1 id="welcome-title">
              A quieter space
              <br />
              for <span>your money.</span>
            </h1>
            <p className="welcome-description">
              Welcome to MYRITH. Your dedicated desktop home is taking shape,
              one thoughtful step at a time.
            </p>
            <div className="foundation-note">
              <ShieldCheck size={17} aria-hidden="true" />
              <span>Local-first by design. Starting with the foundation.</span>
            </div>
          </div>
          <div
            className={`runtime-art ${ready ? "is-connected" : ""}`}
            aria-hidden="true"
          >
            <div className="art-grid" />
            <div className="art-caption">
              <span>THE DESKTOP FOUNDATION</span>
              <span>01 / 03</span>
            </div>
            <div className="runtime-stack">
              <div className="stack-layer stack-main">
                <span className="stack-number">01</span>
                <div>
                  <strong>Main</strong>
                  <span>Desktop runtime</span>
                </div>
                <span className="layer-dot" />
              </div>
              <div className="stack-layer stack-preload">
                <span className="stack-number">02</span>
                <div>
                  <strong>Preload</strong>
                  <span>Typed connection</span>
                </div>
                <span className="layer-dot" />
              </div>
              <div className="stack-layer stack-renderer">
                <Mark />
                <div>
                  <strong>Renderer</strong>
                  <span>Your workspace</span>
                </div>
                <span className="layer-dot" />
              </div>
            </div>
            <div className="art-bottom">
              <span className="art-bottom-line" />
              Three layers. One dedicated home.
            </div>
          </div>
        </section>

        <section
          className={`runtime-panel ${connection.phase === "error" ? "has-error" : ""}`}
          aria-labelledby="runtime-title"
        >
          <div className="runtime-summary">
            <div className={`status-icon ${checking ? "is-checking" : ""}`}>
              {ready ? (
                <Check size={20} aria-hidden="true" />
              ) : checking ? (
                <LoaderCircle size={20} aria-hidden="true" />
              ) : (
                <CircleHelp size={20} aria-hidden="true" />
              )}
            </div>
            <div
              className="runtime-message"
              role={connection.phase === "error" ? "alert" : "status"}
              aria-live={connection.phase === "error" ? "assertive" : "polite"}
              aria-atomic="true"
            >
              <h2 id="runtime-title">{title}</h2>
              <p>
                {ready
                  ? "The desktop app and its connection are responding."
                  : checking
                    ? "Verifying the connection to the desktop app…"
                    : connection.reason === "missing"
                      ? "Open MYRITH as a desktop app to connect to its runtime."
                      : "MYRITH could not verify its desktop connection. You can try again."}
              </p>
            </div>
            <button
              className="button button-secondary"
              disabled={checking}
              onClick={() => setAttempt((value) => value + 1)}
            >
              <RefreshCw
                size={15}
                className={checking ? "spin" : ""}
                aria-hidden="true"
              />
              {connection.phase === "error"
                ? "Retry connection"
                : "Recheck runtime"}
            </button>
          </div>
          <div className="runtime-details">
            <div>
              <span className="detail-label">Version</span>
              <span className="detail-value">
                {ready ? connection.info.version : "Awaiting runtime"}
              </span>
            </div>
            <div>
              <span className="detail-label">Platform</span>
              <span className="detail-value">
                {ready
                  ? `${platformName[connection.info.platform]} · ${connection.info.arch}`
                  : "Awaiting runtime"}
              </span>
            </div>
            <div>
              <span className="detail-label">Build</span>
              <span className="detail-value">
                {ready
                  ? connection.info.environment === "production"
                    ? "Production"
                    : "Development"
                  : "Awaiting runtime"}
              </span>
            </div>
            <div>
              <span className="detail-label">Connection checked</span>
              <span className="detail-value">
                {ready ? (
                  <time dateTime={connection.health.checkedAt}>
                    {new Date(connection.health.checkedAt).toLocaleTimeString(
                      [],
                      { hour: "2-digit", minute: "2-digit", second: "2-digit" },
                    )}
                  </time>
                ) : checking ? (
                  "Checking…"
                ) : (
                  "Not verified"
                )}
              </span>
            </div>
          </div>
          {ready && (
            <details className="build-details">
              <summary>Runtime build details</summary>
              <dl>
                <div>
                  <dt>Electron</dt>
                  <dd>{connection.info.runtime.electron}</dd>
                </div>
                <div>
                  <dt>Chromium</dt>
                  <dd>{connection.info.runtime.chromium}</dd>
                </div>
                <div>
                  <dt>Node.js</dt>
                  <dd>{connection.info.runtime.node}</dd>
                </div>
              </dl>
            </details>
          )}
        </section>

        <section className="next-chapter" aria-labelledby="next-title">
          <div className="section-heading">
            <h2 id="next-title">Room to grow.</h2>
            <span>Not available in this build</span>
          </div>
          <div className="planned-areas">
            <div className="planned-area">
              <span className="area-number">01</span>
              <div>
                <h3>Overview</h3>
                <p>A clearer view of your finances.</p>
              </div>
              <span className="planned-tag">Planned</span>
            </div>
            <div className="planned-area">
              <span className="area-number">02</span>
              <div>
                <h3>Transactions</h3>
                <p>The details, brought together.</p>
              </div>
              <span className="planned-tag">Planned</span>
            </div>
            <div className="planned-area">
              <span className="area-number">03</span>
              <div>
                <h3>Accounts</h3>
                <p>A home for the bigger picture.</p>
              </div>
              <span className="planned-tag">Planned</span>
            </div>
          </div>
          <p className="scope-note">
            This build verifies the desktop foundation. Financial features and
            data storage are not available yet.
          </p>
        </section>

        <footer className="workspace-footer">
          <span>
            <Monitor size={14} aria-hidden="true" />
            Made for your desktop.
          </span>
          <div className="footer-links">
            <button
              disabled={!ready || linkBusy}
              onClick={() => void openLink("website")}
              aria-label="MYRITH website"
            >
              MYRITH website
              <ArrowUpRight size={14} aria-hidden="true" />
            </button>
            <button
              disabled={!ready || linkBusy}
              onClick={() => void openLink("repository")}
              aria-label="GitHub repository"
            >
              <GitBranch size={14} aria-hidden="true" />
              GitHub
              <ArrowUpRight size={14} aria-hidden="true" />
            </button>
          </div>
        </footer>
        <p className="link-message" role="status" aria-live="polite">
          {linkMessage}
        </p>
      </main>
    </div>
  );
}
