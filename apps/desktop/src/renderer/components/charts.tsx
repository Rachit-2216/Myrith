import { useId, useRef, useState, type KeyboardEvent } from "react";
import { formatMoney, isMoney } from "../lib/format";
import type { Money } from "../types/workspace";
import {
  CurrencyDisplay,
  AllocationLegend,
  FinancialChartContainer,
} from "./financial";
import {
  EmptyState,
  FinancialDataTable,
  LoadingState,
  type Column,
} from "./ui";

export interface ChartDatum {
  readonly label: string;
  readonly value: Money;
}
export type ChartKind = "line" | "area" | "bar" | "donut";
export interface ChartProps {
  readonly title: string;
  readonly description?: string;
  readonly kind?: ChartKind;
  readonly data: readonly ChartDatum[];
  readonly locale?: string;
  readonly loading?: boolean;
  readonly summary?: string;
}
/** Convert an already scaled display ratio to a finite SVG coordinate. */
export function boundedNumber(
  value: bigint,
  minimum = 0,
  maximum = 10000,
): number {
  return Number(
    value < BigInt(minimum)
      ? BigInt(minimum)
      : value > BigInt(maximum)
        ? BigInt(maximum)
        : value,
  );
}
const colors = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

export function Chart({
  title,
  description,
  kind = "area",
  data,
  locale = "en-IN",
  loading = false,
  summary,
}: ChartProps) {
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const marks = useRef<(SVGElement | null)[]>([]);
  const currency = data[0]?.value.currency;
  const valid =
    data.length > 0 &&
    data.every(
      (point) => isMoney(point.value) && point.value.currency === currency,
    );
  const values = valid
    ? data.map((point) => BigInt(point.value.minorUnits))
    : [];
  const minimum = values.reduce((a, b) => (a < b ? a : b), 0n);
  const maximum = values.reduce((a, b) => (a > b ? a : b), 0n);
  const span = maximum - minimum || 1n;
  const positiveTotal = values.reduce((a, b) => a + (b > 0n ? b : 0n), 0n);
  const chartable =
    valid &&
    (kind !== "donut" ||
      (positiveTotal > 0n && values.every((value) => value >= 0n)));
  const x = (index: number) =>
    85 + (data.length === 1 ? 265 : (index / (data.length - 1)) * 530);
  const y = (value: bigint) =>
    216 - (boundedNumber(((value - minimum) * 10000n) / span) / 10000) * 178;
  const baseline = y(0n);
  const points = values
    .map((value, index) => `${x(index)},${y(value)}`)
    .join(" ");
  const activePoint = active === null ? undefined : data[active];
  const summaryText =
    summary ??
    (!valid
      ? "Values cannot be plotted together. Review the exact data table."
      : `${data.length} ${data.length === 1 ? "observation" : "observations"} in ${currency}. ${kind === "donut" ? "Each segment represents its share of the supplied values." : "The vertical scale includes zero. Exact amounts are available in the data table."}`);
  const columns: readonly Column<ChartDatum & { id: string }>[] = [
    { key: "label", label: "Period / category", render: (row) => row.label },
    {
      key: "value",
      label: `Amount${currency ? ` (${currency})` : ""}`,
      numeric: true,
      render: (row) => <CurrencyDisplay value={row.value} locale={locale} />,
    },
  ];
  function onKeyDown(event: KeyboardEvent<SVGElement>, index: number) {
    let next: number;
    if (event.key === "ArrowRight" || event.key === "ArrowDown")
      next = (index + 1) % data.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp")
      next = (index + data.length - 1) % data.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = data.length - 1;
    else if (event.key === "Escape") {
      setActive(null);
      return;
    } else return;
    event.preventDefault();
    marks.current[next]?.focus();
    setActive(next);
  }
  const interactions = (point: ChartDatum, index: number) => ({
    ref: (element: SVGElement | null) => {
      marks.current[index] = element;
    },
    tabIndex: 0,
    role: "img",
    "aria-label": `${point.label}: ${formatMoney(point.value, { locale })} ${point.value.currency}`,
    className: "chart-mark",
    onFocus: () => setActive(index),
    onPointerEnter: () => setActive(index),
    onPointerLeave: () =>
      setActive((previous) => (previous === index ? null : previous)),
    onKeyDown: (event: KeyboardEvent<SVGElement>) => onKeyDown(event, index),
  });
  let donutOffset = 0;
  return (
    <FinancialChartContainer
      title={title}
      {...(description ? { description } : {})}
    >
      {loading ? (
        <LoadingState label={`Loading ${title}`} />
      ) : data.length === 0 ? (
        <div className="chart-empty">
          <EmptyState
            title="No chart data yet"
            description="A chart will appear when this workspace has values to display."
          />
        </div>
      ) : (
        <>
          <p id={`${id}-summary`} className="chart-summary sr-only">
            {summaryText}
          </p>
          {chartable ? (
            <div className="chart-plot">
              <p className="chart-unit">
                {kind === "donut"
                  ? `Allocation · ${currency}`
                  : `Amount · ${currency} · major units`}
              </p>
              <div
                className={kind === "donut" ? "chart-donut-layout" : undefined}
              >
                <svg
                  className="financial-chart"
                  data-kind={kind}
                  viewBox={kind === "donut" ? "200 10 240 230" : "0 0 640 255"}
                  role="group"
                  aria-label={`${title}, ${kind} chart`}
                  aria-describedby={`${id}-summary ${id}-instructions`}
                >
                  {kind !== "donut" && (
                    <>
                      {[minimum, minimum + span / 2n, maximum].map(
                        (tick, index) => (
                          <g key={index}>
                            <line
                              className="chart-grid"
                              x1="85"
                              x2="615"
                              y1={y(tick)}
                              y2={y(tick)}
                            />
                            <text
                              className="chart-axis-label"
                              x="76"
                              y={y(tick) + 3}
                              textAnchor="end"
                            >
                              {formatMoney(
                                {
                                  currency: currency!,
                                  minorUnits: tick.toString(),
                                },
                                { locale, compact: true },
                              )}
                            </text>
                          </g>
                        ),
                      )}
                      {minimum < 0n && (
                        <line
                          className="chart-grid"
                          x1="85"
                          x2="615"
                          y1={baseline}
                          y2={baseline}
                        />
                      )}
                      {data.map(
                        (point, index) =>
                          (data.length <= 7 ||
                            index === 0 ||
                            index === data.length - 1) && (
                            <text
                              key={index}
                              className="chart-axis-label"
                              x={x(index)}
                              y="244"
                              textAnchor="middle"
                            >
                              {point.label.length > 15
                                ? `${point.label.slice(0, 13)}…`
                                : point.label}
                            </text>
                          ),
                      )}
                    </>
                  )}
                  {(kind === "line" || kind === "area") && (
                    <>
                      {kind === "area" && (
                        <polygon
                          points={`${x(0)},${baseline} ${points} ${x(data.length - 1)},${baseline}`}
                          fill="var(--chart-1)"
                          opacity=".12"
                        />
                      )}
                      <polyline
                        points={points}
                        fill="none"
                        stroke="var(--chart-1)"
                        strokeWidth="2.5"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                      {data.map((point, index) => (
                        <g key={index}>
                          <circle
                            cx={x(index)}
                            cy={y(values[index]!)}
                            r="12"
                            fill="transparent"
                            {...interactions(point, index)}
                          />
                          <circle
                            cx={x(index)}
                            cy={y(values[index]!)}
                            r={active === index ? 5 : 3}
                            fill="var(--chart-1)"
                            pointerEvents="none"
                          />
                        </g>
                      ))}
                    </>
                  )}
                  {kind === "bar" &&
                    data.map((point, index) => {
                      const barWidth = Math.min(40, 460 / data.length);
                      const position = values[index]!;
                      return (
                        <rect
                          key={index}
                          x={x(index) - barWidth / 2}
                          y={Math.min(y(position), baseline)}
                          width={barWidth}
                          height={Math.max(2, Math.abs(y(position) - baseline))}
                          rx="3"
                          fill={colors[index % colors.length]}
                          {...interactions(point, index)}
                        />
                      );
                    })}
                  {kind === "donut" && (
                    <>
                      <circle
                        cx="320"
                        cy="125"
                        r="78"
                        fill="none"
                        stroke="var(--line-soft)"
                        strokeWidth="29"
                      />
                      {data.map((point, index) => {
                        const length =
                          boundedNumber(
                            (values[index]! * 10000n) / positiveTotal,
                          ) / 100;
                        const offset = donutOffset;
                        donutOffset += length;
                        return (
                          <circle
                            key={index}
                            cx="320"
                            cy="125"
                            r="78"
                            pathLength="100"
                            fill="none"
                            stroke={colors[index % colors.length]}
                            strokeWidth={active === index ? 34 : 29}
                            strokeDasharray={`${length} ${100 - length}`}
                            strokeDashoffset={-offset}
                            transform="rotate(-90 320 125)"
                            {...interactions(point, index)}
                          />
                        );
                      })}
                      <text
                        className="chart-donut-count"
                        x="320"
                        y="124"
                        textAnchor="middle"
                      >
                        {data.length}
                      </text>
                      <text
                        className="chart-donut-label"
                        x="320"
                        y="144"
                        textAnchor="middle"
                      >
                        allocations
                      </text>
                    </>
                  )}
                </svg>
                {kind === "donut" && (
                  <AllocationLegend
                    locale={locale}
                    items={data.map((point, index) => ({
                      label: point.label,
                      value: point.value,
                      color: colors[index % colors.length]!,
                      percent:
                        Number((values[index]! * 1000n) / positiveTotal) / 10,
                    }))}
                  />
                )}
              </div>
              <div className="chart-tooltip" role="status" aria-live="polite">
                {activePoint ? (
                  <>
                    <strong>{activePoint.label}</strong>
                    <CurrencyDisplay
                      value={activePoint.value}
                      locale={locale}
                    />
                  </>
                ) : (
                  <span className="chart-inspect-hint">
                    Focus or point to a {kind === "donut" ? "segment" : "value"}{" "}
                    to inspect it.
                  </span>
                )}
              </div>
              <p
                id={`${id}-instructions`}
                className="chart-instruction sr-only"
              >
                Use Tab to focus values, arrow keys to move, and Escape to
                dismiss details.
              </p>
            </div>
          ) : (
            <EmptyState
              title="These values need a table"
              description={
                kind === "donut" && valid
                  ? "An allocation chart requires non-negative values and a positive total."
                  : "Values must be valid amounts in one currency to share a chart."
              }
            />
          )}
          <details className="chart-table" open={!chartable}>
            <summary>View exact chart data</summary>
            <FinancialDataTable
              label={`${title} data`}
              rows={data.map((point, index) => ({
                ...point,
                id: String(index),
              }))}
              columns={columns}
            />
          </details>
        </>
      )}
    </FinancialChartContainer>
  );
}

export const FinancialChart = Chart;
