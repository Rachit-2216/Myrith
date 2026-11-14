import { useState } from "react";
import { useWorkspace, useSelection } from "../state/Workspace";
import { PageShell, PreviewNote } from "../components/Page";
import {
  Badge,
  Button,
  DateInput,
  FilterBar,
  FinancialDataTable,
  SectionHeader,
  Select,
  SurfacePanel,
} from "../components/ui";
import {
  CurrencyDisplay,
  DataFreshnessIndicator,
} from "../components/financial";
import { Chart } from "../components/charts";
export default function Reports() {
  const {
    data,
    preferences,
    notify,
    savedReports: saved,
    setSavedReports: setSaved,
  } = useWorkspace();
  const [category, setCategory] = useSelection("report-category", "networth");
  const [from, setFrom] = useState("2026-06-01");
  const [to, setTo] = useState("2026-11-12");
  const invalid = from > to;
  const history = (
    category === "portfolio" ? data.investmentHistory : data.netWorthHistory
  ).filter((p) => p.date >= from && p.date <= to);
  const expenses = data.transactions.filter(
    (t) =>
      t.date >= from &&
      t.date <= to &&
      (t.kind === "purchase" || t.kind === "refund"),
  );
  const inr = (minor: bigint) => ({
    currency: "INR" as const,
    minorUnits: minor.toString(),
  });
  const spendTotal = inr(
    expenses.reduce(
      (total, t) =>
        total + (t.kind === "refund" ? -1n : 1n) * BigInt(t.amount.minorUnits),
      0n,
    ),
  );
  const title =
    category === "portfolio"
      ? "Historical portfolio values"
      : category === "spending"
        ? "Recorded spending summary"
        : "Historical net worth";
  return (
    <PageShell
      title="Reports"
      eyebrow="A record, in perspective"
      description="Historical summaries with their dates, sources and assumptions visible."
      action={
        <div>
          <Button disabled>Export · unavailable</Button>
          <p className="muted text-[10px] mt-2">
            Verified exports need the future vault.
          </p>
        </div>
      }
    >
      <FilterBar>
        <Select
          label="Report category"
          value={category}
          onChange={setCategory}
          options={[
            { value: "networth", label: "Net worth history" },
            { value: "spending", label: "Spending summary" },
            { value: "portfolio", label: "Portfolio history" },
          ]}
        />
        <DateInput
          label="From date"
          value={from}
          max={to}
          onChange={(e) => setFrom(e.target.value)}
        />
        <DateInput
          label="Through date"
          value={to}
          min={from}
          max="2026-11-12"
          onChange={(e) => setTo(e.target.value)}
        />
        <Button
          onClick={() => {
            const reference = `${title} · ${from} – ${to}`;
            setSaved((s) => (s.includes(reference) ? s : [...s, reference]));
            notify("Demo report reference saved for this session.");
          }}
          disabled={invalid || !from || !to}
        >
          Save preview reference
        </Button>
      </FilterBar>
      {invalid ? (
        <PreviewNote>The start date must come before the end date.</PreviewNote>
      ) : (
        <div className="dashboard-grid">
          <div className="stack">
            {category === "spending" ? (
              <SurfacePanel>
                <SectionHeader
                  title={title}
                  description="Purchases less refunds. Transfers, income and card repayments excluded."
                />
                <p className="eyebrow">Net spending in selected period</p>
                <strong className="text-3xl">
                  <CurrencyDisplay
                    value={spendTotal}
                    locale={preferences.locale}
                  />
                </strong>
                <div className="mt-6">
                  <FinancialDataTable
                    label="Report spending records"
                    rows={expenses}
                    columns={[
                      {
                        key: "merchant",
                        label: "Record",
                        render: (t) => t.merchant,
                      },
                      {
                        key: "kind",
                        label: "Classification",
                        render: (t) => <Badge>{t.kind}</Badge>,
                      },
                      {
                        key: "date",
                        label: "Date",
                        render: (t) => t.date,
                        sortValue: (t) => t.date,
                      },
                      {
                        key: "amount",
                        label: "Amount",
                        numeric: true,
                        render: (t) => (
                          <CurrencyDisplay
                            value={t.amount}
                            locale={preferences.locale}
                          />
                        ),
                        sortValue: (t) => BigInt(t.amount.minorUnits),
                      },
                    ]}
                  />
                </div>
              </SurfacePanel>
            ) : (
              <Chart
                title={title}
                description="Synthetic recorded values in the selected period. No forecast."
                data={history.map((p) => ({ label: p.date, value: p.value }))}
                kind="line"
                locale={preferences.locale}
              />
            )}
            <PreviewNote>
              These are interface previews from synthetic records. Exporting
              account documents, statements or authoritative reports is not
              available.
            </PreviewNote>
          </div>
          <div className="stack">
            <SurfacePanel>
              <SectionHeader
                title="Saved references"
                description="Temporary interface state; no files are created."
              />
              {saved.length ? (
                saved.map((item) => (
                  <div className="list-row" key={item}>
                    <span className="small-copy">{item}</span>
                    <Button
                      aria-label={`Remove ${item}`}
                      onClick={() =>
                        setSaved((s) => s.filter((i) => i !== item))
                      }
                    >
                      Remove
                    </Button>
                  </div>
                ))
              ) : (
                <p className="small-copy muted">
                  Save a report reference to inspect this list.
                </p>
              )}
            </SurfacePanel>
            <SurfacePanel>
              <SectionHeader title="Source context" />
              <DataFreshnessIndicator source={data.source} />
              <div className="mt-4">
                <Badge>Demo records only</Badge>
              </div>
            </SurfacePanel>
          </div>
        </div>
      )}
    </PageShell>
  );
}
