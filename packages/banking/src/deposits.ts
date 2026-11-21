import {
  assertFields,
  assertId,
  createFinancialAccount,
  enumValue,
  financialDate,
  Money,
  nullableId,
  nullableText,
  scoped,
  uniqueIds,
  utcInstant,
  validateSourceEvidence,
  sourceEligible,
  validateSourceSupersession,
  type FinancialAccount,
  type SourceEvidence,
  type MoneyDTO,
  type Coverage,
} from "@myrith/finance-core";
import { BankingError } from "./errors";
import {
  DEPOSIT_STATUSES,
  type FdTerms,
  type RdTerms,
  type Contribution,
} from "./models";
import {
  annualRate,
  businessDateEnd,
  dateOrNull,
  integer,
  money,
  moneyOrNull,
  sameId,
} from "./validation";
const COMMON = [
  "profileId",
  "accountId",
  "maturityDate",
  "annualRate",
  "maturityAmount",
  "accruedInterest",
  "fundingAccountId",
  "fundingRelationship",
  "withdrawalNotes",
  "status",
  "sourceId",
  "revision",
];
function base(
  value: Record<string, unknown>,
  account: FinancialAccount,
  startDate: string,
) {
  assertId(value.profileId);
  scoped(account.profileId, value.profileId);
  sameId(value.accountId, account.id);
  assertId(value.sourceId);
  const maturityDate = dateOrNull(value.maturityDate);
  if (maturityDate !== null && maturityDate < startDate)
    throw new BankingError("INVALID_TERMS");
  const fundingAccountId = nullableId(value.fundingAccountId),
    fundingRelationship = enumValue(value.fundingRelationship, [
      "SEPARATE",
      "INCLUDED_IN_FUNDING",
      "UNKNOWN",
    ]);
  if (
    fundingAccountId === account.id ||
    (fundingRelationship === "INCLUDED_IN_FUNDING" && fundingAccountId === null)
  )
    throw new BankingError("INVALID_REFERENCE");
  return {
    profileId: value.profileId,
    accountId: account.id,
    maturityDate,
    annualRate: annualRate(value.annualRate),
    maturityAmount: moneyOrNull(value.maturityAmount, account.currency),
    accruedInterest: moneyOrNull(value.accruedInterest, account.currency),
    fundingAccountId,
    fundingRelationship,
    withdrawalNotes: nullableText(value.withdrawalNotes, 500),
    status: enumValue(value.status, DEPOSIT_STATUSES),
    sourceId: value.sourceId,
    revision: integer(value.revision, 1),
  };
}
export function validateFdTerms(
  value: unknown,
  account: FinancialAccount,
): FdTerms {
  assertFields(value, [
    ...COMMON,
    "principal",
    "openedDate",
    "rateType",
    "payout",
    "compounding",
    "renewal",
    "withdrawal",
    "partialWithdrawal",
    "payoutAccountId",
  ]);
  const real = createFinancialAccount(account);
  if (real.kind !== "FIXED_DEPOSIT")
    throw new BankingError("INVALID_REFERENCE");
  const openedDate = financialDate(value.openedDate),
    payoutAccountId = nullableId(value.payoutAccountId);
  if (payoutAccountId === real.id) throw new BankingError("INVALID_REFERENCE");
  return Object.freeze({
    ...base(value, real, openedDate),
    principal: money(value.principal, real.currency, true),
    openedDate,
    rateType: enumValue(value.rateType, ["FIXED", "FLOATING", "UNKNOWN"]),
    payout: enumValue(value.payout, [
      "CUMULATIVE",
      "MONTHLY",
      "QUARTERLY",
      "MATURITY",
      "OTHER",
      "UNKNOWN",
    ]),
    compounding: enumValue(value.compounding, [
      "NONE",
      "MONTHLY",
      "QUARTERLY",
      "HALF_YEARLY",
      "ANNUAL",
      "OTHER",
      "UNKNOWN",
    ]),
    renewal: enumValue(value.renewal, ["YES", "NO", "UNKNOWN"]),
    withdrawal: enumValue(value.withdrawal, [
      "ALLOWED_CONDITIONAL",
      "NON_CALLABLE",
      "UNKNOWN",
    ]),
    partialWithdrawal: enumValue(value.partialWithdrawal, [
      "YES",
      "NO",
      "UNKNOWN",
    ]),
    payoutAccountId,
  });
}
export function validateRdTerms(
  value: unknown,
  account: FinancialAccount,
): RdTerms {
  assertFields(value, [
    ...COMMON,
    "installment",
    "startDate",
    "frequency",
    "installmentCount",
  ]);
  const real = createFinancialAccount(account);
  if (real.kind !== "RECURRING_DEPOSIT")
    throw new BankingError("INVALID_REFERENCE");
  const startDate = financialDate(value.startDate);
  return Object.freeze({
    ...base(value, real, startDate),
    installment: money(value.installment, real.currency, true),
    startDate,
    frequency: enumValue(value.frequency, ["MONTHLY", "QUARTERLY", "WEEKLY"]),
    installmentCount: integer(value.installmentCount, 1, 1200),
  });
}
export function scheduledMaturity(
  terms: FdTerms | RdTerms,
  asOf: string,
): Readonly<{
  state: "UNKNOWN" | "UPCOMING" | "REACHED";
  daysRemaining: number | null;
  status: typeof terms.status;
}> {
  financialDate(asOf);
  const maturity = dateOrNull(terms.maturityDate);
  return Object.freeze({
    state:
      maturity === null ? "UNKNOWN" : maturity <= asOf ? "REACHED" : "UPCOMING",
    daysRemaining:
      maturity === null
        ? null
        : Math.round(
            (Date.parse(`${maturity}T00:00:00Z`) -
              Date.parse(`${asOf}T00:00:00Z`)) /
              86400000,
          ),
    status: terms.status,
  });
}
export function validateContribution(
  value: unknown,
  account: FinancialAccount,
  source: SourceEvidence,
): Contribution {
  assertFields(value, [
    "profileId",
    "id",
    "accountId",
    "dueDate",
    "paidDate",
    "amount",
    "status",
    "sourceId",
    "supersedesId",
    "recordedAt",
  ]);
  const real = createFinancialAccount(account);
  if (real.kind !== "RECURRING_DEPOSIT")
    throw new BankingError("INVALID_REFERENCE");
  assertId(value.profileId);
  assertId(value.id);
  scoped(real.profileId, value.profileId);
  sameId(value.accountId, real.id);
  const evidence = validateSourceEvidence(source, {
    profileId: real.profileId,
    classification: source.classification,
  });
  sameId(value.sourceId, evidence.id);
  const status = enumValue(value.status, [
      "PAID",
      "PARTIAL",
      "SKIPPED",
      "REVERSED",
      "UNKNOWN",
    ]),
    amount = moneyOrNull(value.amount, real.currency),
    paidDate = dateOrNull(value.paidDate),
    recordedAt = utcInstant(value.recordedAt),
    supersedesId = nullableId(value.supersedesId),
    dueDate = financialDate(value.dueDate);
  if (
    supersedesId === value.id ||
    evidence.recordedAt > recordedAt ||
    ((status === "PAID" || status === "PARTIAL") &&
      (amount === null ||
        Money.fromDTO(amount).minor <= 0n ||
        paidDate === null)) ||
    ((status === "SKIPPED" || status === "REVERSED") &&
      (paidDate !== null || (amount !== null && amount.minor !== "0")))
  )
    throw new BankingError("INVALID_TERMS");
  return Object.freeze({
    profileId: value.profileId,
    id: value.id,
    accountId: real.id,
    dueDate,
    paidDate,
    amount,
    status,
    sourceId: evidence.id,
    supersedesId,
    recordedAt,
  });
}
/** Complete lineage must be supplied by the trusted service, including superseded rows. */
export function selectContributions(
  account: FinancialAccount,
  rows: readonly Contribution[],
  sources: readonly SourceEvidence[],
  asOf: string,
): readonly Contribution[] {
  const real = createFinancialAccount(account),
    end = businessDateEnd(asOf);
  uniqueIds(rows);
  uniqueIds(sources);
  const bySource = new Map(
    sources.map((s) => [
      s.id,
      validateSourceEvidence(s, {
        profileId: real.profileId,
        classification: s.classification,
      }),
    ]),
  );
  validateSourceSupersession(bySource);
  const valid = rows.map((row) => {
    const s = bySource.get(row.sourceId);
    if (!s) throw new BankingError("INVALID_REFERENCE");
    return validateContribution(row, real, s);
  });
  const byId = new Map(valid.map((row) => [row.id, row]));
  const parents = new Set<string>();
  for (const row of valid) {
    const visited = new Set<string>();
    let current = row;
    while (current.supersedesId !== null) {
      if (visited.has(current.id)) throw new BankingError("INVALID_LINEAGE");
      visited.add(current.id);
      const parent = byId.get(current.supersedesId);
      if (
        !parent ||
        parent.accountId !== current.accountId ||
        parent.dueDate !== current.dueDate ||
        parent.recordedAt > current.recordedAt
      )
        throw new BankingError("INVALID_LINEAGE");
      current = parent;
    }
    if (row.supersedesId !== null) {
      if (parents.has(row.supersedesId))
        throw new BankingError("INVALID_LINEAGE");
      parents.add(row.supersedesId);
    }
  }
  const policy = {
    asOf: end,
    staleAfterMs: 0,
    sourcePriority: ["MANUAL", "USER_CORRECTION", "SYNTHETIC_DEMO"] as const,
    verification: ["USER_CONFIRMED", "SOURCE_VERIFIED"] as const,
  };
  const eligible = valid.filter(
    (row) =>
      row.recordedAt <= end &&
      (row.paidDate ?? row.dueDate) <= asOf &&
      sourceEligible(bySource.get(row.sourceId)!, policy, bySource),
  );
  const superseded = new Set<string>();
  for (const row of eligible) {
    let current = row;
    while (current.supersedesId !== null) {
      superseded.add(current.supersedesId);
      current = byId.get(current.supersedesId)!;
    }
  }
  return Object.freeze(eligible.filter((row) => !superseded.has(row.id)));
}
export function deriveContributedPrincipal(
  account: FinancialAccount,
  rows: readonly Contribution[],
  sources: readonly SourceEvidence[],
  asOf: string,
): Readonly<{
  amount: MoneyDTO | null;
  coverage: Coverage;
  sourceIds: readonly string[];
  contributionIds: readonly string[];
  basis: "OBSERVED_CONTRIBUTIONS";
}> {
  const selected = selectContributions(account, rows, sources, asOf);
  let sum = Money.fromMinor(account.currency, 0n);
  for (const row of selected) {
    if (row.status === "PAID" || row.status === "PARTIAL")
      sum = sum.add(Money.fromDTO(row.amount));
  }
  // This is observed principal only, never a statement of current balance or complete accrual.
  const known = selected.some((row) => row.status !== "UNKNOWN");
  return Object.freeze({
    amount: known ? sum.toDTO() : null,
    coverage: known ? "PARTIAL" : "UNKNOWN",
    sourceIds: Object.freeze([...new Set(selected.map((row) => row.sourceId))]),
    contributionIds: Object.freeze(selected.map((row) => row.id)),
    basis: "OBSERVED_CONTRIBUTIONS",
  });
}
