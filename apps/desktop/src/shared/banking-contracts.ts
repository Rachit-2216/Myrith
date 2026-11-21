import {
  validateBankingCommand,
  validateBankingQuery,
  validateBankingAccount,
  validateInstitution,
  validateFdTerms,
  validateRdTerms,
  integer,
} from "@myrith/banking";
import {
  assertFields,
  assertId,
  createFinancialAccount,
  createOwner,
  enumValue,
  financialDate,
  Money,
  utcInstant,
  validateSourceEvidence,
  type MoneyDTO,
} from "@myrith/finance-core";
import { boundedFinanceValue, isFinanceReply } from "./finance-contracts";
import type { FinanceReply } from "./finance-api";
import { isVaultSession } from "./vault-contracts";
export function isBankingRequest(
  kind: "command" | "query",
  args: readonly unknown[],
): boolean {
  if (args.length !== 1 || !boundedFinanceValue(args[0], 65536)) return false;
  try {
    assertFields(args[0], ["version", "session", "input"]);
    const p = args[0];
    if (p.version !== 1 || !isVaultSession(p.session)) return false;
    if (kind === "command") validateBankingCommand(p.input);
    else validateBankingQuery(p.input);
    return true;
  } catch {
    return false;
  }
}
export function isBankingReply(
  kind: "command" | "query",
  value: unknown,
): value is FinanceReply<unknown> {
  if (!isFinanceReply(value)) return false;
  if (!value.ok) return true;
  try {
    const data = value.data;
    if (kind === "command") {
      assertFields(data, ["id", "revision"]);
      assertId(data.id);
      integer(data.revision, 1);
      return true;
    }
    assertFields(data, [
      "asOf",
      "classification",
      "institutions",
      "owners",
      "accounts",
      "totals",
      "history",
      "contributions",
      "sources",
      "nextCursor",
      "totalAccounts",
      "schedule",
      "scheduleTotal",
      "activity",
      "lifecycle",
      "ledgerComparison",
    ]);
    financialDate(data.asOf);
    enumValue(data.classification, ["PRIVATE_FINANCIAL", "SYNTHETIC"]);
    integer(data.totalAccounts);
    integer(data.scheduleTotal, 0, 1200);
    const array = (key: string, max: number) => {
      const rows = data[key];
      if (!Array.isArray(rows) || rows.length > max) throw new Error();
      return rows as Record<string, unknown>[];
    };
    array("institutions", 1000).forEach(validateInstitution);
    array("owners", 1000).forEach(createOwner);
    for (const row of array("accounts", 100)) {
      assertFields(row, [
        "account",
        "metadata",
        "institution",
        "ownership",
        "balance",
        "available",
        "liquidity",
        "fd",
        "rd",
        "contributed",
        "restrictions",
        "allocations",
      ]);
      const a = createFinancialAccount(row.account),
        i = validateInstitution(row.institution);
      validateBankingAccount(row.metadata, a, i);
      if (row.fd !== null) validateFdTerms(row.fd, a);
      if (row.rd !== null) validateRdTerms(row.rd, a);
      for (const key of ["balance", "available"]) {
        const selection = row[key];
        if (selection === null || typeof selection !== "object")
          throw new Error();
        const amount = Reflect.get(selection, "amount");
        if (amount !== null && Money.fromDTO(amount).currency !== a.currency)
          throw new Error();
        financialDate(Reflect.get(selection, "observedDate") ?? data.asOf);
      }
      if (row.contributed !== null) Money.fromDTO(row.contributed);
      const l = row.liquidity;
      assertFields(l, ["unallocated", "earmarked", "available", "flags"]);
      for (const key of ["unallocated", "earmarked", "available"])
        if (l[key] !== null) Money.fromDTO(l[key]);
      if (
        !Array.isArray(row.ownership) ||
        !Array.isArray(row.restrictions) ||
        !Array.isArray(row.allocations)
      )
        throw new Error();
    }
    for (const row of array("totals", 8)) {
      for (const key of [
        "knownAssets",
        "currentAssets",
        "knownAvailable",
        "knownEarmarked",
        "knownUnallocated",
        "unattributed",
      ])
        if (row[key] !== null) {
          const m = Money.fromDTO(row[key]);
          if (m.currency !== row.currency) throw new Error();
        }
      for (const key of [
        "knownAccountCount",
        "availableAccountCount",
        "unallocatedAccountCount",
      ])
        integer(row[key]);
      if (
        typeof row.partial !== "boolean" ||
        !Array.isArray(row.flags) ||
        !Array.isArray(row.owners)
      )
        throw new Error();
    }
    for (const source of array("sources", 100))
      validateSourceEvidence(source, {
        profileId: String(source.profileId),
        classification: data.classification as
          "SYNTHETIC" | "PRIVATE_FINANCIAL",
      });
    for (const snapshot of array("history", 100)) {
      assertId(snapshot.id);
      assertId(snapshot.accountId);
      if (snapshot.reportedMoney !== null)
        Money.fromDTO(snapshot.reportedMoney);
      financialDate(String(snapshot.reportedAsOf).slice(0, 10));
      utcInstant(snapshot.recordedAt);
    }
    for (const contribution of array("contributions", 100)) {
      assertId(contribution.id);
      financialDate(contribution.dueDate);
      if (contribution.amount !== null) Money.fromDTO(contribution.amount);
      utcInstant(contribution.recordedAt);
    }
    for (const installment of array("schedule", 100)) {
      integer(installment.index, 0, 1199);
      financialDate(installment.dueDate);
      Money.fromDTO(installment.contractualAmount);
      if (installment.observedAmount !== null)
        Money.fromDTO(installment.observedAmount);
    }
    array("activity", 100);
    array("lifecycle", 100);
    if (
      data.nextCursor !== null &&
      (typeof data.nextCursor !== "string" || data.nextCursor.length > 256)
    )
      return false;
    if (data.ledgerComparison !== null) {
      assertFields(data.ledgerComparison, [
        "coverage",
        "ledger",
        "reported",
        "difference",
      ]);
      if (data.ledgerComparison.coverage !== "UNPROVEN") return false;
      for (const field of ["ledger", "reported", "difference"])
        if (data.ledgerComparison[field] !== null)
          Money.fromDTO(data.ledgerComparison[field] as MoneyDTO);
    }
    return true;
  } catch {
    return false;
  }
}
