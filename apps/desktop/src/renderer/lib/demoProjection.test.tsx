import { describe, expect, it } from "vitest";
import { calculateDemoProjection, parseDemoAnnualRate } from "./demoProjection";
const initial = { currency: "INR" as const, minorUnits: "1000000" };
const monthlyContribution = { currency: "INR" as const, minorUnits: "100000" };

describe("isolated hypothetical Wealth Lab illustration", () => {
  it("parses decimal annual rates to exact integer basis points", () => {
    for (const [text, bps] of [
      ["0.07", 7],
      ["1.10", 110],
      ["8.03", 803],
      ["19.99", 1999],
      ["20.00", 2000],
      ["0", 0],
    ] as const)
      expect(parseDemoAnnualRate(text)).toBe(bps);
    for (const text of ["", "8.003", "20.01", "-1", "1e1", "100"])
      expect(parseDemoAnnualRate(text)).toBeNull();
  });
  it("matches a hand-calculated two-month reference with interest before contributions", () => {
    const result = calculateDemoProjection({
      initial,
      monthlyContribution,
      annualRateBps: 1200,
      months: 2,
    });
    // Month 1: 1,000,000 + 10,000 + 100,000; month 2 adds 11,100 + 100,000.
    expect(result.points.map((point) => point.balance.minorUnits)).toEqual([
      "1000000",
      "1110000",
      "1221100",
    ]);
    expect(result.totalContributed.minorUnits).toBe("1200000");
    expect(result.totalInterest.minorUnits).toBe("21100");
    expect(result.label).toContain("Hypothetical");
  });
  it("handles zero rates and rounds interest half-up to a minor unit", () => {
    expect(
      calculateDemoProjection({
        initial,
        monthlyContribution,
        annualRateBps: 0,
        months: 360,
      }).endingBalance.minorUnits,
    ).toBe("37000000");
    const result = calculateDemoProjection({
      initial: { ...initial, minorUnits: "50" },
      monthlyContribution: { ...initial, minorUnits: "0" },
      annualRateBps: 1200,
      months: 1,
    });
    expect(result.totalInterest.minorUnits).toBe("1");
  });
  it("handles large exact inputs and validates every bound", () => {
    const large = calculateDemoProjection({
      initial: { ...initial, minorUnits: "900719925474099312345" },
      monthlyContribution,
      annualRateBps: 0,
      months: 1,
    });
    expect(large.endingBalance.minorUnits).toBe("900719925474099412345");
    const valid = {
      initial,
      monthlyContribution,
      annualRateBps: 2000,
      months: 360,
    };
    expect(calculateDemoProjection(valid).points).toHaveLength(361);
    for (const rate of [-1, 2001, 0.5, NaN])
      expect(() =>
        calculateDemoProjection({ ...valid, annualRateBps: rate }),
      ).toThrow(RangeError);
    for (const months of [0, 361, 1.5, Infinity])
      expect(() => calculateDemoProjection({ ...valid, months })).toThrow(
        RangeError,
      );
    for (const minorUnits of ["-1", "1.2", "1000000000000000000000001"])
      expect(() =>
        calculateDemoProjection({
          ...valid,
          initial: { ...initial, minorUnits },
        }),
      ).toThrow(RangeError);
    expect(() =>
      calculateDemoProjection({
        ...valid,
        monthlyContribution: { currency: "USD", minorUnits: "100" },
      }),
    ).toThrow(RangeError);
  });
});
