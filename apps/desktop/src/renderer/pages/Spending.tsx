import { useState } from "react";
import { FileText, Info } from "lucide-react";
import { useSelection, useWorkspace } from "../state/Workspace";
import { PageShell, PreviewNote } from "../components/Page";
import {
  Badge,
  Button,
  Dialog,
  Drawer,
  EmptyState,
  FilterBar,
  FinancialDataTable,
  SearchInput,
  SectionHeader,
  Select,
  SurfacePanel,
  Tabs,
  type Column,
} from "../components/ui";
import {
  BudgetProgress,
  CurrencyDisplay,
  FinancialMetric,
} from "../components/financial";
import { Chart } from "../components/charts";
import { formatDate } from "../lib/format";
import type { Money, Transaction } from "../types/workspace";
import "./core-screens.css";

const kindName: Record<Transaction["kind"], string> = {
  purchase: "Purchase",
  refund: "Refund",
  transfer: "Transfer",
  "card-repayment": "Card repayment",
  income: "Income",
};
const money = (minorUnits: bigint): Money => ({
  currency: "INR",
  minorUnits: minorUnits.toString(),
});
export default function Spending() {
  const {
    data,
    preferences: { locale },
  } = useWorkspace();
  const [period, setPeriod] = useSelection("spending-period", "2026-10");
  const [category, setCategory] = useSelection("spending-category", "all");
  const [classification, setClassification] = useSelection(
    "spending-classification",
    "all",
  );
  const [search, setSearch] = useState("");
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [importPreview, setImportPreview] = useState(false);
  const [view, setView] = useSelection("spending-view", "transactions");
  const monthRows = data.transactions.filter((tx) =>
    tx.date.startsWith(period),
  );
  const filtered = monthRows.filter(
    (tx) =>
      (category === "all" || tx.category === category) &&
      (classification === "all" || tx.kind === classification) &&
      `${tx.merchant} ${tx.category}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const purchases = money(
    monthRows
      .filter((tx) => tx.kind === "purchase")
      .reduce((n, tx) => n + BigInt(tx.amount.minorUnits), 0n),
  );
  const refunds = money(
    monthRows
      .filter((tx) => tx.kind === "refund")
      .reduce((n, tx) => n + BigInt(tx.amount.minorUnits), 0n),
  );
  const net = money(BigInt(purchases.minorUnits) - BigInt(refunds.minorUnits));
  const remaining = money(
    BigInt(data.spending.budget.minorUnits) - BigInt(net.minorUnits),
  );
  const trend = [1, 2, 3, 4, 5].map((week) => ({
    label: `Week ${week}`,
    value: money(
      monthRows
        .filter((tx) => Math.ceil(Number(tx.date.slice(-2)) / 7) === week)
        .reduce(
          (n, tx) =>
            n +
            (tx.kind === "purchase"
              ? BigInt(tx.amount.minorUnits)
              : tx.kind === "refund"
                ? -BigInt(tx.amount.minorUnits)
                : 0n),
          0n,
        ),
    ),
  }));
  const merchants = [...new Set(filtered.map((tx) => tx.merchant))].map(
    (merchant) => ({
      id: merchant,
      merchant,
      rows: filtered.filter((tx) => tx.merchant === merchant),
    }),
  );
  const columns: readonly Column<Transaction>[] = [
    {
      key: "date",
      label: "Date",
      render: (tx) => (
        <span className="core-nowrap">{formatDate(tx.date, locale)}</span>
      ),
      sortValue: (tx) => tx.date,
    },
    {
      key: "merchant",
      label: "Merchant / description",
      render: (tx) => <strong className="font-medium">{tx.merchant}</strong>,
      sortValue: (tx) => tx.merchant,
    },
    {
      key: "category",
      label: "Category",
      render: (tx) => <Badge>{tx.category}</Badge>,
      sortValue: (tx) => tx.category,
    },
    {
      key: "kind",
      label: "Classification",
      render: (tx) => (
        <Badge tone={tx.kind === "refund" ? "positive" : "neutral"}>
          {kindName[tx.kind]}
        </Badge>
      ),
      sortValue: (tx) => tx.kind,
    },
    {
      key: "amount",
      label: "Amount",
      numeric: true,
      sortValue: (tx) => BigInt(tx.amount.minorUnits),
      render: (tx) => (
        <span className="core-transaction-amount" data-kind={tx.kind}>
          {(tx.kind === "refund" || tx.kind === "income") && "+"}
          <CurrencyDisplay value={tx.amount} locale={locale} />
        </span>
      ),
    },
  ];
  return (
    <PageShell
      title="Spending"
      eyebrow="Monthly clarity"
      description="A statement-led view of where money went. Every movement has a place."
      action={
        <div className="row wrap">
          <Select
            label="Statement period"
            value={period}
            onChange={setPeriod}
            options={[
              { value: "2026-10", label: "October 2026" },
              { value: "2026-11", label: "November 2026" },
            ]}
          />
          <Button variant="primary" onClick={() => setImportPreview(true)}>
            <FileText size={15} />
            Import Monthly Statements
          </Button>
        </div>
      }
    >
      <div className="core-stack">
        <div className="metric-grid">
          <FinancialMetric
            label="Net spending"
            value={net}
            note="Purchases minus refunds"
            locale={locale}
          />
          <FinancialMetric
            label="Purchases"
            value={purchases}
            note="Consumption recorded this month"
            locale={locale}
          />
          <FinancialMetric
            label="Refunds"
            value={refunds}
            note="Credited back · reduces net spending"
            locale={locale}
          />
          <FinancialMetric
            label="Budget remaining"
            value={remaining}
            note="Monthly budget less net spending"
            locale={locale}
          />
        </div>
        <SurfacePanel className="core-panel">
          <SectionHeader
            title="Statement ledger"
            description="Inspect classifications and open any record to see its treatment."
            action={
              <Tabs
                label="Ledger presentation"
                value={view}
                onChange={setView}
                options={[
                  { value: "transactions", label: "Transactions" },
                  { value: "merchants", label: "Merchants" },
                ]}
              />
            }
          />
          <FilterBar>
            <SearchInput
              label="Search transactions"
              placeholder="Search ledger"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Select
              label="Spending category"
              value={category}
              onChange={setCategory}
              options={[
                { value: "all", label: "All categories" },
                ...[...new Set(data.transactions.map((tx) => tx.category))].map(
                  (name) => ({ value: name, label: name }),
                ),
              ]}
            />
            <span className="core-filter-count">
              {filtered.length} matching records
            </span>
          </FilterBar>
          <Tabs
            label="Transaction classification"
            value={classification}
            onChange={setClassification}
            options={[
              { value: "all", label: "All movements" },
              { value: "purchase", label: "Purchases" },
              { value: "refund", label: "Refunds" },
              { value: "transfer", label: "Transfers" },
              { value: "card-repayment", label: "Card repayments" },
              { value: "income", label: "Income" },
            ]}
          />
          {view === "transactions" ? (
            <FinancialDataTable
              label="Transactions"
              rows={filtered}
              columns={columns}
              onRow={setTransaction}
              selectable
            />
          ) : merchants.length ? (
            <div>
              {merchants.map((m) => (
                <div className="list-row" key={m.id}>
                  <span>
                    <strong>{m.merchant}</strong>
                    <small>
                      {m.rows.length} recorded movement
                      {m.rows.length === 1 ? "" : "s"} ·{" "}
                      {m.rows.map((tx) => kindName[tx.kind]).join(", ")}
                    </small>
                  </span>
                  <div className="core-split-number">
                    <CurrencyDisplay
                      value={money(
                        m.rows.reduce(
                          (n, tx) =>
                            n +
                            (tx.kind === "refund"
                              ? -BigInt(tx.amount.minorUnits)
                              : BigInt(tx.amount.minorUnits)),
                          0n,
                        ),
                      )}
                      locale={locale}
                    />
                    <small>
                      {m.rows.every(
                        (tx) => tx.kind === "purchase" || tx.kind === "refund",
                      )
                        ? "Net spending"
                        : "Excluded from spending"}
                    </small>
                    <Button
                      className="mt-2"
                      onClick={() => setTransaction(m.rows[0]!)}
                    >
                      Inspect movement
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No matching merchants"
              description="Change the month, classification, category or search to review another view."
            />
          )}
          <p className="core-comparison-note">
            Amounts are absolute statement movements. Refund and income credits
            are marked +. Classification determines their accounting treatment.
          </p>
        </SurfacePanel>
        {!monthRows.length ? (
          <EmptyState
            title="No records for November"
            description="There are no November statement records in this demonstration. October remains available to explore."
            action={
              <Button onClick={() => setPeriod("2026-10")}>
                Review October
              </Button>
            }
          />
        ) : (
          <>
            <div className="dashboard-grid">
              <Chart
                title="The month in motion"
                description="Weekly net spending from recorded purchases and refunds. October 2026 only."
                kind="bar"
                data={trend}
                locale={locale}
              />
              <SurfacePanel className="core-panel">
                <SectionHeader
                  title="Category budgets"
                  description="Full-month net spending, after refunds."
                />
                <div className="core-category-list">
                  {data.spendingCategories.map((c) => (
                    <BudgetProgress
                      key={c.id}
                      label={c.name}
                      spent={c.net}
                      budget={c.budget}
                      locale={locale}
                    />
                  ))}
                </div>
              </SurfacePanel>
            </div>
            <div className="core-banner">
              <Info size={17} />
              <p>
                Transfers move existing money. Card repayments settle a
                liability. Income adds money. All remain visible in the ledger
                and are excluded from net spending to avoid double counting.
              </p>
            </div>
          </>
        )}
        <Drawer
          open={!!transaction}
          onOpenChange={(open) => {
            if (!open) setTransaction(null);
          }}
          title={transaction?.merchant ?? "Transaction detail"}
          description="Synthetic statement record · read-only"
        >
          {transaction && (
            <div className="stack">
              <CurrencyDisplay
                className="core-total"
                value={transaction.amount}
                locale={locale}
              />
              <dl className="core-definitions">
                <div>
                  <dt>Date</dt>
                  <dd>{formatDate(transaction.date, locale)}</dd>
                </div>
                <div>
                  <dt>Classification</dt>
                  <dd>{kindName[transaction.kind]}</dd>
                </div>
                <div>
                  <dt>Category</dt>
                  <dd>{transaction.category}</dd>
                </div>
                <div>
                  <dt>Account</dt>
                  <dd>
                    {data.accounts.find((a) => a.id === transaction.accountId)
                      ?.name ?? "Unavailable"}
                  </dd>
                </div>
              </dl>
              <div className="core-banner">
                <Info size={17} />
                <p>
                  {transaction.kind === "purchase"
                    ? "Included in purchase spending."
                    : transaction.kind === "refund"
                      ? "A refund reduces net spending for the recorded month. No original purchase link is inferred."
                      : "Excluded from spending. This movement does not represent a new purchase."}
                </p>
              </div>
              <p className="core-note">
                Evidence: demonstration fixture · {transaction.id}. No financial
                statement was imported.
              </p>
            </div>
          )}
        </Drawer>
        <Dialog
          open={importPreview}
          onOpenChange={setImportPreview}
          title="Monthly statement preview"
          description="Interface preview · statement importing is not available yet."
        >
          <div className="stack">
            <div className="core-banner">
              <FileText size={20} />
              <p>
                Review an entire month in one place. Supported bank and card
                statement importing will arrive in a later release.
              </p>
            </div>
            <ol className="core-rule-list">
              <li>Select statements for a month.</li>
              <li>Review detected accounts and date ranges.</li>
              <li>Check duplicate records and classifications.</li>
              <li>Approve the reviewed batch before saving.</li>
            </ol>
            <PreviewNote>
              This is a preview of the planned review flow. No file is selected,
              uploaded, parsed or saved. The records behind this screen are
              fictional fixtures.
            </PreviewNote>
            <Button onClick={() => setImportPreview(false)}>
              Return to spending
            </Button>
          </div>
        </Dialog>
      </div>
    </PageShell>
  );
}
