import {
  allocationSummary,
  assertFields,
  assertId,
  createFinancialAccount,
  enumValue,
  financialDate,
  Money,
  nullableId,
  scoped,
  uniqueIds,
  type FinancialAccount,
  type FundAllocation,
  type ObservationSelection,
  type MoneyDTO,
} from "@myrith/finance-core";
import { BankingError } from "./errors";
import { isTermProduct, CORE_ACCOUNT_KIND } from "./accounts";
import {
  BANKING_PRODUCTS,
  type BankingProduct,
  type Restriction,
} from "./models";
import { dateOrNull, integer, moneyOrNull, sameId } from "./validation";
export function validateRestriction(
  value: unknown,
  account: FinancialAccount,
): Restriction {
  assertFields(value, [
    "profileId",
    "id",
    "accountId",
    "kind",
    "extent",
    "amount",
    "availability",
    "overlap",
    "effectiveDate",
    "releaseDate",
    "sourceId",
    "revision",
  ]);
  const real = createFinancialAccount(account);
  assertId(value.profileId);
  assertId(value.id);
  assertId(value.sourceId);
  scoped(real.profileId, value.profileId);
  sameId(value.accountId, real.id);
  const extent = enumValue(value.extent, ["AMOUNT", "FULL", "UNKNOWN"]),
    amount = moneyOrNull(value.amount, real.currency),
    effectiveDate = financialDate(value.effectiveDate),
    releaseDate = dateOrNull(value.releaseDate);
  if (
    (extent === "AMOUNT" && (amount === null || amount.minor === "0")) ||
    (extent !== "AMOUNT" && amount !== null) ||
    (releaseDate !== null && releaseDate < effectiveDate)
  )
    throw new BankingError("INVALID_TERMS");
  return Object.freeze({
    profileId: value.profileId,
    id: value.id,
    accountId: real.id,
    kind: enumValue(value.kind, ["HOLD", "LIEN", "LOCK_IN", "OTHER"]),
    extent,
    amount,
    availability: enumValue(value.availability, [
      "INCLUDED",
      "ADDITIONAL",
      "UNKNOWN",
    ]),
    overlap: enumValue(value.overlap, ["DISJOINT", "UNKNOWN"]),
    effectiveDate,
    releaseDate,
    sourceId: nullableId(value.sourceId)!,
    revision: integer(value.revision, 1),
  });
}
export type BankingLiquidity = Readonly<{
  bankAvailable: MoneyDTO | null;
  knownAdditionalRestrictions: MoneyDTO;
  earmarked: MoneyDTO;
  unallocated: MoneyDTO | null;
  overAllocated: boolean;
  accessibility: "KNOWN" | "UNKNOWN" | "TERM_CONDITIONAL";
  coverage: "FULL" | "PARTIAL" | "UNKNOWN";
  flags: readonly string[];
  sourceIds: readonly string[];
}>;
export function depositRestrictionSummary(
  account: FinancialAccount,
  value: MoneyDTO | null,
  restrictions: readonly Restriction[],
  asOf: string,
): Readonly<{
  recordedLien: MoneyDTO | null;
  unpledged: MoneyDTO | null;
  immediateAvailability: "NOT_DETERMINED";
}> {
  financialDate(asOf);
  const real = createFinancialAccount(account);
  if (value === null)
    return {
      recordedLien: null,
      unpledged: null,
      immediateAvailability: "NOT_DETERMINED",
    };
  const principal = Money.fromDTO(value);
  if (principal.currency !== real.currency)
    throw new BankingError("INVALID_TERMS");
  const liens = restrictions
    .map((r) => validateRestriction(r, real))
    .filter(
      (r) =>
        r.kind === "LIEN" &&
        r.effectiveDate <= asOf &&
        (r.releaseDate === null || r.releaseDate > asOf),
    );
  if (
    liens.some((r) => r.extent === "UNKNOWN") ||
    (liens.length > 1 && liens.some((r) => r.overlap === "UNKNOWN"))
  )
    return {
      recordedLien: null,
      unpledged: null,
      immediateAvailability: "NOT_DETERMINED",
    };
  const full = liens.some((r) => r.extent === "FULL");
  let lien = Money.fromMinor(real.currency, 0n);
  for (const row of liens)
    if (row.amount) lien = lien.add(Money.fromDTO(row.amount));
  if (full) lien = principal;
  const unpledged = principal.subtract(lien);
  return {
    recordedLien: lien.toDTO(),
    unpledged: unpledged.minor < 0n ? null : unpledged.toDTO(),
    immediateAvailability: "NOT_DETERMINED",
  };
}
export function bankingLiquidity(
  input: Readonly<{
    account: FinancialAccount;
    product: BankingProduct;
    asOf: string;
    available: ObservationSelection;
    restrictions: readonly Restriction[];
    allocations: readonly FundAllocation[];
  }>,
): BankingLiquidity {
  const account = createFinancialAccount(input.account);
  enumValue(input.product, BANKING_PRODUCTS);
  if (
    account.financialClass !== "ASSET" ||
    CORE_ACCOUNT_KIND[input.product] !== account.kind
  )
    throw new BankingError("INVALID_REFERENCE");
  financialDate(input.asOf);
  uniqueIds(input.restrictions);
  const restrictions = input.restrictions
    .map((r) => validateRestriction(r, account))
    .filter(
      (r) =>
        r.effectiveDate <= input.asOf &&
        (r.releaseDate === null || r.releaseDate > input.asOf),
    );
  for (const a of input.allocations) {
    scoped(account.profileId, a.profileId);
    if (a.accountId !== account.id) throw new BankingError("INVALID_REFERENCE");
  }
  let additional = Money.fromMinor(account.currency, 0n),
    uncertain = false,
    fullyRestricted = false;
  const flags: string[] = [];
  for (const restriction of restrictions) {
    if (restriction.availability === "INCLUDED") continue;
    if (
      restriction.availability === "UNKNOWN" ||
      restriction.overlap === "UNKNOWN" ||
      restriction.extent === "UNKNOWN"
    ) {
      uncertain = true;
      continue;
    }
    if (restriction.extent === "FULL") fullyRestricted = true;
    else additional = additional.add(Money.fromDTO(restriction.amount));
  }
  const available =
    input.available.reportedMoney === null
      ? null
      : Money.fromDTO(input.available.reportedMoney);
  if (available !== null && available.currency !== account.currency)
    throw new BankingError("INVALID_TERMS");
  const term = isTermProduct(input.product);
  const known =
    input.available.state === "KNOWN" &&
    input.available.coverage === "FULL" &&
    available !== null &&
    !uncertain &&
    !term;
  if (term) flags.push("TERM_ACCESS_CONDITIONAL");
  if (uncertain) flags.push("RESTRICTION_OVERLAP_UNKNOWN");
  if (input.available.state !== "KNOWN") flags.push(input.available.state);
  if (input.available.coverage !== "FULL") flags.push("PARTIAL_COVERAGE");
  const restricted = fullyRestricted
    ? Money.fromMinor(account.currency, 0n)
    : (available?.subtract(additional) ?? null);
  const allocation = allocationSummary({
    accountId: account.id,
    balance: restricted?.toDTO() ?? null,
    balanceState: known ? "KNOWN" : "MISSING",
    allocations: input.allocations,
    asOf: input.asOf,
    currency: account.currency,
  });
  if (restricted !== null && restricted.minor < 0n)
    flags.push("RESTRICTIONS_EXCEED_AVAILABLE");
  if (allocation.overAllocated) flags.push("OVER_ALLOCATED");
  return Object.freeze({
    bankAvailable: available?.toDTO() ?? null,
    knownAdditionalRestrictions: additional.toDTO(),
    earmarked: allocation.earmarked,
    unallocated: allocation.unallocated,
    overAllocated: allocation.overAllocated,
    accessibility: term ? "TERM_CONDITIONAL" : known ? "KNOWN" : "UNKNOWN",
    coverage: known ? "FULL" : available === null ? "UNKNOWN" : "PARTIAL",
    flags: Object.freeze(flags),
    sourceIds: Object.freeze([
      ...new Set([
        ...input.available.sourceIds,
        ...restrictions.map((r) => r.sourceId),
      ]),
    ]),
  });
}
