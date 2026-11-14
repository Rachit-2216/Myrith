import { memo, useId, type CSSProperties, type ReactNode } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  CreditCard,
  ExternalLink,
  Landmark,
  ShieldCheck,
} from "lucide-react";
import {
  formatDate,
  formatPercent,
  formatSourceTimestamp,
  isMoney,
  moneyPresentation,
  type MoneyFormatOptions,
} from "../lib/format";
import type { Account, Card, Money, SourceStamp } from "../types/workspace";
import { Badge, Button, cx, SectionHeader, SurfacePanel } from "./ui";
import "./financial.css";

export { FinancialDataTable } from "./ui";

export const CurrencyDisplay = memo(function CurrencyDisplay({
  value,
  className,
  ...options
}: MoneyFormatOptions & {
  value: Money | null | undefined;
  className?: string;
}) {
  const presentation = moneyPresentation(value, {
    trimWholeFraction: true,
    ...options,
  });
  return (
    <span
      className={cx("currency-display", className)}
      data-value-status={presentation.status}
      title={presentation.accessible}
    >
      <span aria-hidden="true">{presentation.display}</span>
      <span className="sr-only">{presentation.accessible}</span>
    </span>
  );
});
export function PercentageDisplay({
  value,
  signed = false,
  locale = "en-IN",
  digits = 1,
}: {
  value: number | null | undefined;
  signed?: boolean;
  locale?: string;
  digits?: number;
}) {
  return (
    <span className="percentage-display">
      {formatPercent(value, { signed, locale, digits })}
    </span>
  );
}
export function ChangeIndicator({
  value,
  label,
  invert = false,
  locale = "en-IN",
}: {
  value: number;
  label?: string;
  invert?: boolean;
  locale?: string;
}) {
  const valid = Number.isFinite(value);
  const direction = !valid
    ? "Unavailable"
    : value > 0
      ? "Increase"
      : value < 0
        ? "Decrease"
        : "No change";
  const tone =
    !valid || value === 0
      ? "neutral"
      : value > 0 !== invert
        ? "positive"
        : "negative";
  const Icon = value < 0 ? ArrowDownRight : ArrowUpRight;
  return (
    <span className={`change-indicator change-${tone}`}>
      {valid && value !== 0 && <Icon size={14} aria-hidden="true" />}
      <span>
        {direction}
        {valid && (
          <>
            {" "}
            <PercentageDisplay value={value} signed locale={locale} />
          </>
        )}
        {label && <span className="change-context"> {label}</span>}
      </span>
    </span>
  );
}
export function FinancialMetric({
  label,
  value,
  change,
  note,
  compact = false,
  locale = "en-IN",
  className,
}: {
  label: string;
  value: Money | null;
  change?: number;
  note?: string;
  compact?: boolean;
  locale?: string;
  className?: string;
}) {
  return (
    <SurfacePanel className={cx("financial-metric", className)}>
      <p className="metric-label">{label}</p>
      <strong className="metric-value">
        <CurrencyDisplay value={value} compact={compact} locale={locale} />
      </strong>
      {change !== undefined && (
        <ChangeIndicator value={change} locale={locale} />
      )}
      {note && <p className="metric-note">{note}</p>}
    </SurfacePanel>
  );
}
export interface AllocationItem {
  label: string;
  value?: Money;
  percent?: number;
  color?: string;
}
export function AllocationLegend({
  items,
  locale = "en-IN",
}: {
  items: readonly AllocationItem[];
  locale?: string;
}) {
  return (
    <ul className="allocation-legend">
      {items.map((item, index) => (
        <li key={`${item.label}-${index}`}>
          <span
            className="allocation-swatch"
            style={{
              background: item.color ?? `var(--chart-${(index % 5) + 1})`,
            }}
            aria-hidden="true"
          />
          <span>{item.label}</span>
          {item.value && <CurrencyDisplay value={item.value} locale={locale} />}
          {item.percent !== undefined && (
            <PercentageDisplay value={item.percent} locale={locale} />
          )}
        </li>
      ))}
    </ul>
  );
}
export function SourceStatus({
  source,
}: {
  source: SourceStamp | null | undefined;
}) {
  return (
    <Badge
      tone={
        !source || source.status === "unknown"
          ? "neutral"
          : source.status === "stale"
            ? "warning"
            : "positive"
      }
    >
      {!source
        ? "Source unavailable"
        : source.status === "current"
          ? "Current snapshot"
          : source.status === "stale"
            ? "Stale snapshot"
            : "Freshness unknown"}
    </Badge>
  );
}
export function DataFreshnessIndicator({
  source,
  locale = "en-IN",
}: {
  source: SourceStamp | null | undefined;
  locale?: string;
}) {
  return (
    <span className="data-freshness">
      <Clock3 size={13} aria-hidden="true" />
      {formatSourceTimestamp(source, locale)}
    </span>
  );
}
export function SourceEvidenceHint({
  source,
  locale = "en-IN",
}: {
  source: SourceStamp | null | undefined;
  locale?: string;
}) {
  return (
    <div className="source-evidence">
      <ShieldCheck size={15} aria-hidden="true" />
      <div>
        <strong>{source?.label ?? "Source unavailable"}</strong>
        <DataFreshnessIndicator source={source} locale={locale} />
      </div>
      <SourceStatus source={source} />
    </div>
  );
}
export function AccountSummaryCard({
  account,
  locale = "en-IN",
  onOpen,
}: {
  account: Account;
  locale?: string;
  onOpen?: () => void;
}) {
  return (
    <SurfacePanel className="account-summary">
      <div className="account-heading">
        <span className="account-symbol" aria-hidden="true">
          <Landmark size={19} />
        </span>
        <div>
          <h3>{account.name}</h3>
          <span className="account-kind">{account.kind} account</span>
        </div>
        {onOpen && (
          <Button
            variant="ghost"
            aria-label={`View ${account.name}`}
            onClick={onOpen}
          >
            <ExternalLink size={16} aria-hidden="true" />
          </Button>
        )}
      </div>
      <strong className="account-balance">
        <CurrencyDisplay value={account.balance} locale={locale} />
      </strong>
      <p>{account.description}</p>
    </SurfacePanel>
  );
}
export type CardIssuer = "hdfc" | "amex" | "axis";
const issuerNames: Record<CardIssuer, string> = {
  hdfc: "HDFC BANK",
  amex: "AMERICAN EXPRESS",
  axis: "AXIS BANK",
};
export function CreditCardVisual({
  card,
  issuer,
  locale = "en-IN",
  onOpen,
  onSelect,
  selected = false,
}: {
  card: Card;
  issuer?: CardIssuer;
  locale?: string;
  onOpen?: () => void;
  onSelect?: () => void;
  selected?: boolean;
}) {
  const variant =
    issuer ??
    (/american|amex|platinum/i.test(card.name)
      ? "amex"
      : /axis|atlas/i.test(card.name)
        ? "axis"
        : "hdfc");
  return (
    <article
      className={`credit-card-visual credit-card-${variant}`}
      data-selected={selected || undefined}
      aria-label={`${card.name}, illustrative card art`}
    >
      <div className="card-art-lines" aria-hidden="true" />
      <div className="card-art-top">
        <span className="card-issuer">{issuerNames[variant]}</span>
        <span className="card-art-label">ILLUSTRATION</span>
      </div>
      <div className="card-chip-row" aria-hidden="true">
        <span className="card-chip" />
        <CreditCard size={24} />
      </div>
      <div className="card-art-body">
        <p>MYRITH COLLECTION</p>
        <h3>{card.name}</h3>
        <span className="card-art-description sr-only">{card.description}</span>
      </div>
      <div className="card-art-bottom">
        <div>
          <span>Statement due · {formatDate(card.dueDate, locale)}</span>
          <strong>
            <CurrencyDisplay value={card.due} locale={locale} />
          </strong>
        </div>
        <div className="card-face-actions">
          {onSelect && (
            <Button
              aria-label={`Select ${card.name}`}
              aria-pressed={selected}
              onClick={onSelect}
            >
              {selected ? "Selected" : "Select"}
            </Button>
          )}
          {onOpen && (
            <Button
              variant="ghost"
              onClick={onOpen}
              aria-label={`View ${card.name}`}
            >
              View <ExternalLink size={14} aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
export function RewardWalletPreview({
  points,
  partners = [],
  onOpen,
  locale = "en-IN",
}: {
  points: number;
  partners?: readonly string[];
  onOpen?: () => void;
  locale?: string;
}) {
  const display =
    Number.isSafeInteger(points) && points >= 0
      ? new Intl.NumberFormat(locale).format(points)
      : "Unavailable";
  return (
    <SurfacePanel className="reward-wallet">
      <div>
        <p className="eyebrow">Reward wallet</p>
        <h3>
          {display} <span>points</span>
        </h3>
        <p>
          {partners.length
            ? `Illustrative partners: ${partners.join(", ")}`
            : "Points are not a cash balance. Transfer rules vary by programme."}
        </p>
      </div>
      {onOpen && (
        <Button onClick={onOpen}>
          Explore rewards <ExternalLink size={14} aria-hidden="true" />
        </Button>
      )}
    </SurfacePanel>
  );
}
/** A bounded display ratio, never an accounting total or financial engine. */
function budgetRatio(spent: Money, budget: Money): number | null {
  if (
    !isMoney(spent) ||
    !isMoney(budget) ||
    spent.currency !== budget.currency ||
    BigInt(budget.minorUnits) <= 0n
  )
    return null;
  const ratio = (BigInt(spent.minorUnits) * 1000n) / BigInt(budget.minorUnits);
  return (
    Number(
      ratio < -1000000n ? -1000000n : ratio > 1000000n ? 1000000n : ratio,
    ) / 10
  );
}
export function BudgetProgress({
  label,
  spent,
  budget,
  locale = "en-IN",
}: {
  label: string;
  spent: Money;
  budget: Money;
  locale?: string;
}) {
  const id = useId();
  const ratio = budgetRatio(spent, budget);
  // Status follows exact minor units; a rounded display ratio can hide a one-paise boundary.
  const over =
    ratio !== null && BigInt(spent.minorUnits) > BigInt(budget.minorUnits);
  const negative = ratio !== null && BigInt(spent.minorUnits) < 0n;
  const status =
    ratio === null
      ? "Budget unavailable"
      : negative
        ? "Net credit · no budget used"
        : over
          ? "Over budget"
          : "Budget used";
  const valueText = `${moneyPresentation(spent, { locale }).accessible} of ${moneyPresentation(budget, { locale }).accessible}. ${status}${ratio !== null ? `, ${formatPercent(ratio, { locale })}` : ""}`;
  return (
    <div className={cx("budget-progress", over && "budget-over")}>
      <div className="budget-heading">
        <span id={id}>{label}</span>
        <span>
          {status}
          {ratio !== null && !negative && (
            <>
              {" "}
              · <PercentageDisplay value={ratio} locale={locale} />
            </>
          )}
        </span>
      </div>
      <div
        className="budget-track"
        role="progressbar"
        aria-labelledby={id}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={
          ratio === null ? undefined : Math.max(0, Math.min(100, ratio))
        }
        aria-valuetext={valueText}
      >
        <span
          style={
            {
              "--progress": `${ratio === null ? 0 : Math.max(0, Math.min(100, ratio))}%`,
            } as CSSProperties
          }
        />
      </div>
      <div className="budget-amounts">
        <CurrencyDisplay value={spent} locale={locale} />
        <span>
          of <CurrencyDisplay value={budget} locale={locale} />
        </span>
      </div>
    </div>
  );
}
export function FinancialChartContainer({
  title,
  description,
  children,
  action,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <SurfacePanel className="financial-chart-panel">
      <SectionHeader
        title={title}
        {...(description ? { description } : {})}
        {...(action ? { action } : {})}
      />
      {children}
    </SurfacePanel>
  );
}
export function TransactionCategoryBadge({ category }: { category: string }) {
  return <Badge>{category}</Badge>;
}
export function PaymentStatusIndicator({
  status,
}: {
  status: "paid" | "committed" | "due" | "overdue" | "pending";
}) {
  return (
    <Badge
      tone={
        status === "paid"
          ? "positive"
          : status === "overdue"
            ? "negative"
            : status === "due"
              ? "warning"
              : "neutral"
      }
    >
      {status === "paid" ? (
        <CheckCircle2 size={12} aria-hidden="true" />
      ) : (
        <Clock3 size={12} aria-hidden="true" />
      )}
      <span>{status.charAt(0).toUpperCase() + status.slice(1)}</span>
    </Badge>
  );
}
