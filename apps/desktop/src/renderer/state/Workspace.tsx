import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
  type Dispatch,
  type SetStateAction,
} from "react";
import {
  applyPreferences,
  readPreferences,
  writePreferences,
  type Preferences,
} from "./preferences";
import { demoWorkspace } from "../data/demo";
import { useOptionalVault } from "../vault/Vault";
export type Overlay = "command" | "tywin" | "context" | null;
type WorkspaceState = {
  preferences: Preferences;
  setPreference: <K extends keyof Omit<Preferences, "version">>(
    key: K,
    value: Preferences[K],
  ) => void;
  mode: "demo" | "empty";
  setMode: (value: "demo" | "empty") => void;
  overlay: Overlay;
  setOverlay: (value: Overlay) => void;
  notify: (message: string) => void;
  toast: string;
  clearToast: () => void;
  data: typeof demoWorkspace;
  selections: Record<string, string>;
  setSelection: (key: string, value: string) => void;
  savedResearch: string[];
  setSavedResearch: Dispatch<SetStateAction<string[]>>;
  savedReports: string[];
  setSavedReports: Dispatch<SetStateAction<string[]>>;
  pinnedExplanation: { question: string; answer: string } | null;
  setPinnedExplanation: Dispatch<
    SetStateAction<{ question: string; answer: string } | null>
  >;
};
const Context = createContext<WorkspaceState | null>(null);
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const vault = useOptionalVault();
  const [preferences, setPreferences] = useState(readPreferences);
  const [mode, setMode] = useState<"demo" | "empty">("demo");
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [toast, setToast] = useState("");
  const [selections, setSelections] = useState<Record<string, string>>({});
  const [savedResearch, setSavedResearch] = useState<string[]>([]);
  const [savedReports, setSavedReports] = useState<string[]>([]);
  const [pinnedExplanation, setPinnedExplanation] = useState<{
    question: string;
    answer: string;
  } | null>(null);
  useEffect(() => {
    applyPreferences(preferences);
    writePreferences(preferences);
  }, [preferences]);
  return (
    <Context.Provider
      value={{
        preferences,
        setPreference: (key, value) =>
          setPreferences((p) => ({ ...p, [key]: value })),
        mode: vault ? vault.status?.workspace === "demo" ? mode : "empty" : mode,
        setMode: (value) => {
          if (vault && value === "demo" && vault.status?.workspace !== "demo") {
            void vault.run(api => api.selectWorkspace("demo"));
          } else setMode(value);
        },
        overlay,
        setOverlay,
        toast,
        notify: setToast,
        clearToast: () => setToast(""),
        data: demoWorkspace,
        selections,
        setSelection: (key, value) =>
          setSelections((s) => ({ ...s, [key]: value })),
        savedResearch,
        setSavedResearch,
        savedReports,
        setSavedReports,
        pinnedExplanation,
        setPinnedExplanation,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw new Error("Workspace provider missing");
  return value;
}
export function useSelection(key: string, fallback: string) {
  const { selections, setSelection } = useWorkspace();
  return [
    selections[key] ?? fallback,
    (value: string) => setSelection(key, value),
  ] as const;
}
