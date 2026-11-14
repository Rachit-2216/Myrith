/** Presentation contracts. Future vault repositories can supply these without changing UI arithmetic. */
export const currencies = ["INR", "USD", "EUR", "GBP", "JPY"] as const;
export type Currency = (typeof currencies)[number];
export interface Money {
  readonly currency: Currency;
  readonly minorUnits: string;
}
export type ValueStatus = "current" | "stale" | "unknown";
export interface SourceStamp {
  readonly label: string;
  readonly asOf: string;
  readonly status: ValueStatus;
}
export interface Account {
  readonly id: string;
  readonly name: string;
  readonly kind: "savings" | "current" | "deposit";
  readonly balance: Money;
  readonly description: string;
}
export interface Holding {
  readonly id: string;
  readonly name: string;
  readonly group: "Equities" | "ETFs" | "Mutual funds" | "Debt" | "Metals";
  readonly value: Money;
  readonly cost: Money;
  readonly changePercent: number;
}
export interface Transaction {
  readonly id: string;
  readonly date: string;
  readonly merchant: string;
  readonly category: string;
  readonly kind:
    "purchase" | "refund" | "transfer" | "card-repayment" | "income";
  readonly amount: Money;
  readonly accountId: string;
}
export interface SpendingCategory {
  readonly id: string;
  readonly name: string;
  readonly purchases: Money;
  readonly refunds: Money;
  readonly net: Money;
  readonly budget: Money;
}
export interface Card {
  readonly id: string;
  readonly name: string;
  readonly due: Money;
  readonly dueDate: string;
  readonly points: number;
  readonly description: string;
}
export interface Booking {
  readonly id: string;
  readonly label: string;
  readonly status: "paid" | "committed";
  readonly amount: Money;
  readonly date: string;
}
export interface Trip {
  readonly id: string;
  readonly name: string;
  readonly date: string;
  readonly budget: Money;
  readonly paid: Money;
  readonly committed: Money;
  readonly unallocated: Money;
  readonly bookings: readonly Booking[];
}
export interface Goal {
  readonly id: string;
  readonly name: string;
  readonly target: Money;
  readonly saved: Money;
  readonly targetDate: string;
}
export interface HistoryPoint {
  readonly date: string;
  readonly value: Money;
}
export interface MarketItem {
  readonly id: string;
  readonly name: string;
  readonly value: string;
  readonly changePercent: number;
  readonly note: string;
}
export interface Article {
  readonly id: string;
  readonly title: string;
  readonly category: string;
  readonly summary: string;
  readonly date: string;
}
export interface HouseholdMember {
  readonly id: string;
  readonly name: string;
  readonly allocation: Money;
}
export interface WorkspaceSummary {
  readonly banking: Money;
  readonly investments: Money;
  readonly investmentCost: Money;
  readonly otherAssets: Money;
  readonly assets: Money;
  readonly cardDues: Money;
  readonly otherLiabilities: Money;
  readonly liabilities: Money;
  readonly netWorth: Money;
}
export interface WorkspaceViewModel {
  readonly mode: "demo" | "empty";
  readonly label: string;
  readonly person: string;
  readonly source: SourceStamp;
  readonly summary: WorkspaceSummary;
  readonly accounts: readonly Account[];
  readonly holdings: readonly Holding[];
  readonly transactions: readonly Transaction[];
  readonly spendingCategories: readonly SpendingCategory[];
  readonly spending: {
    readonly month: string;
    readonly purchases: Money;
    readonly refunds: Money;
    readonly net: Money;
    readonly budget: Money;
  };
  readonly cards: readonly Card[];
  readonly trips: readonly Trip[];
  readonly goals: readonly Goal[];
  readonly investmentHistory: readonly HistoryPoint[];
  readonly netWorthHistory: readonly HistoryPoint[];
  readonly market: readonly MarketItem[];
  readonly articles: readonly Article[];
  readonly household: {
    readonly shared: Money;
    readonly goalTarget: Money;
    readonly members: readonly HouseholdMember[];
  };
  readonly rewardPartners: readonly {
    readonly id: string;
    readonly name: string;
    readonly numerator: number;
    readonly denominator: number;
    readonly note: string;
  }[];
}
/** An in-memory adapter seam, not a financial persistence API. */
export interface WorkspaceRepository {
  read(): Promise<WorkspaceViewModel>;
}
