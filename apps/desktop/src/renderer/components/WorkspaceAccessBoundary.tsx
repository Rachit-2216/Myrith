import type { ReactNode } from "react";
import { LockKeyhole } from "lucide-react";
import { Button, ErrorState, LoadingState } from "./ui";

export type WorkspaceAccessState =
  "preview" | "locked" | "unlocking" | "unlocked" | "unavailable";
/** Presentation seam only. A future privileged vault controller supplies the real state. */
export function WorkspaceAccessBoundary({
  state,
  children,
  onUnlock,
}: {
  state: WorkspaceAccessState;
  children: ReactNode;
  onUnlock?: () => void;
}) {
  if (state === "preview" || state === "unlocked") return children;
  if (state === "unlocking")
    return <LoadingState label="Opening your local workspace…" />;
  if (state === "unavailable")
    return (
      <ErrorState
        title="Your local workspace could not open"
        description="Close and reopen the app, or use the recovery controls when available. Internal storage details are never shown here."
      />
    );
  return (
    <section className="access-boundary" aria-label="Locked workspace">
      <LockKeyhole size={26} />
      <h2>Your local workspace is locked</h2>
      <p>Protected records are outside this view.</p>
      <Button onClick={onUnlock} disabled={!onUnlock}>
        Unlock workspace
      </Button>
      {!onUnlock && (
        <small>Unlock is unavailable in this interface preview.</small>
      )}
    </section>
  );
}
