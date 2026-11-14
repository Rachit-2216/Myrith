import type { ReactNode } from "react";
import { LockKeyhole } from "lucide-react";
import { Badge, Button, Select, SurfacePanel } from "../components/ui";
export function SettingRow({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="setting-item">
      <div>
        <h3>{title}</h3>
        {description && <p>{description}</p>}
      </div>
      <div className="setting-control">{children}</div>
    </div>
  );
}
export function SettingsCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <SurfacePanel className="settings-card">
      <header>
        <h3>{title}</h3>
        {description && <p className="muted small-copy">{description}</p>}
      </header>
      {children}
    </SurfacePanel>
  );
}
export function PendingSelect({
  label,
  text = "Available after verified connection",
}: {
  label: string;
  text?: string;
}) {
  return (
    <Select
      label={label}
      disabled
      value="pending"
      onChange={() => undefined}
      options={[{ value: "pending", label: text }]}
    />
  );
}
export function PendingActions({
  reason,
  actions,
}: {
  reason: string;
  actions: string[];
}) {
  return (
    <div className="pending-actions">
      <div className="row wrap">
        {actions.map((a) => (
          <Button key={a} disabled title={reason}>
            {a}
          </Button>
        ))}
      </div>
      <p className="muted small-copy">
        <LockKeyhole size={12} className="inline" /> {reason}
      </p>
    </div>
  );
}
export function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="settings-fact">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
export function PendingBadge() {
  return <Badge>Not connected</Badge>;
}
