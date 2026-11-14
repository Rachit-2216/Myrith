import { isMoney } from "./format";
import type { Money } from "../types/workspace";

/** Exact decimal percentage entry for this bounded illustration, in 0.01% units. */
export function parseDemoAnnualRate(input: string): number | null {
  if (!/^\d{1,2}(?:\.\d{1,2})?$/.test(input)) return null;
  const [whole = "0", fraction = ""] = input.split(".");
  const bps = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  return bps <= 2000n ? Number(bps) : null;
}

export interface DemoProjectionInput {
  initial: Money;
  monthlyContribution: Money;
  annualRateBps: number;
  months: number;
}
export interface DemoProjectionPoint {
  month: number;
  balance: Money;
  contributed: Money;
  interest: Money;
}
export interface DemoProjection {
  label: string;
  points: readonly DemoProjectionPoint[];
  endingBalance: Money;
  totalContributed: Money;
  totalInterest: Money;
}
/** Wealth Lab illustration only. Fixed nominal APR, monthly interest rounded half-up to minor units, then end-month contribution. */
export function calculateDemoProjection(
  input: DemoProjectionInput,
): DemoProjection {
  if (
    !isMoney(input.initial) ||
    !isMoney(input.monthlyContribution) ||
    input.initial.currency !== input.monthlyContribution.currency
  )
    throw new RangeError("Use valid amounts in the same currency.");
  if (
    !Number.isInteger(input.annualRateBps) ||
    input.annualRateBps < 0 ||
    input.annualRateBps > 2000
  )
    throw new RangeError(
      "Annual illustration rate must be 0–2000 basis points.",
    );
  if (!Number.isInteger(input.months) || input.months < 1 || input.months > 360)
    throw new RangeError("Illustration duration must be 1–360 months.");
  const initial = BigInt(input.initial.minorUnits);
  const contribution = BigInt(input.monthlyContribution.minorUnits);
  const limit = 10n ** 24n;
  if (
    initial < 0n ||
    contribution < 0n ||
    initial > limit ||
    contribution > limit
  )
    throw new RangeError(
      "Amounts must be non-negative and at most 10^24 minor units.",
    );
  const money = (units: bigint): Money => ({
    currency: input.initial.currency,
    minorUnits: units.toString(),
  });
  let balance = initial;
  let contributed = initial;
  let interest = 0n;
  const points: DemoProjectionPoint[] = [
    {
      month: 0,
      balance: money(balance),
      contributed: money(contributed),
      interest: money(interest),
    },
  ];
  for (let month = 1; month <= input.months; month += 1) {
    const monthlyInterest =
      (balance * BigInt(input.annualRateBps) + 60000n) / 120000n;
    interest += monthlyInterest;
    contributed += contribution;
    balance += monthlyInterest + contribution;
    points.push({
      month,
      balance: money(balance),
      contributed: money(contributed),
      interest: money(interest),
    });
  }
  return {
    label:
      "Hypothetical demo illustration. Fixed rate; excludes tax, fees and market variability. Not a forecast or advice.",
    points,
    endingBalance: money(balance),
    totalContributed: money(contributed),
    totalInterest: money(interest),
  };
}
