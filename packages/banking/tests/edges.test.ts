import { expect, it } from "vitest";
import fc from "fast-check";
import { Money } from "@myrith/finance-core";
import {
  bankingTotals,
  businessDateEnd,
  validateBankingCommand,
  validateBankingQuery,
  validateFdTerms,
  validateRdTerms,
  deriveContributedPrincipal,
  validateContribution,
  rdSchedule,
  bankingLiquidity,
  validateRestriction,
  selectBankingBalance,
  type BankingTotalEntry,
} from "../src";
import {
  at,
  cash,
  core,
  details,
  fd,
  rd,
  source,
  contribution,
} from "./fixtures";
it.each([
  ["INR", "0.01", "1"],
  ["USD", "1.23", "123"],
  ["JPY", "123", "123"],
  ["KWD", "1.234", "1234"],
] as const)("reuses exact %s scales in contracts", (currency, value, minor) => {
  const account = { ...core("fd", "FIXED_DEPOSIT"), currency };
  const terms = validateFdTerms(
    { ...fd(), principal: Money.parse(currency, value).toDTO() },
    account,
  );
  expect(terms.principal.minor).toBe(minor);
  expect(() =>
    validateFdTerms({ ...fd(), principal: { currency, minor: "01" } }, account),
  ).toThrow();
});
it("preserves absent maturity/current terms versus explicitly recorded zero", () => {
  expect(
    validateFdTerms(
      { ...fd(), maturityAmount: cash("0") },
      core("fd", "FIXED_DEPOSIT"),
    ).maturityAmount,
  ).toEqual(cash("0"));
  expect(
    validateFdTerms(fd(), core("fd", "FIXED_DEPOSIT")).accruedInterest,
  ).toBeNull();
  expect(() =>
    validateRdTerms(
      { ...rd(), startDate: "2026-02-29" },
      core("rd", "RECURRING_DEPOSIT"),
    ),
  ).toThrow();
  expect(() =>
    validateRdTerms(
      { ...rd(), maturityDate: "2025-01-01" },
      core("rd", "RECURRING_DEPOSIT"),
    ),
  ).toThrow();
});
it("retains absent contributions as unknown and rejects branched/cross-due correction chains", () => {
  const account = core("rd", "RECURRING_DEPOSIT");
  expect(
    deriveContributedPrincipal(account, [], [source()], "2026-11-16").amount,
  ).toBeNull();
  const first = validateContribution(contribution(), account, source());
  const correction = validateContribution(
    { ...contribution("c2"), supersedesId: "c1" },
    account,
    source(),
  );
  const fork = validateContribution(
    { ...contribution("c3"), supersedesId: "c1" },
    account,
    source(),
  );
  expect(() =>
    deriveContributedPrincipal(
      account,
      [first, correction, fork],
      [source()],
      "2026-11-16",
    ),
  ).toThrow();
  expect(() =>
    deriveContributedPrincipal(
      account,
      [first, { ...correction, dueDate: "2026-02-28" }],
      [source()],
      "2026-11-16",
    ),
  ).toThrow();
  expect(
    deriveContributedPrincipal(
      account,
      [{ ...first, paidDate: null, amount: null, status: "UNKNOWN" }],
      [source()],
      "2026-11-16",
    ).amount,
  ).toBeNull();
});
it("does not execute accessors in ownership request arrays", () => {
  const entries = [{}];
  Object.defineProperty(entries, "0", {
    get() {
      throw Error("ACCESSOR_EXECUTED");
    },
  });
  let thrown: unknown;
  try {
    validateBankingCommand({
      type: "ownership.replace",
      operationId: "op",
      accountId: "account",
      expectedRevision: 1,
      ownership: entries,
    });
  } catch (error) {
    thrown = error;
  }
  expect(thrown).toBeInstanceOf(Error);
  expect((thrown as Error).message).not.toBe("ACCESSOR_EXECUTED");
});
it("bounds strict queries and rejects symbols, prototypes and extra fields", () => {
  expect(
    validateBankingQuery({
      type: "history",
      accountId: "account",
      asOf: "2026-11-16",
      pageSize: 100,
      cursor: null,
    }).type,
  ).toBe("history");
  for (const value of [
    { type: "owners", profileId: "other" },
    { type: "account", accountId: "a", asOf: "2026-02-30" },
    {
      type: "overview",
      asOf: "2026-11-16",
      scope: "TRACKED",
      pageSize: 101,
      cursor: null,
    },
    { type: "owners", [Symbol("hidden")]: "x" },
  ])
    expect(() => validateBankingQuery(value)).toThrow();
});
it("requires bounded paging for contribution history and installment schedules", () => {
  for (const type of ["contributions", "schedule"]) {
    expect(
      validateBankingQuery({
        type,
        accountId: "account",
        asOf: "2026-11-16",
        pageSize: 25,
        cursor: null,
      }),
    ).toEqual({
      type,
      accountId: "account",
      asOf: "2026-11-16",
      pageSize: 25,
      cursor: null,
    });
    expect(() =>
      validateBankingQuery({ type, accountId: "account", asOf: "2026-11-16" }),
    ).toThrow();
  }
});
it("uses business date end for same-day observations and retains zero versus missing", () => {
  expect(businessDateEnd("2026-11-16")).toBe("2026-11-16T18:29:59.999Z");
  const snapshot = {
    profileId: "profile",
    id: "snapshot",
    accountId: "account",
    balanceType: "CURRENT_REPORTED" as const,
    currency: "INR" as const,
    reportedMoney: cash("0"),
    sourceId: "source",
    reportedAsOf: "2026-11-16",
    recordedAt: at,
    acceptance: "ACCEPTED" as const,
    coverage: "FULL" as const,
    supersedesId: null,
  };
  expect(
    selectBankingBalance(
      core(),
      details() as BankingTotalEntry["details"],
      [snapshot],
      [source()],
      "2026-11-16",
    ).state,
  ).toBe("KNOWN");
  expect(
    selectBankingBalance(
      core(),
      details() as BankingTotalEntry["details"],
      [{ ...snapshot, reportedMoney: null }],
      [source()],
      "2026-11-16",
    ).state,
  ).toBe("MISSING");
  expect(
    selectBankingBalance(
      core(),
      details() as BankingTotalEntry["details"],
      [{ ...snapshot, reportedAsOf: "2026-11-17" }],
      [source()],
      "2026-11-16",
    ).state,
  ).toBe("MISSING");
});
it("rejects malformed restriction amount semantics and treats full confirmed restrictions as zero availability", () => {
  const restriction = {
    profileId: "profile",
    id: "hold",
    accountId: "account",
    kind: "LIEN" as const,
    extent: "FULL" as const,
    amount: null,
    availability: "ADDITIONAL" as const,
    overlap: "DISJOINT" as const,
    effectiveDate: "2026-11-01",
    releaseDate: null,
    sourceId: "source",
    revision: 1,
  };
  expect(() =>
    validateRestriction({ ...restriction, amount: cash("10") }, core()),
  ).toThrow();
  const input = {
    account: core(),
    product: "SAVINGS" as const,
    asOf: "2026-11-16",
    available: {
      state: "KNOWN" as const,
      reportedMoney: cash("100"),
      coverage: "FULL" as const,
      snapshotIds: ["s"],
      sourceIds: ["source"],
      flags: [],
    },
    restrictions: [restriction],
    allocations: [],
  };
  expect(bankingLiquidity(input).unallocated).toEqual(cash("0"));
  expect(
    bankingLiquidity({
      ...input,
      restrictions: [{ ...restriction, releaseDate: "2026-11-16" }],
    }).unallocated,
  ).toEqual(cash("100"));
});
it("monthly clipping is monotonic and never drifts after February for generated years", () => {
  fc.assert(
    fc.property(fc.integer({ min: 2000, max: 2090 }), (year) => {
      const terms = validateRdTerms(
        {
          ...rd(),
          startDate: `${year}-01-31`,
          maturityDate: `${year + 1}-01-31`,
        },
        core("rd", "RECURRING_DEPOSIT"),
      );
      const schedule = rdSchedule(terms, `${year}-01-01`);
      expect(schedule[2]?.dueDate).toBe(`${year}-03-31`);
      expect(
        schedule.every(
          (row, i) => i === 0 || row.dueDate > schedule[i - 1]!.dueDate,
        ),
      ).toBe(true);
    }),
  );
});
it("keeps per-currency totals separate and refuses non-Banking classifications", () => {
  const row = (currency: "INR" | "USD"): BankingTotalEntry => ({
    account: { ...core(currency), currency },
    details: details(currency) as BankingTotalEntry["details"],
    selection: {
      state: "KNOWN",
      reportedMoney: { currency, minor: "100" },
      coverage: "FULL",
      snapshotIds: ["s"],
      sourceIds: ["source"],
      flags: [],
    },
    underlyingKey: currency,
    fundingAccountId: null,
    fundingRelationship: "SEPARATE",
    ownership: [],
  });
  expect(
    bankingTotals({
      profileId: "profile",
      entries: [row("INR"), row("USD")],
      owners: [],
      scope: "TRACKED",
    }).map((t) => t.currency),
  ).toEqual(["INR", "USD"]);
  const brokerage = {
    ...row("INR"),
    account: { ...row("INR").account, kind: "BROKERAGE_CASH" as const },
  };
  expect(() =>
    bankingTotals({
      profileId: "profile",
      entries: [brokerage],
      owners: [],
      scope: "TRACKED",
    }),
  ).toThrow();
});
