import type { ReactNode } from "react";
import { useWorkspace } from "../state/Workspace";
import { Badge, Button, EmptyState, PageHeader } from "./ui";
import { useOptionalVault } from "../vault/Vault";
export function PageShell({
  title,
  eyebrow,
  description,
  action,
  children,
  always = false,
}: {
  title: string;
  eyebrow?: string;
  description: string;
  action?: ReactNode;
  children: ReactNode;
  always?: boolean;
}) {
  const { mode, setMode } = useWorkspace();
  const personal = useOptionalVault()?.status?.workspace === "personal";
  return (
    <div className="page-shell">
      <PageHeader
        title={title}
        eyebrow={eyebrow}
        description={description}
        action={mode === "demo" || always ? action : undefined}
      />
      {mode === "demo" || always ? (
        <>
          {!personal && <div className="data-disclosure sr-only">
            <Badge tone="accent">Demo data</Badge>
            <span>
              Fictional workspace · snapshot 12 Nov 2026 · no providers
              connected
            </span>
          </div>}
          {children}
        </>
      ) : (
        <EmptyState
          title="Your workspace starts here"
          description="This empty view is ready for a future local profile. No accounts or financial records have been stored."
          action={
            <Button onClick={() => setMode("demo")}>
              Explore demonstration
            </Button>
          }
        />
      )}
    </div>
  );
}
export function PreviewNote({ children }: { children: ReactNode }) {
  return <p className="preview-note">{children}</p>;
}
