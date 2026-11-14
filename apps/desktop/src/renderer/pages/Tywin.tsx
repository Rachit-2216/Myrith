import { PageShell } from "../components/Page";
import { TywinConversation } from "../components/TywinConversation";
import { SurfacePanel, Badge, SectionHeader } from "../components/ui";
export default function Tywin() {
  return (
    <PageShell
      title="Tywin"
      eyebrow="Intelligence, with context"
      description="A place to ask better questions about your financial world."
    >
      <div className="dashboard-grid">
        <SurfacePanel>
          <TywinConversation />
        </SurfacePanel>
        <div className="stack">
          <SurfacePanel>
            <SectionHeader title="Permission, before action" />
            <p className="muted small-copy">
              Inspect the intended boundary between an explanation and an
              action. Every proposed change will need your approval.
            </p>
            <div className="list-row">
              <span>Provider</span>
              <Badge>Not connected</Badge>
            </div>
            <div className="list-row">
              <span>Data access</span>
              <Badge>Demo fixtures only</Badge>
            </div>
            <div className="list-row">
              <span>Tool execution</span>
              <Badge>Illustration</Badge>
            </div>
          </SurfacePanel>
          <SurfacePanel>
            <SectionHeader title="A source behind the answer" />
            <p className="small-copy muted">
              Structured citations make the underlying records inspectable. This
              preview cites the central synthetic snapshot, never a real bank or
              broker.
            </p>
          </SurfacePanel>
        </div>
      </div>
    </PageShell>
  );
}
