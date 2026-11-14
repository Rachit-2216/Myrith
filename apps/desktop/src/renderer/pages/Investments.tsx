import { useState } from "react";
import { Info } from "lucide-react";
import { useSelection, useWorkspace } from "../state/Workspace";
import { PageShell, PreviewNote } from "../components/Page";
import {
  Badge,
  Button,
  Drawer,
  FilterBar,
  FinancialDataTable,
  SearchInput,
  SectionHeader,
  Select,
  SurfacePanel,
  type Column,
} from "../components/ui";
import {
  ChangeIndicator,
  CurrencyDisplay,
  FinancialMetric,
  SourceEvidenceHint,
} from "../components/financial";
import { Chart } from "../components/charts";
import type { Holding, Money } from "../types/workspace";
import { formatDate, formatPercent } from "../lib/format";
import "./core-screens.css";

export default function Investments() {
  const {
    data,
    preferences: { locale },
  } = useWorkspace();
  const [group, setGroup] = useSelection("investment-group", "all");
  const [search, setSearch] = useState("");
  const [holding, setHolding] = useState<Holding | null>(null);
  const money = (n: bigint): Money => ({
    currency: "INR",
    minorUnits: n.toString(),
  });
  const gain = money(
    BigInt(data.summary.investments.minorUnits) -
      BigInt(data.summary.investmentCost.minorUnits),
  );
  const groups = [...new Set(data.holdings.map((h) => h.group))];
  const allocation = groups.map((label) => ({
    label,
    value: money(
      data.holdings
        .filter((h) => h.group === label)
        .reduce((n, h) => n + BigInt(h.value.minorUnits), 0n),
    ),
  }));
  const filtered = data.holdings.filter(
    (h) =>
      (group === "all" || h.group === group) &&
      h.name.toLowerCase().includes(search.toLowerCase()),
  );
  const gainPercent =
    Number(
      (BigInt(gain.minorUnits) * 1000000n) /
        BigInt(data.summary.investmentCost.minorUnits),
    ) / 10000;
  const largest = [...data.holdings].sort((a, b) =>
    BigInt(a.value.minorUnits) > BigInt(b.value.minorUnits) ? -1 : 1,
  )[0]!;
  const largestGroup = [...allocation].sort((a, b) =>
    BigInt(a.value.minorUnits) > BigInt(b.value.minorUnits) ? -1 : 1,
  )[0]!;
  const share = (value: Money) =>
    formatPercent(
      Number(
        (BigInt(value.minorUnits) * 1000000n) /
          BigInt(data.summary.investments.minorUnits),
      ) / 10000,
      { locale, digits: 2 },
    );
  const columns: readonly Column<Holding>[] = [
    {
      key: "name",
      label: "Instrument",
      render: (h) => (
        <span>
          <strong className="font-medium">{h.name}</strong>
          <small className="core-subvalue">
            Demo investment account · individual
          </small>
        </span>
      ),
      sortValue: (h) => h.name,
    },
    {
      key: "group",
      label: "Asset class",
      render: (h) => <Badge>{h.group}</Badge>,
      sortValue: (h) => h.group,
    },
    {
      key: "cost",
      label: "Historical cost",
      numeric: true,
      render: (h) => <CurrencyDisplay value={h.cost} locale={locale} />,
      sortValue: (h) => BigInt(h.cost.minorUnits),
    },
    {
      key: "value",
      label: "Snapshot value",
      numeric: true,
      render: (h) => <CurrencyDisplay value={h.value} locale={locale} />,
      sortValue: (h) => BigInt(h.value.minorUnits),
    },
    {
      key: "gain",
      label: "Gain / loss",
      numeric: true,
      render: (h) => (
        <span className="text-[var(--positive)]">
          <CurrencyDisplay
            value={money(
              BigInt(h.value.minorUnits) - BigInt(h.cost.minorUnits),
            )}
            locale={locale}
          />
        </span>
      ),
      sortValue: (h) => BigInt(h.value.minorUnits) - BigInt(h.cost.minorUnits),
    },
  ];
  return (
    <PageShell
      title="Investments"
      eyebrow="Portfolio perspective"
      description="A complete view of your holdings, their composition, and the capital behind them."
    >
      <div className="core-stack">
        <div className="metric-grid">
          <FinancialMetric
            label="Portfolio value"
            value={data.summary.investments}
            note="Synthetic valuation · 12 Nov 2026"
            locale={locale}
          />
          <FinancialMetric
            label="Historical cost"
            value={data.summary.investmentCost}
            note="Illustrative invested amount"
            locale={locale}
          />
          <FinancialMetric
            label="Historical gain"
            value={gain}
            note={`${formatPercent(gainPercent, { locale, digits: 2 })} gain / cost · not annualised or live`}
            locale={locale}
          />
          <SurfacePanel className="core-panel">
            <p className="core-kicker">Portfolio coverage</p>
            <h2>8 holdings</h2>
            <p className="core-note mt-3">
              5 asset classes · one fictional account
            </p>
            <Badge>Historical illustration</Badge>
          </SurfacePanel>
        </div>
        <div className="dashboard-grid">
          <Chart
            title="Portfolio history"
            description="Hypothetical historical snapshot values. No broker data, cash-flow adjusted return or forecast."
            kind="area"
            data={data.investmentHistory.map((p) => ({
              label: formatDate(p.date, locale),
              value: p.value,
            }))}
            locale={locale}
          />
          <div className="stack">
            <Chart
              title="Asset allocation"
              kind="donut"
              data={allocation}
              locale={locale}
            />
          </div>
        </div>
        <SurfacePanel className="core-panel">
          <SectionHeader
            title="Your holdings"
            description="Demo investment account · Maya Rao · INR"
            action={<Badge>Individual ownership</Badge>}
          />
          <FilterBar>
            <Select
              label="Asset class"
              value={group}
              onChange={setGroup}
              options={[
                { value: "all", label: "All asset classes" },
                ...groups.map((g) => ({ value: g, label: g })),
              ]}
            />
            <SearchInput
              label="Search holdings"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <span className="core-filter-count">
              {filtered.length} holdings in view
            </span>
          </FilterBar>
          <FinancialDataTable
            label="Investment holdings"
            rows={filtered}
            columns={columns}
            onRow={setHolding}
          />
        </SurfacePanel>
        <div className="dashboard-grid">
          <Chart
            title="Instrument concentration"
            description="Largest snapshot positions, sorted by value. Full portfolio; unaffected by table filters."
            kind="bar"
            data={[...data.holdings]
              .sort((a, b) =>
                BigInt(a.value.minorUnits) > BigInt(b.value.minorUnits)
                  ? -1
                  : 1,
              )
              .map((h) => ({
                label: h.name.replace("Demo ", ""),
                value: h.value,
              }))}
            locale={locale}
          />
          <SurfacePanel className="core-panel">
            <SectionHeader title="Allocation notes" />
            <div className="list-row">
              <span>
                Largest position<small>{largest.name}</small>
              </span>
              <strong>{share(largest.value)}</strong>
            </div>
            <div className="list-row">
              <span>
                Largest asset class
                <small>
                  {largestGroup.label} ·{" "}
                  {
                    data.holdings.filter((h) => h.group === largestGroup.label)
                      .length
                  }{" "}
                  holdings
                </small>
              </span>
              <strong>{share(largestGroup.value)}</strong>
            </div>
            <div className="core-banner mt-5">
              <Info size={17} />
              <p>
                Concentration describes this fictional snapshot. It does not
                assess suitability or recommend an allocation.
              </p>
            </div>
            <PreviewNote>
              Cost and snapshot values are illustrative historical amounts. No
              live prices, broker connection or actual investment return is
              supplied.
            </PreviewNote>
          </SurfacePanel>
        </div>
        <SourceEvidenceHint source={data.source} locale={locale} />
        <Drawer
          open={!!holding}
          onOpenChange={(open) => {
            if (!open) setHolding(null);
          }}
          title={holding?.name ?? "Instrument details"}
          description="Fictional instrument · historical illustration"
        >
          {holding && (
            <div className="stack">
              <Badge>{holding.group}</Badge>
              <CurrencyDisplay
                className="core-total"
                value={holding.value}
                locale={locale}
              />
              <dl className="core-definitions">
                <div>
                  <dt>Historical cost</dt>
                  <dd>
                    <CurrencyDisplay value={holding.cost} locale={locale} />
                  </dd>
                </div>
                <div>
                  <dt>Historical gain / loss</dt>
                  <dd>
                    <CurrencyDisplay
                      value={money(
                        BigInt(holding.value.minorUnits) -
                          BigInt(holding.cost.minorUnits),
                      )}
                      locale={locale}
                    />
                  </dd>
                </div>
                <div>
                  <dt>Account</dt>
                  <dd>Demo investment account</dd>
                </div>
                <div>
                  <dt>Owner</dt>
                  <dd>{data.person}</dd>
                </div>
              </dl>
              <ChangeIndicator
                value={holding.changePercent}
                label="illustrative gain / cost"
                locale={locale}
              />
              <PreviewNote>
                No ISIN, quantity, trade date, quote or underlying instrument is
                represented. There is no trading functionality.
              </PreviewNote>
              <Button disabled title="No broker is connected">
                Broker connection unavailable
              </Button>
            </div>
          )}
        </Drawer>
      </div>
    </PageShell>
  );
}
