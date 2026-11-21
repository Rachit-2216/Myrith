import { expect, it } from "vitest";
import {
  validateInstitution,
  validateBankingAccount,
  validateFdTerms,
  validateRdTerms,
  validateContribution,
  deriveContributedPrincipal,
  rdSchedule,
  bankingLiquidity,
  duplicateCandidates,
  bankingAccountTransition,
  validateBankingCommand,
} from "../src/index";
import {
  at,
  cash,
  core,
  institution,
  details,
  fd,
  rd,
  contribution,
  source,
} from "./fixtures";
it("validates separate product/regulatory data and rejects credentials, accessors, prototypes and full references", () => {
  expect(validateInstitution(institution()).catalogId).toBe("hdfc");
  expect(
    validateBankingAccount(
      { ...details(), regulatory: "NRE" },
      core(),
      validateInstitution(institution()),
    ).regulatory,
  ).toBe("NRE");
  for (const bad of [
    { ...institution(), password: "secret" },
    Object.assign(Object.create({}), institution()),
    Object.defineProperty(institution(), "name", {
      get() {
        throw Error("invoked");
      },
    }),
  ])
    expect(() => validateInstitution(bad)).toThrow();
  for (const maskedReference of ["123456789012", "1234", "account password"])
    expect(() =>
      validateBankingAccount(
        { ...details(), maskedReference },
        core(),
        validateInstitution(institution()),
      ),
    ).toThrow();
  expect(
    validateBankingAccount(
      { ...details(), maskedReference: "••••1234" },
      core(),
      validateInstitution(institution()),
    ).maskedReference,
  ).toBe("••••1234");
  expect(() =>
    validateBankingAccount(
      { ...details(), profileId: "other" },
      core(),
      validateInstitution(institution()),
    ),
  ).toThrow();
});
it("keeps archive reversible, close terminal and duplicate suffixes review-only", () => {
  expect(bankingAccountTransition(core(), "ARCHIVED", at).status).toBe(
    "ARCHIVED",
  );
  expect(
    bankingAccountTransition({ ...core(), status: "ARCHIVED" }, "ACTIVE", at)
      .status,
  ).toBe("ACTIVE");
  expect(() =>
    bankingAccountTransition({ ...core(), status: "CLOSED" }, "ACTIVE", at),
  ).toThrow();
  const a = validateBankingAccount(
    { ...details(), maskedReference: "••••1234" },
    core(),
    validateInstitution(institution()),
  );
  expect(duplicateCandidates(a, [{ ...a, accountId: "other" }])).toEqual([
    { accountId: "other", reason: "POSSIBLE_MASK_MATCH" },
  ]);
});
it("keeps FD terms distinct from current values and maturity dates from settlement", () => {
  const value = validateFdTerms(fd(), core("fd", "FIXED_DEPOSIT"));
  expect(value.maturityAmount).toBeNull();
  expect(value.status).toBe("ACTIVE");
  expect(() =>
    validateFdTerms(
      { ...fd(), principal: cash("0") },
      core("fd", "FIXED_DEPOSIT"),
    ),
  ).toThrow();
  expect(() =>
    validateFdTerms(
      { ...fd(), annualRate: "07.5" },
      core("fd", "FIXED_DEPOSIT"),
    ),
  ).toThrow();
});
it("anchors monthly and quarterly dates to original date, including leap years", () => {
  expect(
    rdSchedule(
      validateRdTerms(rd(), core("rd", "RECURRING_DEPOSIT")),
      "2026-03-01",
    )
      .slice(0, 3)
      .map((x) => x.dueDate),
  ).toEqual(["2026-01-31", "2026-02-28", "2026-03-31"]);
  const leap = validateRdTerms(
    { ...rd(), startDate: "2028-01-31", maturityDate: "2029-01-31" },
    core("rd", "RECURRING_DEPOSIT"),
  );
  expect(rdSchedule(leap, "2028-03-01")[1]?.dueDate).toBe("2028-02-29");
  expect(
    rdSchedule(
      { ...leap, frequency: "QUARTERLY", installmentCount: 4 },
      "2028-03-01",
    )[1]?.dueDate,
  ).toBe("2028-04-30");
  expect(
    rdSchedule(
      { ...leap, frequency: "WEEKLY", installmentCount: 4 },
      "2028-03-01",
    )[1]?.dueDate,
  ).toBe("2028-02-07");
});
it("counts only actual accepted contributions; correction and reversal preserve lineage", () => {
  const account = core("rd", "RECURRING_DEPOSIT");
  const first = validateContribution(contribution(), account, source());
  const next = validateContribution(
    { ...contribution("c2"), amount: cash("2000"), supersedesId: "c1" },
    account,
    source(),
  );
  expect(
    deriveContributedPrincipal(account, [first, next], [source()], "2026-11-16")
      .amount,
  ).toEqual(cash("2000"));
  const reversed = validateContribution(
    {
      ...contribution("c3"),
      amount: cash("0"),
      status: "REVERSED",
      paidDate: null,
      supersedesId: "c2",
    },
    account,
    source(),
  );
  expect(
    deriveContributedPrincipal(
      account,
      [first, next, reversed],
      [source()],
      "2026-11-16",
    ).amount,
  ).toEqual(cash("0"));
  expect(() =>
    deriveContributedPrincipal(
      account,
      [{ ...first, supersedesId: "missing" }],
      [source()],
      "2026-11-16",
    ),
  ).toThrow();
  expect(
    rdSchedule(validateRdTerms(rd(), account), "2026-02-01", [next])[0]?.state,
  ).toBe("PARTIAL");
});
it("starts liquidity at actual available and subtracts earmarks without double-subtracting included holds", () => {
  const input = {
    account: core(),
    product: "SAVINGS" as const,
    asOf: "2026-11-16",
    available: {
      state: "KNOWN" as const,
      reportedMoney: cash("105000"),
      coverage: "FULL" as const,
      snapshotIds: ["balance"],
      sourceIds: ["source"],
      flags: [],
    },
    restrictions: [
      {
        profileId: "profile",
        id: "hold",
        accountId: "account",
        kind: "HOLD" as const,
        extent: "AMOUNT" as const,
        amount: cash("15000"),
        availability: "INCLUDED" as const,
        overlap: "DISJOINT" as const,
        effectiveDate: "2026-11-01",
        releaseDate: null,
        sourceId: "source",
        revision: 1,
      },
    ],
    allocations: [
      {
        profileId: "profile",
        id: "earmark",
        accountId: "account",
        ownerId: null,
        purpose: "Travel",
        amount: cash("20000"),
        effectiveDate: "2026-11-01",
        status: "EARMARKED" as const,
        goalRef: null,
        paymentEventId: null,
        createdAt: at,
        updatedAt: at,
      },
    ],
  };
  expect(bankingLiquidity(input).unallocated).toEqual(cash("85000"));
  expect(
    bankingLiquidity({
      ...input,
      available: { ...input.available, state: "STALE" },
    }).unallocated,
  ).toBeNull();
  expect(
    bankingLiquidity({
      ...input,
      restrictions: [{ ...input.restrictions[0]!, availability: "UNKNOWN" }],
    }).unallocated,
  ).toBeNull();
  expect(
    bankingLiquidity({
      ...input,
      account: core("account", "FIXED_DEPOSIT"),
      product: "FIXED_DEPOSIT",
    }).unallocated,
  ).toBeNull();
  expect(
    bankingLiquidity({
      ...input,
      available: { ...input.available, reportedMoney: cash("100") },
    }).overAllocated,
  ).toBe(true);
});
it("strict command requests reject trusted fields and retain zero observations", () => {
  const request = {
    type: "balance.record",
    operationId: "op",
    accountId: "account",
    balanceType: "AVAILABLE",
    amount: cash("0"),
    observedDate: "2026-11-16",
    source: "BANK_APP",
    supersedesId: null,
  };
  expect(validateBankingCommand(request)).toEqual(request);
  for (const field of [
    "profileId",
    "classification",
    "verification",
    "recordedAt",
    "password",
  ])
    expect(() =>
      validateBankingCommand({ ...request, [field]: "evil" }),
    ).toThrow();
});
