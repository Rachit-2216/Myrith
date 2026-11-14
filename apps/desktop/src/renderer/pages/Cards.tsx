import { useState } from "react";
import { ArrowRight, Info, ShieldCheck } from "lucide-react";
import { useSelection, useWorkspace } from "../state/Workspace";
import { PageShell, PreviewNote } from "../components/Page";
import {
  Badge,
  Button,
  Drawer,
  FinancialDataTable,
  NumberInput,
  SectionHeader,
  SurfacePanel,
  type Column,
} from "../components/ui";
import {
  CreditCardVisual,
  CurrencyDisplay,
  PaymentStatusIndicator,
  RewardWalletPreview,
} from "../components/financial";
import { formatDate } from "../lib/format";
import type { Card } from "../types/workspace";
import "./core-screens.css";

export default function Cards() {
  const {
    data,
    preferences: { locale },
  } = useWorkspace();
  const [selectedId, setSelectedId] = useSelection(
    "selected-card",
    data.cards[0]?.id ?? "",
  );
  const selected =
    data.cards.find((c) => c.id === selectedId) ?? data.cards[0]!;
  const [detail, setDetail] = useState(false);
  const [partnerId, setPartnerId] = useState<string | null>(null);
  const [input, setInput] = useState("3000");
  const partner = data.rewardPartners.find((p) => p.id === partnerId);
  const whole = /^\d+$/.test(input);
  const source = whole ? BigInt(input) : 0n;
  const balance = BigInt(selected.points);
  const error = !whole
    ? "Enter a whole number of points."
    : source < 1000n
      ? "Enter at least 1,000 source points."
      : source > balance
        ? "Enter no more than the selected wallet balance."
        : source % 1000n !== 0n
          ? "Use increments of 1,000 source points."
          : "";
  const receiving =
    partner && !error
      ? (source * BigInt(partner.numerator)) / BigInt(partner.denominator)
      : null;
  const points = (value: number | bigint) =>
    new Intl.NumberFormat(locale).format(value);
  const columns: readonly Column<Card>[] = [
    { key: "name", label: "Illustrative card", render: (c) => c.name },
    {
      key: "points",
      label: "Demo points",
      numeric: true,
      sortValue: (c) => c.points,
      render: (c) => points(c.points),
    },
    {
      key: "due",
      label: "Statement due",
      numeric: true,
      sortValue: (c) => BigInt(c.due.minorUnits),
      render: (c) => <CurrencyDisplay value={c.due} locale={locale} />,
    },
    {
      key: "date",
      label: "Due date",
      sortValue: (c) => c.dueDate,
      render: (c) => formatDate(c.dueDate, locale),
    },
  ];
  return (
    <PageShell
      title="Cards & Rewards"
      eyebrow="Your wallet, considered"
      description="Keep statement dues clear. Explore points without confusing them with money."
    >
      <div className="core-stack">
        <div className="core-gallery">
          {data.cards.map((card, i) => (
            <div className="stack" key={card.id}>
              <CreditCardVisual
                card={card}
                issuer={(["hdfc", "axis", "amex"] as const)[i]!}
                locale={locale}
                selected={selected.id === card.id}
                onSelect={() => setSelectedId(card.id)}
                onOpen={() => {
                  setSelectedId(card.id);
                  setDetail(true);
                }}
              />
            </div>
          ))}
        </div>
        <div className="dashboard-grid card-statement-grid">
          <SurfacePanel className="core-panel">
            <SectionHeader
              title={selected.name}
              description="Selected card · fictional statement"
              action={<Badge>Illustrative card art</Badge>}
            />
            <div className="core-ledger">
              <div>
                <p className="core-kicker">Statement due</p>
                <CurrencyDisplay
                  className="core-total"
                  value={selected.due}
                  locale={locale}
                />
                <p className="core-note mt-2">
                  Due {formatDate(selected.dueDate, locale)}
                </p>
              </div>
              <div>
                <PaymentStatusIndicator status="due" />
                <p className="core-note mt-3">
                  No payment has been initiated or verified in this interface.
                </p>
                <Button className="mt-4" onClick={() => setDetail(true)}>
                  Statement details <ArrowRight size={14} />
                </Button>
              </div>
            </div>
            <div
              className="core-ledger-lines mt-5"
              style={{ paddingLeft: 0, borderLeft: 0 }}
            >
              <div>
                <span>Total dues across cards</span>
                <CurrencyDisplay
                  value={data.summary.cardDues}
                  locale={locale}
                />
              </div>
              <div>
                <span>Billing source</span>
                <span>Synthetic snapshot</span>
              </div>
            </div>
          </SurfacePanel>
          <div className="stack">
            <RewardWalletPreview
              points={selected.points}
              partners={data.rewardPartners.map((p) => p.name)}
              locale={locale}
              onOpen={() => setPartnerId(data.rewardPartners[0]?.id ?? null)}
            />
            <SurfacePanel className="core-panel">
              <SectionHeader
                title="Separate programmes, distinct points"
                description="Fictional wallet balances. Points are not combined or valued as cash."
              />
              {data.cards.map((card) => (
                <Button
                  key={card.id}
                  variant="ghost"
                  className="wallet-programme"
                  onClick={() => setSelectedId(card.id)}
                  aria-pressed={selected.id === card.id}
                >
                  <span>{card.name}</span>
                  <strong>
                    {points(card.points)} <small>points</small>
                  </strong>
                </Button>
              ))}
            </SurfacePanel>
          </div>
        </div>
        <div className="grid-2">
          <SurfacePanel className="core-panel">
            <SectionHeader
              title="Transfer partner explorer"
              description="Fictional partners · mathematical illustrations only."
            />
            {data.rewardPartners.map((p) => (
              <div className="core-partner" key={p.id}>
                <Button
                  variant="ghost"
                  aria-label={`Explore ${p.name}`}
                  aria-expanded={partnerId === p.id}
                  onClick={() => setPartnerId(partnerId === p.id ? null : p.id)}
                >
                  <span>{p.name}</span>
                  <span>
                    Illustration · 1:{p.numerator / p.denominator}{" "}
                    {partnerId === p.id ? "−" : "+"}
                  </span>
                </Button>
                {partnerId === p.id && (
                  <div className="core-partner-detail">
                    <p className="core-note">{p.note}</p>
                    <NumberInput
                      aria-label="Source points"
                      label="Source points"
                      error={error}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      min="1000"
                      max={selected.points}
                      step="1000"
                      description={`Selected wallet: ${points(selected.points)} demo points. Increments of 1,000.`}
                    />
                    {!error && (
                      <div aria-live="polite">
                        <p className="core-kicker">
                          Under the fictional 1:2 rule
                        </p>
                        <strong className="core-conversion">
                          {points(receiving ?? 0n)} receiving points
                        </strong>
                      </div>
                    )}
                    <PreviewNote>
                      No points move. There is no cash valuation, availability
                      check or real issuer transfer offer.
                    </PreviewNote>
                  </div>
                )}
              </div>
            ))}
          </SurfacePanel>
          <SurfacePanel className="core-panel">
            <SectionHeader
              title="Benefits & milestones"
              description="Product names identify the examples; current issuer terms are not represented."
            />
            <div className="list-row">
              <span>
                Travel & lounge benefits
                <small>
                  Eligibility and current terms have not been verified
                </small>
              </span>
              <Badge>Unverified</Badge>
            </div>
            <div className="list-row">
              <span>
                Annual fees & waivers
                <small>No fee or waiver threshold was supplied</small>
              </span>
              <Badge>Not supplied</Badge>
            </div>
            <div className="list-row">
              <span>
                Spend milestones
                <small>No qualifying-spend ledger or milestone rule</small>
              </span>
              <Badge>Not configured</Badge>
            </div>
            <div className="core-banner mt-5">
              <ShieldCheck size={17} />
              <p>
                Fictional balances and points do not establish any issuer
                benefit. Verified terms would need an official source and a
                checked date.
              </p>
            </div>
          </SurfacePanel>
        </div>
        <SurfacePanel className="core-panel">
          <SectionHeader
            title="Wallet comparison"
            description="Balances and point counts are synthetic. Points across programmes are not economically equivalent."
          />
          <FinancialDataTable
            label="Card wallet comparison"
            rows={data.cards}
            columns={columns}
            onRow={(card) => {
              setSelectedId(card.id);
              setDetail(true);
            }}
          />
          <p className="core-comparison-note">
            No reward-rate ranking or points-to-cash comparison is inferred from
            these balances.
          </p>
        </SurfacePanel>
        <Drawer
          open={detail}
          onOpenChange={setDetail}
          title={selected.name}
          description="Illustrative card details · no issuer connection"
        >
          <div className="stack">
            <CreditCardVisual card={selected} locale={locale} />
            <dl className="core-definitions">
              <div>
                <dt>Statement due</dt>
                <dd>
                  <CurrencyDisplay value={selected.due} locale={locale} />
                </dd>
              </div>
              <div>
                <dt>Payment due date</dt>
                <dd>{formatDate(selected.dueDate, locale)}</dd>
              </div>
              <div>
                <dt>Reward wallet</dt>
                <dd>{points(selected.points)} demo points</dd>
              </div>
              <div>
                <dt>Payment status</dt>
                <dd>
                  <PaymentStatusIndicator status="due" />
                </dd>
              </div>
            </dl>
            <div className="core-banner">
              <Info size={17} />
              <p>{selected.description}</p>
            </div>
            <Button disabled title="Payment initiation is not implemented">
              Payments unavailable
            </Button>
            <PreviewNote>
              No card number, network affiliation, credit limit or verified
              issuer benefit is represented.
            </PreviewNote>
          </div>
        </Drawer>
      </div>
    </PageShell>
  );
}
