import { describe, expect, it } from "vitest";
import type { Money } from "../types/workspace";
import {
  formatDate,
  formatMoney,
  formatPercent,
  formatSourceTimestamp,
  isMoney,
  moneyPresentation,
  parseCurrencyInput,
} from "./format";

describe("exact financial presentation", () => {
  it("uses Indian grouping without losing large integer or minor-unit precision", () => {
    expect(formatMoney({ currency: "INR", minorUnits: "248000000" })).toBe(
      "₹24,80,000.00",
    );
    expect(
      formatMoney({ currency: "INR", minorUnits: "900719925474099312345" }),
    ).toBe("₹90,07,19,92,54,74,09,93,123.45");
  });
  it("supports explicit currencies, locales, negative fractions and JPY exponent zero", () => {
    expect(
      formatMoney(
        { currency: "USD", minorUnits: "123456789" },
        { locale: "en-US" },
      ),
    ).toBe("$1,234,567.89");
    expect(
      formatMoney(
        { currency: "EUR", minorUnits: "123456" },
        { locale: "de-DE" },
      ),
    ).toBe("1.234,56 €");
    expect(
      formatMoney({ currency: "GBP", minorUnits: "-1" }, { locale: "en-GB" }),
    ).toBe("-£0.01");
    expect(
      formatMoney(
        { currency: "JPY", minorUnits: "12345" },
        { locale: "ja-JP" },
      ),
    ).toBe("￥12,345");
  });
  it("pairs compact display with a full exact accessible amount and freshness", () => {
    const result = moneyPresentation(
      { currency: "INR", minorUnits: "248000012" },
      { compact: true, status: "stale" },
    );
    expect(result.display).toBe("₹24.8L");
    expect(result.accessible).toBe("₹24,80,000.12 INR, stale value");
    expect(result.status).toBe("stale");
    expect(
      moneyPresentation(
        { currency: "USD", minorUnits: "100" },
        { status: "unknown" },
      ).accessible,
    ).toContain("freshness unknown");
  });
  it("distinguishes missing and invalid values from financial zero", () => {
    expect(formatMoney(null)).toBe("—");
    expect(formatMoney({ currency: "INR", minorUnits: "0" })).toBe("₹0.00");
    expect(moneyPresentation(undefined).status).toBe("missing");
    expect(
      moneyPresentation({ currency: "INR", minorUnits: "1.2" }).status,
    ).toBe("invalid");
    expect(
      formatMoney({ currency: "XYZ", minorUnits: "10" } as unknown as Money),
    ).toBe("Unavailable");
    expect(isMoney({ currency: "USD", minorUnits: "1e3" })).toBe(false);
  });
  it("parses decimal entry exactly and rejects fractional overflow or ambiguous syntax", () => {
    expect(parseCurrencyInput("9007199254740993123.45", "INR")).toEqual({
      currency: "INR",
      minorUnits: "900719925474099312345",
    });
    expect(parseCurrencyInput("24,80,000.12", "INR")?.minorUnits).toBe(
      "248000012",
    );
    expect(parseCurrencyInput("1,234,567.89", "USD")?.minorUnits).toBe(
      "123456789",
    );
    expect(parseCurrencyInput("-0.01", "GBP")?.minorUnits).toBe("-1");
    expect(parseCurrencyInput("100", "JPY")?.minorUnits).toBe("100");
    for (const input of ["1.234", "1e3", "1,2,3", "₹100", "", "--1", "NaN"])
      expect(parseCurrencyInput(input, "INR")).toBeNull();
    expect(parseCurrencyInput("100.1", "JPY")).toBeNull();
  });
  it("formats percentages with signs and rejects missing or nonfinite data", () => {
    expect(formatPercent(-2.5, { signed: true })).toBe("-2.5%");
    expect(formatPercent(2.5, { signed: true })).toBe("+2.5%");
    expect(formatPercent(null)).toBe("—");
    expect(formatPercent(Infinity)).toBe("Unavailable");
  });
  it("validates calendar dates and gives stable UTC source timestamps", () => {
    expect(formatDate("2026-11-12")).toBe("12 Nov 2026");
    for (const value of ["2026-02-30", "2026-13-01", "bad", "12/11/2026"])
      expect(formatDate(value)).toBe("Unavailable");
    expect(formatDate(new Date("invalid"))).toBe("Unavailable");
    expect(formatDate(null)).toBe("—");
    expect(
      formatSourceTimestamp({
        label: "Demo snapshot",
        asOf: "2026-11-12T12:00:00Z",
        status: "stale",
      }),
    ).toMatch(/Demo snapshot.*12 Nov 2026.*UTC.*Stale/);
    expect(
      formatSourceTimestamp({
        label: "Demo snapshot",
        asOf: "2026-02-30",
        status: "unknown",
      }),
    ).toBe("Demo snapshot · timestamp unavailable");
    expect(formatSourceTimestamp(null)).toBe("Source unavailable");
  });
});

it("keeps minor units before compact rounding in locales with unscaled thousands", () => {
  expect(
    formatMoney(
      { currency: "EUR", minorUnits: "123499" },
      { locale: "de-DE", compact: true },
    ),
  ).toBe("1235,0\u00a0\u20ac");
  expect(
    formatMoney(
      { currency: "EUR", minorUnits: "-123499" },
      { locale: "de-DE", compact: true },
    ),
  ).toBe("-1235,0\u00a0\u20ac");
});

it("can omit an all-zero visual fraction while keeping every non-zero minor unit", () => {
  expect(
    formatMoney(
      { currency: "INR", minorUnits: "10000" },
      { trimWholeFraction: true },
    ),
  ).toBe("₹100");
  expect(
    formatMoney(
      { currency: "INR", minorUnits: "10001" },
      { trimWholeFraction: true },
    ),
  ).toBe("₹100.01");
  expect(
    moneyPresentation(
      { currency: "INR", minorUnits: "10000" },
      { trimWholeFraction: true },
    ).accessible,
  ).toBe("₹100.00 INR");
});
