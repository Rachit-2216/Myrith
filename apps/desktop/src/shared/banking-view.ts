import type {
  BalanceSnapshot,
  FinancialAccount,
  FundAllocation,
  MoneyDTO,
  Owner,
  Ownership,
  SourceEvidence,
} from "@myrith/finance-core";
import type {
  Institution,
  BankingAccount,
  FdTerms,
  RdTerms,
  Contribution,
  Restriction,
} from "@myrith/banking";
import type { ScheduledInstallment } from "@myrith/banking";
export type BankingAccountView = {
  account: FinancialAccount;
  metadata: BankingAccount;
  institution: Institution;
  ownership: readonly Ownership[];
  balance: {
    amount: MoneyDTO | null;
    state: string;
    observedDate: string | null;
    sourceIds: readonly string[];
    flags: readonly string[];
  };
  available: {
    amount: MoneyDTO | null;
    state: string;
    observedDate: string | null;
  };
  liquidity: {
    unallocated: MoneyDTO | null;
    earmarked: MoneyDTO;
    available: MoneyDTO | null;
    flags: readonly string[];
  };
  fd: FdTerms | null;
  rd: RdTerms | null;
  contributed: MoneyDTO | null;
  restrictions: readonly Restriction[];
  allocations: readonly FundAllocation[];
};
export type BankingCurrencyTotal = {
  currency: MoneyDTO["currency"];
  knownAssets: MoneyDTO;
  currentAssets: MoneyDTO | null;
  knownAvailable: MoneyDTO;
  knownEarmarked: MoneyDTO;
  knownUnallocated: MoneyDTO;
  knownAccountCount: number;
  availableAccountCount: number;
  unallocatedAccountCount: number;
  unattributed: MoneyDTO;
  partial: boolean;
  flags: readonly string[];
  owners: { ownerId: string; amount: MoneyDTO | null }[];
};
export type BankingView = {
  asOf: string;
  classification: "PRIVATE_FINANCIAL" | "SYNTHETIC";
  institutions: readonly Institution[];
  owners: readonly Owner[];
  accounts: readonly BankingAccountView[];
  totals: readonly BankingCurrencyTotal[];
  history: readonly BalanceSnapshot[];
  contributions: readonly Contribution[];
  sources: readonly SourceEvidence[];
  nextCursor: string | null;
  totalAccounts: number;
  schedule: readonly ScheduledInstallment[];
  scheduleTotal: number;
  activity: readonly {
    id: string;
    operation: string;
    at: string;
    summary: string;
  }[];
  lifecycle: readonly {
    id: string;
    accountId: string;
    kind: string;
    effectiveDate: string;
    payout: MoneyDTO | null;
    destinationAccountId: string | null;
    eventId: string | null;
    sourceId: string;
    notes: string;
    recordedAt: string;
  }[];
  ledgerComparison: {
    coverage: "UNPROVEN";
    ledger: MoneyDTO | null;
    reported: MoneyDTO | null;
    difference: MoneyDTO | null;
  } | null;
};
