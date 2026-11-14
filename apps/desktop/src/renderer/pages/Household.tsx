import { useState } from "react";
import { LockKeyhole, Users } from "lucide-react";
import { useWorkspace } from "../state/Workspace";
import { PageShell, PreviewNote } from "../components/Page";
import {
  Badge,
  Button,
  Drawer,
  SectionHeader,
  SurfacePanel,
  Switch,
} from "../components/ui";
import { BudgetProgress, CurrencyDisplay } from "../components/financial";
export default function Household() {
  const { data, preferences } = useWorkspace();
  const [member, setMember] = useState<string | null>(null);
  const [visible, setVisible] = useState(true);
  return (
    <PageShell
      title="Household"
      eyebrow="Together, on your terms"
      description="A clear distinction between what is yours and what you choose to share."
    >
      <div className="grid-3 mb-6">
        <SurfacePanel>
          <p className="eyebrow">Fictional household</p>
          <h2>Maya & Neel</h2>
          <p className="muted small-copy mt-3">
            Two members · permission concepts only
          </p>
        </SurfacePanel>
        <SurfacePanel>
          <p className="eyebrow">Shared expense pool</p>
          <strong className="text-2xl">
            <CurrencyDisplay
              value={data.household.shared}
              locale={preferences.locale}
            />
          </strong>
          <p className="muted small-copy mt-3">
            Equal allocation · not added to personal net worth
          </p>
        </SurfacePanel>
        <SurfacePanel>
          <p className="eyebrow">Ownership model</p>
          <Badge tone="positive">
            <LockKeyhole size={12} /> Private by default
          </Badge>
          <p className="muted small-copy mt-3">
            No real household permission is granted.
          </p>
        </SurfacePanel>
      </div>
      <div className="grid-2">
        <SurfacePanel>
          <SectionHeader
            title="People & permissions"
            description="Illustrative roles, with explicit boundaries."
          />
          {data.household.members.map((m, index) => (
            <div className="list-row" key={m.id}>
              <div className="row">
                <span className="member-avatar">
                  <Users size={17} />
                </span>
                <span>
                  <strong>{m.name}</strong>
                  <small>
                    {index === 0 ? "Workspace owner" : "Illustrative member"} ·
                    fictional identity
                  </small>
                </span>
              </div>
              <Button onClick={() => setMember(m.name)}>Review access</Button>
            </div>
          ))}
          <PreviewNote>
            Authentication, invitations and enforcement are not implemented. The
            preview never exposes real personal records.
          </PreviewNote>
        </SurfacePanel>
        <SurfacePanel>
          <SectionHeader
            title="The joint allocation"
            description="Demo monthly expense sharing"
          />
          {data.household.members.map((m) => (
            <div className="list-row" key={m.id}>
              <span>
                {m.name}
                <small>50% share</small>
              </span>
              <CurrencyDisplay
                value={m.allocation}
                locale={preferences.locale}
              />
            </div>
          ))}
          <div className="list-row">
            <strong>Total shared expenses</strong>
            <CurrencyDisplay
              value={data.household.shared}
              locale={preferences.locale}
            />
          </div>
        </SurfacePanel>
        <SurfacePanel>
          <SectionHeader title="Private & shared spaces" />
          <div className="list-row">
            <span>
              <strong>Maya’s personal banking</strong>
              <small>Excluded from shared access in this example</small>
            </span>
            <Badge>
              <LockKeyhole size={11} /> Private
            </Badge>
          </div>
          <div className="list-row">
            <span>
              <strong>Household expense pool</strong>
              <small>Fictional equal allocation</small>
            </span>
            <Badge tone="accent">Shared preview</Badge>
          </div>
        </SurfacePanel>
        <SurfacePanel>
          <SectionHeader
            title="Shared goal composition"
            description="A permission-aware view of a joint goal"
          />
          <BudgetProgress
            label="Illustrative household reserve"
            spent={data.household.shared}
            budget={data.household.goalTarget}
            locale={preferences.locale}
          />
          <p className="muted small-copy mt-4">
            The ₹40,000 demonstration pool toward a ₹1,00,000 illustrative goal.
            This is separate from the personal Freedom buffer.
          </p>
        </SurfacePanel>
      </div>
      <Drawer
        open={!!member}
        onOpenChange={(v) => {
          if (!v) setMember(null);
        }}
        title={`${member || "Member"} · access preview`}
        description="Permission design only · no authorization or data sharing"
      >
        <div className="stack">
          <Badge>Interface preview</Badge>
          <Switch
            label="Show shared expense context in this preview"
            checked={visible}
            onChange={setVisible}
          />
          <p className="small-copy muted">
            Shared expense context is {visible ? "visible" : "hidden"} in this
            temporary permission illustration. Personal accounts remain outside
            this example.
          </p>
          <PreviewNote>
            Nothing is saved and no access rights are changed. Production
            household permissions require secure profiles and enforcement.
          </PreviewNote>
        </div>
      </Drawer>
    </PageShell>
  );
}
