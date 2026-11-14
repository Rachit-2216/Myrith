import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { isAppInfo, isHealth, isNull, isReply } from "../shared/ipc-contracts";
import type {
  AppInfo,
  ExternalLinkTarget,
  MyrithApi,
  RuntimeHealth,
} from "../shared/ipc-contracts";
import { Button, Badge, SurfacePanel } from "./components/ui";
export type Connection =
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

type RuntimeState = {
  connection: Connection;
  recheck: () => void;
  openLink: (target: ExternalLinkTarget) => Promise<void>;
  linkBusy: boolean;
  linkMessage: string;
};
const RuntimeContext = createContext<RuntimeState | null>(null);
export function useRuntime() {
  const value = useContext(RuntimeContext);
  if (!value) throw new Error("Runtime provider missing");
  return value;
}
export function RuntimeProvider({ children }: { children: ReactNode }) {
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

  return (
    <RuntimeContext.Provider
      value={{
        connection,
        recheck: () => setAttempt((v) => v + 1),
        openLink,
        linkBusy,
        linkMessage,
      }}
    >
      {children}
    </RuntimeContext.Provider>
  );
}
export function RuntimePanel() {
  const { connection, recheck, openLink, linkBusy, linkMessage } = useRuntime();
  const ready = connection.phase === "ready";
  const title = ready
    ? "Runtime connected"
    : connection.phase === "checking"
      ? "Checking runtime connection"
      : connection.reason === "missing"
        ? "Desktop connection unavailable"
        : "Runtime check interrupted";
  return (
    <SurfacePanel className="runtime-panel">
      <div className="row between">
        <div>
          <h2>{title}</h2>
          <p className="muted">
            {ready
              ? "The desktop app and its connection are responding."
              : "The desktop connection can be checked again."}
          </p>
        </div>
        <Button disabled={connection.phase === "checking"} onClick={recheck}>
          {ready
            ? "Recheck runtime"
            : connection.phase === "checking"
              ? "Checking…"
              : "Retry connection"}
        </Button>
      </div>
      {connection.phase === "error" && (
        <p role="alert">
          Your desktop connection could not be verified. Retry to check it
          again.
        </p>
      )}
      {ready && (
        <>
          <dl className="runtime-facts">
            <div>
              <dt>Version</dt>
              <dd>{connection.info.version}</dd>
            </div>
            <div>
              <dt>Platform</dt>
              <dd>
                {platformName[connection.info.platform]} ·{" "}
                {connection.info.arch}
              </dd>
            </div>
            <div>
              <dt>Build</dt>
              <dd>
                {connection.info.environment === "production"
                  ? "Production"
                  : "Development"}
              </dd>
            </div>
            <div>
              <dt>Connection checked</dt>
              <dd>
                <time dateTime={connection.health.checkedAt}>
                  {new Date(connection.health.checkedAt).toLocaleTimeString()}
                </time>
              </dd>
            </div>
          </dl>
          <details>
            <summary>Runtime build details</summary>
            <p>
              Electron {connection.info.runtime.electron} · Chromium{" "}
              {connection.info.runtime.chromium} · Node{" "}
              {connection.info.runtime.node}
            </p>
            <Badge>Sandboxed renderer</Badge>
          </details>
        </>
      )}
      <div className="row wrap runtime-links">
        <Button disabled={linkBusy} onClick={() => void openLink("website")}>
          MYRITH website
        </Button>
        <Button disabled={linkBusy} onClick={() => void openLink("repository")}>
          GitHub repository
        </Button>
      </div>
      <p role="status">{linkMessage}</p>
    </SurfacePanel>
  );
}
