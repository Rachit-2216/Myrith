import type { MoneyDTO } from "@myrith/finance-core";
export const BANKING_PRODUCTS = [
  "SAVINGS",
  "CURRENT",
  "SALARY",
  "OTHER_DEMAND",
  "FIXED_DEPOSIT",
  "RECURRING_DEPOSIT",
  "OTHER_TERM",
] as const;
export type BankingProduct = (typeof BANKING_PRODUCTS)[number];
export const REGULATORY_CLASSES = [
  "GENERAL",
  "NRE",
  "NRO",
  "FCNR_B",
  "RFC",
  "OTHER",
  "UNSPECIFIED",
] as const;
export type RegulatoryClass = (typeof REGULATORY_CLASSES)[number];
export type Institution = Readonly<{
  profileId: string;
  id: string;
  catalogId: string | null;
  name: string;
  country: string;
  category: "BANK" | "COOPERATIVE" | "OTHER";
  status: "ACTIVE" | "ARCHIVED";
  revision: number;
  createdAt: string;
  updatedAt: string;
}>;
export type BankingAccount = Readonly<{
  profileId: string;
  accountId: string;
  institutionId: string;
  product: BankingProduct;
  regulatory: RegulatoryClass;
  nickname: string | null;
  maskedReference: string | null;
  branch: string | null;
  ifsc: string | null;
  openedDate: string | null;
  hidden: boolean;
  favorite: boolean;
  displayOrder: number;
  freshnessDays: number;
  revision: number;
}>;
export type FundingRelationship =
  "SEPARATE" | "INCLUDED_IN_FUNDING" | "UNKNOWN";
export const DEPOSIT_STATUSES = [
  "ACTIVE",
  "MATURED",
  "RENEWED",
  "CLOSED",
  "PREMATURELY_CLOSED",
  "RESTRICTED",
  "UNKNOWN",
] as const;
export type DepositStatus = (typeof DEPOSIT_STATUSES)[number];
type DepositBase = Readonly<{
  profileId: string;
  accountId: string;
  maturityDate: string | null;
  annualRate: string | null;
  maturityAmount: MoneyDTO | null;
  accruedInterest: MoneyDTO | null;
  fundingAccountId: string | null;
  fundingRelationship: FundingRelationship;
  withdrawalNotes: string | null;
  status: DepositStatus;
  sourceId: string;
  revision: number;
}>;
export type FdTerms = DepositBase &
  Readonly<{
    principal: MoneyDTO;
    openedDate: string;
    rateType: "FIXED" | "FLOATING" | "UNKNOWN";
    payout:
      "CUMULATIVE" | "MONTHLY" | "QUARTERLY" | "MATURITY" | "OTHER" | "UNKNOWN";
    compounding:
      | "NONE"
      | "MONTHLY"
      | "QUARTERLY"
      | "HALF_YEARLY"
      | "ANNUAL"
      | "OTHER"
      | "UNKNOWN";
    renewal: "YES" | "NO" | "UNKNOWN";
    withdrawal: "ALLOWED_CONDITIONAL" | "NON_CALLABLE" | "UNKNOWN";
    partialWithdrawal: "YES" | "NO" | "UNKNOWN";
    payoutAccountId: string | null;
  }>;
export type RdTerms = DepositBase &
  Readonly<{
    installment: MoneyDTO;
    startDate: string;
    frequency: "MONTHLY" | "QUARTERLY" | "WEEKLY";
    installmentCount: number;
  }>;
export type Contribution = Readonly<{
  profileId: string;
  id: string;
  accountId: string;
  dueDate: string;
  paidDate: string | null;
  amount: MoneyDTO | null;
  status: "PAID" | "PARTIAL" | "SKIPPED" | "REVERSED" | "UNKNOWN";
  sourceId: string;
  supersedesId: string | null;
  recordedAt: string;
}>;
export type Restriction = Readonly<{
  profileId: string;
  id: string;
  accountId: string;
  kind: "HOLD" | "LIEN" | "LOCK_IN" | "OTHER";
  extent: "AMOUNT" | "FULL" | "UNKNOWN";
  amount: MoneyDTO | null;
  availability: "INCLUDED" | "ADDITIONAL" | "UNKNOWN";
  overlap: "DISJOINT" | "UNKNOWN";
  effectiveDate: string;
  releaseDate: string | null;
  sourceId: string;
  revision: number;
}>;
export type EntityReference = Readonly<{ id: string; revision: number }>;
