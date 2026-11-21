import {
  selectBalanceSnapshot,
  SOURCE_TYPES,
  scoped,
  type FinancialAccount,
  type BalanceSnapshot,
  type SourceEvidence,
  type ObservationSelection,
} from "@myrith/finance-core";
import type { BankingAccount } from "./models";
import { BankingError } from "./errors";
import { businessDateEnd, integer } from "./validation";
/** Preserve core ranking/lineage and date-only observations, evaluating the entire financial date. */
export function selectBankingBalance(
  account: FinancialAccount,
  details: BankingAccount,
  snapshots: readonly BalanceSnapshot[],
  sources: readonly SourceEvidence[],
  asOf: string,
  balanceType: "CURRENT_REPORTED" | "AVAILABLE" | "BOOK" = "CURRENT_REPORTED",
): ObservationSelection {
  scoped(account.profileId, details.profileId);
  if (account.id !== details.accountId)
    throw new BankingError("INVALID_REFERENCE");
  integer(details.freshnessDays, 0, 3650);
  return selectBalanceSnapshot(account, snapshots, sources, {
    asOf: businessDateEnd(asOf),
    staleAfterMs: (details.freshnessDays + 1) * 86400000 - 1,
    balanceType,
    sourcePriority: SOURCE_TYPES,
    verification: ["USER_CONFIRMED", "SOURCE_VERIFIED"],
  });
}
