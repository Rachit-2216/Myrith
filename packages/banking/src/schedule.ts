import { financialDate, Money, type MoneyDTO } from "@myrith/finance-core";
import { BankingError } from "./errors";
import type { Contribution, RdTerms } from "./models";
import { integer } from "./validation";
function anchoredDate(
  start: string,
  index: number,
  frequency: RdTerms["frequency"],
): string {
  const [year, month, day] = start.split("-").map(Number);
  const date = new Date(`${start}T00:00:00.000Z`);
  if (frequency === "WEEKLY") date.setUTCDate(day! + index * 7);
  else {
    const absolute =
        year! * 12 + month! - 1 + index * (frequency === "MONTHLY" ? 1 : 3),
      y = Math.floor(absolute / 12),
      m = absolute % 12;
    const last = new Date(0);
    last.setUTCFullYear(y, m + 1, 0);
    date.setUTCFullYear(y, m, Math.min(day!, last.getUTCDate()));
  }
  return financialDate(date.toISOString().slice(0, 10));
}
export type ScheduledInstallment = Readonly<{
  index: number;
  dueDate: string;
  contractualAmount: MoneyDTO;
  observedAmount: MoneyDTO | null;
  state:
    | "SCHEDULED"
    | "DUE"
    | "OVERDUE"
    | "PAID"
    | "PARTIAL"
    | "SKIPPED"
    | "REVERSED"
    | "UNKNOWN";
  contributionIds: readonly string[];
}>;
/** Pass selected (not superseded) contribution observations. Schedule alone is never payment evidence. */
export function rdSchedule(
  terms: RdTerms,
  asOf: string,
  selected: readonly Contribution[] = [],
): readonly ScheduledInstallment[] {
  financialDate(terms.startDate);
  financialDate(asOf);
  integer(terms.installmentCount, 1, 1200);
  if (!["MONTHLY", "QUARTERLY", "WEEKLY"].includes(terms.frequency))
    throw new BankingError("INVALID_TERMS");
  const expected = Money.fromDTO(terms.installment);
  if (expected.minor <= 0n) throw new BankingError("INVALID_TERMS");
  return Object.freeze(
    Array.from({ length: terms.installmentCount }, (_, index) => {
      const dueDate = anchoredDate(terms.startDate, index, terms.frequency);
      if (terms.maturityDate !== null && dueDate > terms.maturityDate)
        throw new BankingError("INVALID_TERMS");
      const rows = selected.filter(
        (r) =>
          r.accountId === terms.accountId &&
          r.profileId === terms.profileId &&
          r.dueDate === dueDate &&
          (r.paidDate ?? r.dueDate) <= asOf,
      );
      let actual = Money.fromMinor(expected.currency, 0n);
      for (const row of rows)
        if (row.status === "PAID" || row.status === "PARTIAL")
          actual = actual.add(Money.fromDTO(row.amount));
      const state: ScheduledInstallment["state"] = rows.some(
        (r) => r.status === "UNKNOWN",
      )
        ? "UNKNOWN"
        : actual.minor > 0n
          ? actual.compare(expected) >= 0
            ? "PAID"
            : "PARTIAL"
          : rows.some((r) => r.status === "SKIPPED")
            ? "SKIPPED"
            : rows.some((r) => r.status === "REVERSED")
              ? "REVERSED"
              : dueDate < asOf
                ? "OVERDUE"
                : dueDate === asOf
                  ? "DUE"
                  : "SCHEDULED";
      return Object.freeze({
        index,
        dueDate,
        contractualAmount: expected.toDTO(),
        observedAmount: rows.length === 0 ? null : actual.toDTO(),
        state,
        contributionIds: Object.freeze(rows.map((r) => r.id)),
      });
    }),
  );
}
