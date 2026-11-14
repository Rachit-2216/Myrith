import {
  currencies,
  type Currency,
  type Money,
  type SourceStamp,
  type ValueStatus,
} from "../types/workspace";

export const currencyExponents: Readonly<Record<Currency, number>> = {
  INR: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
  JPY: 0,
};
export interface MoneyFormatOptions {
  locale?: string;
  compact?: boolean;
  status?: ValueStatus;
  trimWholeFraction?: boolean;
}
const missing = "—";
const unavailable = "Unavailable";
// Cache formatting rules only, never financial amounts. Bound the locale/config cache.
const formatters = new Map<string, Intl.NumberFormat>();
function numberFormatter(locale: string, options: Intl.NumberFormatOptions) {
  const key = `${locale}:${JSON.stringify(options)}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, options);
    if (formatters.size >= 32)
      formatters.delete(formatters.keys().next().value!);
    formatters.set(key, formatter);
  }
  return formatter;
}
export function isMoney(value: unknown): value is Money {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<Money>;
  return (
    currencies.includes(candidate.currency as Currency) &&
    typeof candidate.minorUnits === "string" &&
    /^-?\d+$/.test(candidate.minorUnits)
  );
}
function localizedDigits(value: string, locale: string): string {
  const digits = numberFormatter(locale, { useGrouping: false });
  return value.replace(/\d/g, (digit) => digits.format(BigInt(digit)));
}
/** Exact integer/decimal display: money is never converted to a JS Number. */
export function formatMoney(
  value: Money | null | undefined,
  options: MoneyFormatOptions = {},
): string {
  if (value == null) return missing;
  if (!isMoney(value)) return unavailable;
  const locale = options.locale ?? "en-IN";
  const exponent = currencyExponents[value.currency];
  const units = BigInt(value.minorUnits);
  const absolute = units < 0n ? -units : units;
  const scale = 10n ** BigInt(exponent);
  const whole = absolute / scale;
  // Compact is a rounded visual abbreviation; the companion accessible value is always exact.
  if (options.compact && whole >= 1000n) {
    const decimal = `${units < 0n ? "-" : ""}${whole}${exponent ? `.${(absolute % scale).toString().padStart(exponent, "0")}` : ""}`;
    // ECMA-402 ToIntlMathematicalValue accepts decimal strings exactly in supported engines.
    // Reflect avoids TypeScript's older number|bigint overload without a Number conversion.
    const formatter = numberFormatter(locale, {
      style: "currency",
      currency: value.currency,
      notation: "compact",
      maximumFractionDigits: 1,
    });
    return Reflect.apply(formatter.format, formatter, [decimal]) as string;
  }
  const signedWhole = units < 0n ? (whole === 0n ? -0 : -whole) : whole;
  const digits =
    options.trimWholeFraction && absolute % scale === 0n ? 0 : exponent;
  const fraction = localizedDigits(
    (absolute % scale).toString().padStart(exponent, "0"),
    locale,
  );
  return numberFormatter(locale, {
    style: "currency",
    currency: value.currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
    .formatToParts(signedWhole)
    .map((part) => (part.type === "fraction" ? fraction : part.value))
    .join("");
}
export function moneyPresentation(
  value: Money | null | undefined,
  options: MoneyFormatOptions = {},
): {
  display: string;
  accessible: string;
  status: ValueStatus | "missing" | "invalid";
} {
  const status =
    value == null
      ? "missing"
      : !isMoney(value)
        ? "invalid"
        : (options.status ?? "current");
  const display = formatMoney(value, options);
  const full = formatMoney(value, { locale: options.locale ?? "en-IN" });
  const description =
    status === "missing"
      ? "Value not provided"
      : status === "invalid"
        ? "Invalid financial value"
        : `${full} ${value?.currency}${status === "stale" ? ", stale value" : status === "unknown" ? ", freshness unknown" : ""}`;
  return { display, accessible: description, status };
}
/** Decimal entry only, with optional valid Indian or international comma grouping. No exponent notation or implicit rounding. */
export function parseCurrencyInput(
  input: string,
  currency: Currency,
): Money | null {
  if (!currencies.includes(currency)) return null;
  const text = input.trim();
  if (
    !/^-?(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d+)?$/.test(
      text,
    )
  )
    return null;
  const [major = "", fraction = ""] = text
    .replaceAll(",", "")
    .replace(/^-/, "")
    .split(".");
  const exponent = currencyExponents[currency];
  if (fraction.length > exponent) return null;
  const absolute =
    BigInt(major) * 10n ** BigInt(exponent) +
    BigInt(fraction.padEnd(exponent, "0") || "0");
  return {
    currency,
    minorUnits: (text.startsWith("-") ? -absolute : absolute).toString(),
  };
}
export function formatPercent(
  value: number | null | undefined,
  options: { locale?: string; signed?: boolean; digits?: number } = {},
): string {
  if (value == null) return missing;
  if (!Number.isFinite(value)) return unavailable;
  return new Intl.NumberFormat(options.locale ?? "en-IN", {
    style: "percent",
    minimumFractionDigits: options.digits ?? 1,
    maximumFractionDigits: options.digits ?? 1,
    signDisplay: options.signed ? "exceptZero" : "auto",
  }).format(value / 100);
}
function validDate(value: string | Date): Date | null {
  if (value instanceof Date)
    return Number.isFinite(value.getTime()) ? value : null;
  // Reject rollover dates such as 2026-02-30 rather than silently showing March.
  if (
    !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2}))?$/.test(
      value,
    )
  )
    return null;
  const date = new Date(value);
  const day = value.slice(0, 10);
  const calendar = new Date(`${day}T00:00:00Z`);
  return Number.isFinite(date.getTime()) &&
    calendar.toISOString().slice(0, 10) === day
    ? date
    : null;
}
export function formatDate(
  value: string | Date | null | undefined,
  locale = "en-IN",
): string {
  if (value == null) return missing;
  const date = validDate(value);
  return date
    ? new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(date)
    : unavailable;
}
export function formatSourceTimestamp(
  source: SourceStamp | null | undefined,
  locale = "en-IN",
): string {
  if (!source) return "Source unavailable";
  const date = validDate(source.asOf);
  if (!date) return `${source.label} · timestamp unavailable`;
  const timestamp = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(date);
  return `${source.label} · ${timestamp}${source.status === "stale" ? " · Stale" : source.status === "unknown" ? " · Freshness unknown" : ""}`;
}
