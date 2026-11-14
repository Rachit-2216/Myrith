import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Link2, MapPin } from "lucide-react";
import { useSelection, useWorkspace } from "../state/Workspace";
import { PageShell, PreviewNote } from "../components/Page";
import {
  Badge,
  Button,
  Drawer,
  FilterBar,
  FinancialDataTable,
  SectionHeader,
  Select,
  SurfacePanel,
  type Column,
} from "../components/ui";
import {
  BudgetProgress,
  CurrencyDisplay,
  FinancialMetric,
  PaymentStatusIndicator,
} from "../components/financial";
import type { Booking, Goal } from "../types/workspace";
import { formatDate } from "../lib/format";
import { routePath } from "../routes";
import "./core-screens.css";

const categoryFor = (booking: Booking) =>
  /flight|rail|transport|transfer/.test(booking.label.toLowerCase())
    ? "Transport"
    : "Stay";
export default function Trips() {
  const {
    data,
    preferences: { locale },
  } = useWorkspace();
  const [tripId, setTripId] = useSelection(
    "selected-trip",
    data.trips[0]?.id ?? "",
  );
  const trip = data.trips.find((t) => t.id === tripId) ?? data.trips[0]!;
  const [status, setStatus] = useSelection("trip-status", "all");
  const [category, setCategory] = useSelection("trip-category", "all");
  const [booking, setBooking] = useState<Booking | null>(null);
  const [goal, setGoal] = useState<Goal | null>(null);
  const allocated = {
    currency: trip.budget.currency,
    minorUnits: (
      BigInt(trip.paid.minorUnits) + BigInt(trip.committed.minorUnits)
    ).toString(),
  };
  const ratio = (value: string) =>
    `${Number((BigInt(value) * 10000n) / BigInt(trip.budget.minorUnits)) / 100}%`;
  const filtered = trip.bookings.filter(
    (b) =>
      (status === "all" || b.status === status) &&
      (category === "all" || categoryFor(b) === category),
  );
  const columns: readonly Column<Booking>[] = [
    {
      key: "label",
      label: "Booking",
      render: (b) => <strong className="font-medium">{b.label}</strong>,
      sortValue: (b) => b.label,
    },
    {
      key: "category",
      label: "Category",
      render: (b) => <Badge>{categoryFor(b)}</Badge>,
      sortValue: categoryFor,
    },
    {
      key: "date",
      label: "Planned date",
      render: (b) => formatDate(b.date, locale),
      sortValue: (b) => b.date,
    },
    {
      key: "status",
      label: "Status",
      render: (b) => <PaymentStatusIndicator status={b.status} />,
      sortValue: (b) => b.status,
    },
    {
      key: "amount",
      label: "Amount",
      numeric: true,
      render: (b) => <CurrencyDisplay value={b.amount} locale={locale} />,
      sortValue: (b) => BigInt(b.amount.minorUnits),
    },
  ];
  return (
    <PageShell
      title="Trips & Goals"
      eyebrow="Make room for what matters"
      description="Plans with clear boundaries between money paid, promises made, and room to move."
    >
      <div className="core-stack">
        <div className="grid-2">
          {data.trips.map((t) => (
            <button
              className="core-selection"
              key={t.id}
              aria-label={`Select ${t.name}`}
              aria-pressed={trip.id === t.id}
              onClick={() => {
                setTripId(t.id);
                setBooking(null);
              }}
            >
              <div className="row between">
                <MapPin size={19} />
                <Badge>
                  {trip.id === t.id ? "Selected trip" : "Demo plan"}
                </Badge>
              </div>
              <h3>{t.name}</h3>
              <div className="row between">
                <small>{formatDate(t.date, locale)}</small>
                <CurrencyDisplay value={t.budget} locale={locale} />
              </div>
            </button>
          ))}
        </div>
        <div className="metric-grid">
          <FinancialMetric
            label={`${trip.name} budget`}
            value={trip.budget}
            note="A planning limit · not a financial asset"
            locale={locale}
          />
          <FinancialMetric
            label="Paid bookings"
            value={trip.paid}
            note="Cash already paid in the demo plan"
            locale={locale}
          />
          <FinancialMetric
            label="Unpaid commitments"
            value={trip.committed}
            note="Reserved, but still to be paid"
            locale={locale}
          />
          <FinancialMetric
            label="Unallocated budget"
            value={trip.unallocated}
            note="Budget − paid − unpaid commitments"
            locale={locale}
          />
        </div>
        <SurfacePanel className="core-panel">
          <SectionHeader
            title={`${trip.name} · the budget picture`}
            description="Paid bookings + unpaid commitments + unallocated budget = the complete plan."
          />
          <BudgetProgress
            label="Paid + unpaid commitments / budget"
            spent={allocated}
            budget={trip.budget}
            locale={locale}
          />
          <div
            className="core-stacked-bar"
            role="img"
            aria-label="Trip budget allocation, exact amounts shown above"
          >
            <span
              style={{
                width: ratio(trip.paid.minorUnits),
                background: "var(--jade)",
              }}
            />
            <span
              style={{
                width: ratio(trip.committed.minorUnits),
                background: "var(--accent)",
              }}
            />
            <span
              style={{
                width: ratio(trip.unallocated.minorUnits),
                background: "var(--line)",
              }}
            />
          </div>
          <div className="core-bar-legend">
            <span>
              <i style={{ background: "var(--jade)" }} />
              Paid
            </span>
            <span>
              <i style={{ background: "var(--accent)" }} />
              Unpaid commitments
            </span>
            <span>
              <i style={{ background: "var(--line)" }} />
              Unallocated
            </span>
          </div>
        </SurfacePanel>
        <SurfacePanel className="core-panel">
          <SectionHeader
            title="Bookings & commitments"
            description="Every booking amount reconciles with the selected trip totals."
          />
          <FilterBar>
            <Select
              label="Booking status"
              value={status}
              onChange={setStatus}
              options={[
                { value: "all", label: "All statuses" },
                { value: "paid", label: "Paid" },
                { value: "committed", label: "Unpaid commitments" },
              ]}
            />
            <Select
              label="Booking category"
              value={category}
              onChange={setCategory}
              options={[
                { value: "all", label: "All categories" },
                { value: "Transport", label: "Transport" },
                { value: "Stay", label: "Stay" },
              ]}
            />
            <span className="core-filter-count">
              {filtered.length} of {trip.bookings.length} bookings
            </span>
          </FilterBar>
          <FinancialDataTable
            label="Trip bookings"
            rows={filtered}
            columns={columns}
            onRow={setBooking}
          />
        </SurfacePanel>
        <div className="grid-2">
          <SurfacePanel className="core-panel">
            <SectionHeader
              title="Goals, with intention"
              description="Separate savings targets from travel commitments."
            />
            {data.goals.map((g) => (
              <div key={g.id}>
                <div className="core-goal">
                  <div>
                    <h3>{g.name}</h3>
                    <small className="core-subvalue">
                      Target date · {formatDate(g.targetDate, locale)}
                    </small>
                  </div>
                  <Button onClick={() => setGoal(g)}>Goal details</Button>
                </div>
                <BudgetProgress
                  label="Saved / goal target"
                  spent={g.saved}
                  budget={g.target}
                  locale={locale}
                />
                <p className="core-note mt-4">
                  Savings are an earmark in this demonstration, not an
                  additional asset added to net worth.
                </p>
              </div>
            ))}
          </SurfacePanel>
          <SurfacePanel className="core-panel">
            <SectionHeader
              title="A bridge to spending"
              action={<Link2 size={17} />}
            />
            <div className="core-banner">
              <Link2 size={17} />
              <p>
                In a future review flow, a paid booking could be linked to its
                statement movement, keeping trip planning and recorded spending
                connected.
              </p>
            </div>
            <PreviewNote>
              No booking is currently matched to a transaction. Booking status
              is supplied by the fictional plan; opening Spending does not
              reconcile or record a payment.
            </PreviewNote>
            <Link className="core-inline-link" to={routePath("spending")}>
              Explore recorded spending <ArrowUpRight size={13} />
            </Link>
          </SurfacePanel>
        </div>
        <Drawer
          open={!!booking}
          onOpenChange={(open) => {
            if (!open) setBooking(null);
          }}
          title={booking?.label ?? "Booking detail"}
          description={`${trip.name} · synthetic plan`}
        >
          {booking && (
            <div className="stack">
              <CurrencyDisplay
                className="core-total"
                value={booking.amount}
                locale={locale}
              />
              <PaymentStatusIndicator status={booking.status} />
              <dl className="core-definitions">
                <div>
                  <dt>Trip</dt>
                  <dd>{trip.name}</dd>
                </div>
                <div>
                  <dt>Category</dt>
                  <dd>{categoryFor(booking)}</dd>
                </div>
                <div>
                  <dt>Planned date</dt>
                  <dd>{formatDate(booking.date, locale)}</dd>
                </div>
                <div>
                  <dt>Budget treatment</dt>
                  <dd>
                    {booking.status === "paid"
                      ? "Included in paid amount"
                      : "Included in unpaid commitments"}
                  </dd>
                </div>
              </dl>
              <PreviewNote>
                {booking.status === "paid"
                  ? "Marked paid in the fictional trip plan. No statement match or payment evidence is implied."
                  : "This is an unpaid planned commitment. It has not been treated as money already paid."}
              </PreviewNote>
              <Button
                disabled
                title="Booking management and reconciliation are not implemented"
              >
                Booking updates unavailable
              </Button>
            </div>
          )}
        </Drawer>
        <Drawer
          open={!!goal}
          onOpenChange={(open) => {
            if (!open) setGoal(null);
          }}
          title={goal?.name ?? "Goal details"}
          description="Synthetic savings goal · no persistence"
        >
          {goal && (
            <div className="stack">
              <BudgetProgress
                label="Progress toward target"
                spent={goal.saved}
                budget={goal.target}
                locale={locale}
              />
              <dl className="core-definitions">
                <div>
                  <dt>Target date</dt>
                  <dd>{formatDate(goal.targetDate, locale)}</dd>
                </div>
                <div>
                  <dt>Still to earmark</dt>
                  <dd>
                    <CurrencyDisplay
                      value={{
                        currency: goal.target.currency,
                        minorUnits: (
                          BigInt(goal.target.minorUnits) -
                          BigInt(goal.saved.minorUnits)
                        ).toString(),
                      }}
                      locale={locale}
                    />
                  </dd>
                </div>
              </dl>
              <PreviewNote>
                This goal does not move money or create a separate asset. It
                illustrates how a local planning view could track an earmark.
              </PreviewNote>
            </div>
          )}
        </Drawer>
      </div>
    </PageShell>
  );
}
