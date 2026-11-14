import { useState } from "react";
import { Landmark, ShieldCheck } from "lucide-react";
import { useSelection, useWorkspace } from "../state/Workspace";
import { PageShell, PreviewNote } from "../components/Page";
import {
  Badge,
  Button,
  Dialog,
  Drawer,
  FilterBar,
  SectionHeader,
  Select,
  SurfacePanel,
} from "../components/ui";
import {
  AccountSummaryCard,
  CurrencyDisplay,
  DataFreshnessIndicator,
  FinancialMetric,
  SourceEvidenceHint,
} from "../components/financial";
import { Chart } from "../components/charts";
import type { Account, Money } from "../types/workspace";
import "./core-screens.css";

export default function Banking() {
  const {
    data,
    preferences: { locale },
  } = useWorkspace();
  const [kind, setKind] = useSelection("banking-kind", "all");
  const [account, setAccount] = useState<Account | null>(null);
  const [connection, setConnection] = useState(false);
  const sum = (accounts: readonly Account[]): Money => ({
    currency: "INR",
    minorUnits: accounts
      .reduce((n, a) => n + BigInt(a.balance.minorUnits), 0n)
      .toString(),
  });
  const liquid = sum(data.accounts.filter((a) => a.kind !== "deposit"));
  const deposits = sum(data.accounts.filter((a) => a.kind === "deposit"));
  const filtered = data.accounts.filter(
    (a) => kind === "all" || a.kind === kind,
  );
  return (
    <PageShell
      title="Banking"
      eyebrow="Accounts & liquidity"
      description="Know which money is available today, and which is set aside."
      action={
        <Button onClick={() => setConnection(true)}>
          <Landmark size={15} />
          Connection preview
        </Button>
      }
    >
      <div className="core-stack">
        <div className="metric-grid">
          <FinancialMetric
            label="Total bank balances"
            value={data.summary.banking}
            note="Across 3 fictional accounts"
            locale={locale}
          />
          <FinancialMetric
            label="Liquid balances"
            value={liquid}
            note="Savings + current · not a withdrawal guarantee"
            locale={locale}
          />
          <FinancialMetric
            label="Deposits"
            value={deposits}
            note="Held separately from liquid balances"
            locale={locale}
          />
          <SurfacePanel className="core-panel">
            <p className="core-kicker">Ownership</p>
            <h2>{data.person}</h2>
            <p className="core-note mt-3">Individual · demonstration profile</p>
            <Badge>3 accounts · INR</Badge>
          </SurfacePanel>
        </div>
        <FilterBar>
          <Select
            label="Account type"
            value={kind}
            onChange={setKind}
            options={[
              { value: "all", label: "All account types" },
              { value: "savings", label: "Savings" },
              { value: "current", label: "Current" },
              { value: "deposit", label: "Deposits" },
            ]}
          />
          <span className="core-filter-count">
            {filtered.length} of {data.accounts.length} accounts · fictional
            Demo Meridian Bank
          </span>
        </FilterBar>
        <div className="grid-3">
          {filtered.map((a) => (
            <div className="stack" key={a.id}>
              <AccountSummaryCard
                account={a}
                locale={locale}
                onOpen={() => setAccount(a)}
              />
              <div className="row between px-1">
                <small className="muted">Maya Rao · Demo Meridian Bank</small>
                <Badge>{a.kind}</Badge>
              </div>
            </div>
          ))}
        </div>
        <div className="dashboard-grid">
          <Chart
            title="Balance distribution"
            description="The deposit is part of bank assets, but is not counted as liquid cash."
            kind="bar"
            data={data.accounts.map((a) => ({
              label: a.name,
              value: a.balance,
            }))}
            locale={locale}
          />
          <SurfacePanel className="core-panel">
            <SectionHeader title="Liquidity at a glance" />
            <div className="list-row">
              <span>
                Available-account balances
                <small>Savings and current combined</small>
              </span>
              <CurrencyDisplay value={liquid} locale={locale} />
            </div>
            <div className="list-row">
              <span>
                Fixed deposit<small>Access terms are unavailable</small>
              </span>
              <CurrencyDisplay value={deposits} locale={locale} />
            </div>
            <div className="core-banner mt-5">
              <ShieldCheck size={17} />
              <p>
                This view contains a synthetic snapshot. No institution has been
                connected and no balances are refreshing.
              </p>
            </div>
            <div className="mt-5">
              <DataFreshnessIndicator source={data.source} locale={locale} />
            </div>
          </SurfacePanel>
        </div>
        <SurfacePanel className="core-panel">
          <SectionHeader
            title="Deposits"
            description="Set-aside balances stay visible without being mistaken for everyday cash."
          />
          {data.accounts
            .filter((a) => a.kind === "deposit")
            .map((a) => (
              <div className="list-row" key={a.id}>
                <span>
                  <strong>{a.name}</strong>
                  <small>
                    Demo Meridian Bank · {data.person} · maturity and rate not
                    supplied
                  </small>
                </span>
                <div className="row">
                  <CurrencyDisplay value={a.balance} locale={locale} />
                  <Button onClick={() => setAccount(a)}>Deposit details</Button>
                </div>
              </div>
            ))}
        </SurfacePanel>
        <SourceEvidenceHint source={data.source} locale={locale} />
        <Drawer
          open={!!account}
          onOpenChange={(open) => {
            if (!open) setAccount(null);
          }}
          title={account?.name ?? "Account details"}
          description="Synthetic account · read-only demonstration"
        >
          {account && (
            <div className="stack">
              <CurrencyDisplay
                className="core-total"
                value={account.balance}
                locale={locale}
              />
              <dl className="core-definitions">
                <div>
                  <dt>Institution</dt>
                  <dd>Demo Meridian Bank · fictional</dd>
                </div>
                <div>
                  <dt>Owner</dt>
                  <dd>{data.person}</dd>
                </div>
                <div>
                  <dt>Account category</dt>
                  <dd>{account.kind}</dd>
                </div>
                <div>
                  <dt>Source</dt>
                  <dd>Synthetic snapshot</dd>
                </div>
              </dl>
              <p className="core-note">{account.description}</p>
              {account.kind === "deposit" && (
                <PreviewNote>
                  No maturity date, interest rate or premature withdrawal terms
                  were supplied. None are inferred.
                </PreviewNote>
              )}
              <SourceEvidenceHint source={data.source} locale={locale} />
              <Button disabled title="Bank synchronization is not implemented">
                Synchronization unavailable
              </Button>
            </div>
          )}
        </Drawer>
        <Dialog
          open={connection}
          onOpenChange={setConnection}
          title="Bank connections, preview"
          description="No authorization or bank synchronization is available."
        >
          <div className="stack">
            <p className="core-note">
              A future connection will identify its provider, permission scope
              and last successful refresh. Today these accounts are synthetic
              examples only.
            </p>
            <Button onClick={() => setConnection(false)}>
              Back to accounts
            </Button>
          </div>
        </Dialog>
      </div>
    </PageShell>
  );
}
