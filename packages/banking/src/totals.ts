import {
  assertId,
  attributeOwnership,
  createFinancialAccount,
  enumValue,
  Money,
  scoped,
  type FinancialAccount,
  type Owner,
  type Ownership,
  type ObservationSelection,
  type CurrencyCode,
  type MoneyDTO,
  type Coverage,
} from "@myrith/finance-core";
import { isTermProduct, CORE_ACCOUNT_KIND } from "./accounts";
import { BankingError } from "./errors";
import type { BankingAccount, FundingRelationship } from "./models";
import { BANKING_PRODUCTS } from "./models";
export type BankingTotalEntry = Readonly<{
  account: FinancialAccount;
  details: BankingAccount;
  selection: ObservationSelection;
  underlyingKey: string;
  fundingAccountId: string | null;
  fundingRelationship: FundingRelationship;
  ownership: readonly Ownership[];
}>;
export type CurrencyBankingTotal = Readonly<{
  currency: CurrencyCode;
  knownRecorded: MoneyDTO;
  knownCurrent: MoneyDTO;
  completeCurrent: MoneyDTO | null;
  coverage: Coverage;
  accountIds: readonly string[];
  excludedAccountIds: readonly string[];
  sourceIds: readonly string[];
  snapshotIds: readonly string[];
  ownerAmounts: readonly Readonly<{ ownerId: string; amount: MoneyDTO }>[];
  unattributed: MoneyDTO;
  ownershipCoverage: Coverage;
  flags: readonly string[];
}>;
/** Caller supplies core-selected balances. Only explicitly Banking-linked identities enter totals. */
export function bankingTotals(
  input: Readonly<{
    profileId: string;
    entries: readonly BankingTotalEntry[];
    owners: readonly Owner[];
    scope: "TRACKED" | "CLOSED" | "ALL";
  }>,
): readonly CurrencyBankingTotal[] {
  const byAccount = new Map(
    input.entries.map((entry) => [entry.account.id, entry]),
  );
  for (const entry of input.entries) {
    const seen = new Set<string>();
    let current: BankingTotalEntry | undefined = entry;
    while (current?.fundingAccountId) {
      if (seen.has(current.account.id))
        throw new BankingError("INVALID_REFERENCE");
      seen.add(current.account.id);
      current = byAccount.get(current.fundingAccountId);
    }
  }
  assertId(input.profileId);
  enumValue(input.scope, ["TRACKED", "CLOSED", "ALL"]);
  const ids = new Set<string>();
  const groups = new Map<CurrencyCode, BankingTotalEntry[]>();
  const allIds = new Set(input.entries.map((e) => e.account.id));
  for (const entry of input.entries) {
    const account = createFinancialAccount(entry.account);
    scoped(input.profileId, account.profileId);
    scoped(account.profileId, entry.details.profileId);
    const product = enumValue(entry.details.product, BANKING_PRODUCTS);
    enumValue(entry.fundingRelationship, [
      "SEPARATE",
      "INCLUDED_IN_FUNDING",
      "UNKNOWN",
    ]);
    if (
      entry.details.accountId !== account.id ||
      account.financialClass !== "ASSET" ||
      account.kind !== CORE_ACCOUNT_KIND[product] ||
      ids.has(account.id) ||
      typeof entry.underlyingKey !== "string" ||
      entry.underlyingKey.length < 1 ||
      entry.underlyingKey.length > 256 ||
      entry.fundingAccountId === account.id
    )
      throw new BankingError("INVALID_REFERENCE");
    ids.add(account.id);
    if (
      (input.scope === "TRACKED" && account.status === "CLOSED") ||
      (input.scope === "CLOSED" && account.status !== "CLOSED")
    )
      continue;
    const entries = groups.get(account.currency) ?? [];
    entries.push(entry);
    groups.set(account.currency, entries);
  }
  return Object.freeze(
    [...groups].map(([currency, entries]) => {
      let recorded = Money.fromMinor(currency, 0n),
        current = Money.fromMinor(currency, 0n),
        unattributed = Money.fromMinor(currency, 0n),
        complete = true,
        ownershipFull = true;
      const owners = new Map<string, Money>();
      const underlying = new Set<string>(),
        excluded: string[] = [],
        included: string[] = [],
        flags: string[] = [],
        sources = new Set<string>(),
        snapshots = new Set<string>();
      // A shared underlying identity is counted once; if observed values disagree keep the total incomplete.
      for (const entry of [...entries].sort((a, b) =>
        a.account.id.localeCompare(b.account.id),
      )) {
        const { account, selection } = entry;
        if (
          entry.fundingAccountId !== null &&
          !allIds.has(entry.fundingAccountId)
        )
          throw new BankingError("INVALID_REFERENCE");
        if (
          entry.fundingRelationship === "INCLUDED_IN_FUNDING" &&
          entry.fundingAccountId !== null
        ) {
          excluded.push(account.id);
          if (!entries.some((e) => e.account.id === entry.fundingAccountId)) {
            complete = false;
            flags.push("FUNDING_OUTSIDE_SCOPE");
          }
          continue;
        }
        if (
          entry.fundingRelationship === "UNKNOWN" &&
          (isTermProduct(entry.details.product) ||
            entry.fundingAccountId !== null)
        ) {
          excluded.push(account.id);
          complete = false;
          flags.push("FUNDING_OVERLAP_UNKNOWN");
          continue;
        }
        if (underlying.has(entry.underlyingKey)) {
          excluded.push(account.id);
          complete = false;
          flags.push("DUPLICATE_UNDERLYING_REVIEW");
          continue;
        }
        underlying.add(entry.underlyingKey);
        included.push(account.id);
        for (const id of selection.sourceIds) sources.add(id);
        for (const id of selection.snapshotIds) snapshots.add(id);
        if (selection.state !== "KNOWN" || selection.coverage !== "FULL")
          complete = false;
        if (
          selection.reportedMoney === null ||
          selection.state === "CONFLICT"
        ) {
          flags.push(selection.state);
          continue;
        }
        const amount = Money.fromDTO(selection.reportedMoney);
        if (amount.currency !== currency)
          throw new BankingError("INVALID_TERMS");
        recorded = recorded.add(amount);
        if (selection.state === "KNOWN") current = current.add(amount);
        else flags.push("STALE_RECORDED_ONLY");
        const attribution = attributeOwnership(
          account,
          amount.toDTO(),
          input.owners,
          entry.ownership,
        );
        unattributed = unattributed.add(
          Money.fromDTO(attribution.unattributed),
        );
        if (attribution.coverage !== "FULL") ownershipFull = false;
        for (const owner of attribution.owners)
          if (owner.amount !== null)
            owners.set(
              owner.ownerId,
              (owners.get(owner.ownerId) ?? Money.fromMinor(currency, 0n)).add(
                Money.fromDTO(owner.amount),
              ),
            );
      }
      return Object.freeze({
        currency,
        knownRecorded: recorded.toDTO(),
        knownCurrent: current.toDTO(),
        completeCurrent: complete ? current.toDTO() : null,
        coverage: complete
          ? "FULL"
          : included.length === 0
            ? "UNKNOWN"
            : "PARTIAL",
        accountIds: Object.freeze(included),
        excludedAccountIds: Object.freeze(excluded),
        sourceIds: Object.freeze([...sources]),
        snapshotIds: Object.freeze([...snapshots]),
        ownerAmounts: Object.freeze(
          [...owners]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([ownerId, amount]) =>
              Object.freeze({ ownerId, amount: amount.toDTO() }),
            ),
        ),
        unattributed: unattributed.toDTO(),
        ownershipCoverage: ownershipFull
          ? "FULL"
          : owners.size === 0
            ? "UNKNOWN"
            : "PARTIAL",
        flags: Object.freeze([...new Set(flags)]),
      });
    }),
  );
}
