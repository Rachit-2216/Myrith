import { Link } from "react-router-dom";
import { routePath } from "../routes";
import { ArrowUpRight, CalendarDays, Sparkles } from "lucide-react";
import { useWorkspace } from "../state/Workspace";
import { PageShell } from "../components/Page";
import { Badge, Button, SectionHeader, SurfacePanel } from "../components/ui";
import {
  BudgetProgress,
  CurrencyDisplay,
  FinancialMetric,
  PaymentStatusIndicator,
  SourceEvidenceHint,
} from "../components/financial";
import { Chart } from "../components/charts";
import { formatDate } from "../lib/format";
import "./core-screens.css";

export default function Home() {
  const {
    data,
    preferences: { locale },
    setOverlay,
  } = useWorkspace();
  const { summary } = data;
  const allocation = [
    { label: "Banking", value: summary.banking },
    { label: "Investments", value: summary.investments },
    { label: "Other assets", value: summary.otherAssets },
  ];
  const trip = data.trips[0];
  return (
    <PageShell
      title="Your financial perspective"
      eyebrow="Personal overview"
      description="A considered view of what you own, what you owe, and what comes next."
      action={
        <Button onClick={() => setOverlay("tywin")}>
          <Sparkles size={15} />
          Ask Tywin
        </Button>
      }
    >
      <div className="core-stack">
        <section
          className="core-summary core-ledger"
          aria-label="Net worth reconciliation"
        >
          <div>
            <div className="core-kicker">Net worth · 12 November 2026</div>
            <CurrencyDisplay
              className="core-total"
              value={summary.netWorth}
              locale={locale}
            />
            <p>Assets less liabilities, across this fictional workspace.</p>
            <Link className="core-inline-link mt-4" to={routePath("reports")}>
              View financial summaries <ArrowUpRight size={13} />
            </Link>
          </div>
          <div className="core-ledger-lines">
            <div>
              <span>Total assets</span>
              <CurrencyDisplay value={summary.assets} locale={locale} />
            </div>
            <div>
              <span>Total liabilities</span>
              <span>
                −{" "}
                <CurrencyDisplay value={summary.liabilities} locale={locale} />
              </span>
            </div>
            <div>
              <span>Your net position</span>
              <CurrencyDisplay value={summary.netWorth} locale={locale} />
            </div>
          </div>
        </section>
        <div className="metric-grid">
          <FinancialMetric
            label="Bank balances"
            value={summary.banking}
            note="3 illustrative accounts"
            locale={locale}
          />
          <FinancialMetric
            label="Investments"
            value={summary.investments}
            note="8 synthetic holdings · historical values"
            locale={locale}
          />
          <FinancialMetric
            label="October net spending"
            value={data.spending.net}
            note="Purchases less refunds"
            locale={locale}
          />
          <FinancialMetric
            label="Card dues"
            value={summary.cardDues}
            note="3 statements · unpaid in demo"
            locale={locale}
          />
        </div>
        <div className="dashboard-grid">
          <Chart
            title="Net worth, over time"
            description="Hypothetical historical snapshots · June–November 2026. No forecast."
            data={data.netWorthHistory.map((p) => ({
              label: formatDate(p.date, locale),
              value: p.value,
            }))}
            locale={locale}
          />
          <div className="stack">
            <Chart
              title="Where your assets sit"
              kind="donut"
              data={allocation}
              locale={locale}
            />
          </div>
        </div>
        <div className="dashboard-grid">
          <SurfacePanel className="core-panel">
            <SectionHeader
              title="Recent recorded activity"
              description="Latest entries in the October demonstration statement."
              action={
                <Link className="core-inline-link" to={routePath("spending")}>
                  All transactions <ArrowUpRight size={13} />
                </Link>
              }
            />
            {[...data.transactions]
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 5)
              .map((tx) => (
                <Link
                  to={routePath("spending")}
                  className="core-list-button"
                  key={tx.id}
                >
                  <span>
                    <strong>{tx.merchant}</strong>
                    <small>
                      {formatDate(tx.date, locale)} ·{" "}
                      {tx.kind === "card-repayment"
                        ? "Card repayment"
                        : tx.kind}
                    </small>
                  </span>
                  <span className="core-split-number">
                    <CurrencyDisplay value={tx.amount} locale={locale} />
                    <small>
                      {tx.kind === "purchase"
                        ? "Purchase"
                        : tx.kind === "refund"
                          ? "Refund · reduces spend"
                          : tx.kind === "income"
                            ? "Income · excluded from spend"
                            : "Excluded from spend"}
                    </small>
                  </span>
                </Link>
              ))}
          </SurfacePanel>
          <SurfacePanel className="core-panel">
            <SectionHeader
              title="October spending"
              description="A closed month, ready to review."
            />
            <BudgetProgress
              label="Net spending / monthly budget"
              spent={data.spending.net}
              budget={data.spending.budget}
              locale={locale}
            />
            <div
              className="core-ledger-lines"
              style={{ borderLeft: 0, paddingLeft: 0 }}
            >
              <div>
                <span>Purchases</span>
                <CurrencyDisplay
                  value={data.spending.purchases}
                  locale={locale}
                />
              </div>
              <div>
                <span>Refunds</span>
                <CurrencyDisplay
                  value={data.spending.refunds}
                  locale={locale}
                />
              </div>
            </div>
            <p className="core-note mt-4">
              Transfers, card repayments and income are excluded from spending.
            </p>
            <Link className="core-inline-link mt-4" to={routePath("spending")}>
              Review month <ArrowUpRight size={13} />
            </Link>
          </SurfacePanel>
        </div>
        <div className="grid-2">
          <SurfacePanel className="core-panel">
            <SectionHeader
              title="Upcoming card payments"
              action={
                <Link className="core-inline-link" to={routePath("cards")}>
                  Open wallet <ArrowUpRight size={13} />
                </Link>
              }
            />
            {data.cards.map((card) => (
              <div className="list-row" key={card.id}>
                <span>
                  <strong>{card.name}</strong>
                  <small>Due {formatDate(card.dueDate, locale)}</small>
                </span>
                <div className="core-split-number">
                  <CurrencyDisplay value={card.due} locale={locale} />
                  <div className="mt-2">
                    <PaymentStatusIndicator status="due" />
                  </div>
                </div>
              </div>
            ))}
            <p className="core-note mt-4">
              Other liabilities:{" "}
              <CurrencyDisplay
                value={summary.otherLiabilities}
                locale={locale}
              />
              . Together with card dues, these reconcile to total liabilities.
            </p>
          </SurfacePanel>
          <SurfacePanel className="core-panel">
            <SectionHeader
              title="On the horizon"
              action={<CalendarDays size={17} />}
            />
            {trip && (
              <>
                <div className="core-goal">
                  <div>
                    <p className="core-kicker">
                      Active trip · {formatDate(trip.date, locale)}
                    </p>
                    <h3>{trip.name}</h3>
                  </div>
                  <Badge>Planning</Badge>
                </div>
                <BudgetProgress
                  label="Paid bookings / trip budget"
                  spent={trip.paid}
                  budget={trip.budget}
                  locale={locale}
                />
                <p className="core-note mt-4">
                  <CurrencyDisplay value={trip.committed} locale={locale} /> in
                  unpaid commitments;{" "}
                  <CurrencyDisplay value={trip.unallocated} locale={locale} />{" "}
                  remains unallocated.
                </p>
                <Link className="core-inline-link mt-4" to={routePath("trips")}>
                  Open trip plan <ArrowUpRight size={13} />
                </Link>
              </>
            )}
          </SurfacePanel>
        </div>
        <SourceEvidenceHint source={data.source} locale={locale} />
      </div>
    </PageShell>
  );
}
