import { expect, it } from "vitest";
import fc from "fast-check";
import { bankingTotals, type BankingTotalEntry } from "../src";
import { cash, core, details, owner, ownership } from "./fixtures";
const entry = (
  id: string,
  amount: string,
  product = "SAVINGS",
): BankingTotalEntry => ({
  account: core(
    id,
    product === "FIXED_DEPOSIT"
      ? "FIXED_DEPOSIT"
      : product === "RECURRING_DEPOSIT"
        ? "RECURRING_DEPOSIT"
        : "SAVINGS",
  ),
  details: details(id, product) as BankingTotalEntry["details"],
  selection: {
    state: "KNOWN",
    reportedMoney: cash(amount),
    coverage: "FULL",
    snapshotIds: [`snapshot-${id}`],
    sourceIds: ["source"],
    flags: [],
  },
  underlyingKey: id,
  fundingAccountId: null,
  fundingRelationship: "SEPARATE",
  ownership: [ownership(id, "a", "1")],
});
it("counts required banking positions once and attributes 315000/285000/30000", () => {
  const entries = [
    entry("a", "120000"),
    entry("b", "40000"),
    entry("fd", "80000", "FIXED_DEPOSIT"),
    entry("rd", "15000", "RECURRING_DEPOSIT"),
    {
      ...entry("joint", "60000"),
      ownership: [
        ownership("joint", "a", "0.5"),
        ownership("joint", "b", "0.5"),
      ],
    },
  ];
  const total = bankingTotals({
    profileId: "profile",
    entries,
    owners: [owner("a"), owner("b")],
    scope: "TRACKED",
  })[0]!;
  expect(total.completeCurrent).toEqual(cash("315000"));
  expect(total.ownerAmounts).toEqual([
    { ownerId: "a", amount: cash("285000") },
    { ownerId: "b", amount: cash("30000") },
  ]);
  expect(total.unattributed).toEqual(cash("0"));
});
it("preserves archive/hidden, excludes closed tracked, preserves unknown, and avoids linked child duplication", () => {
  const a = entry("a", "100");
  const child = {
    ...entry("fd", "50", "FIXED_DEPOSIT"),
    fundingAccountId: "a",
    fundingRelationship: "INCLUDED_IN_FUNDING" as const,
  };
  const run = (entries: BankingTotalEntry[]) =>
    bankingTotals({
      profileId: "profile",
      entries,
      owners: [owner("a")],
      scope: "TRACKED",
    })[0]!;
  expect(
    run([
      {
        ...a,
        account: { ...a.account, status: "ARCHIVED" },
        details: { ...a.details, hidden: true },
      },
      child,
    ]).completeCurrent,
  ).toEqual(cash("100"));
  expect(
    run([a, { ...child, fundingRelationship: "UNKNOWN" }]).completeCurrent,
  ).toBeNull();
  expect(
    run([{ ...a, selection: { ...a.selection, state: "STALE" } }])
      .completeCurrent,
  ).toBeNull();
  expect(
    run([{ ...a, selection: { ...a.selection, state: "STALE" } }])
      .knownRecorded,
  ).toEqual(cash("100"));
  expect(
    run([{ ...a, ownership: [{ ...ownership("a", "a", "1"), share: null }] }])
      .ownershipCoverage,
  ).toBe("UNKNOWN");
});
it("conserves arbitrary exact joint attribution and never combines currencies", () => {
  fc.assert(
    fc.property(fc.bigInt({ min: 0n, max: 10n ** 25n }), (minor) => {
      const a = entry("joint", "0");
      const total = bankingTotals({
        profileId: "profile",
        entries: [
          {
            ...a,
            selection: {
              ...a.selection,
              reportedMoney: { currency: "INR", minor: String(minor) },
            },
            ownership: [
              ownership("joint", "a", "0.5"),
              ownership("joint", "b", "0.5"),
            ],
          },
        ],
        owners: [owner("a"), owner("b")],
        scope: "TRACKED",
      })[0]!;
      expect(
        total.ownerAmounts.reduce(
          (sum, x) => sum + BigInt(x.amount.minor),
          BigInt(total.unattributed.minor),
        ),
      ).toBe(minor);
    }),
  );
});
it("does not certify unknown deposit overlap or circular included-funding chains", () => {
  const a = entry("fd", "80", "FIXED_DEPOSIT");
  const unknown = bankingTotals({
    profileId: "profile",
    entries: [{ ...a, fundingRelationship: "UNKNOWN" }],
    owners: [owner("a")],
    scope: "TRACKED",
  })[0]!;
  expect(unknown.completeCurrent).toBeNull();
  expect(unknown.knownRecorded).toEqual(cash("0"));
  expect(unknown.flags).toContain("FUNDING_OVERLAP_UNKNOWN");
  const b = entry("fd-two", "40", "FIXED_DEPOSIT");
  expect(() =>
    bankingTotals({
      profileId: "profile",
      entries: [
        {
          ...a,
          fundingAccountId: "fd-two",
          fundingRelationship: "INCLUDED_IN_FUNDING",
        },
        {
          ...b,
          fundingAccountId: "fd",
          fundingRelationship: "INCLUDED_IN_FUNDING",
        },
      ],
      owners: [owner("a")],
      scope: "TRACKED",
    }),
  ).toThrow();
});
