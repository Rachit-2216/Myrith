import type {
  Money,
  Transaction,
  WorkspaceRepository,
  WorkspaceViewModel,
} from "../types/workspace";

/** The only synthetic financial fixture layer. Amounts below are exact INR whole rupees. */
const inr = (rupees: number): Money => {
  if (!Number.isSafeInteger(rupees))
    throw new RangeError("Fixture amounts must be safe whole rupees.");
  return { currency: "INR", minorUnits: (BigInt(rupees) * 100n).toString() };
};
const transaction = (
  id: string,
  date: string,
  merchant: string,
  category: string,
  kind: Transaction["kind"],
  rupees: number,
  accountId = "account-savings",
): Transaction => ({
  id,
  date,
  merchant,
  category,
  kind,
  amount: inr(rupees),
  accountId,
});

export const demoWorkspace: WorkspaceViewModel = {
  mode: "demo",
  label: "Demonstration data · fictional Maya Rao",
  person: "Maya Rao",
  source: {
    label: "Synthetic snapshot · no providers connected",
    asOf: "2026-11-12T12:00:00Z",
    status: "current",
  },
  summary: {
    banking: inr(840000),
    investments: inr(1640000),
    investmentCost: inr(1475000),
    otherAssets: inr(250000),
    assets: inr(2730000),
    cardDues: inr(150000),
    otherLiabilities: inr(100000),
    liabilities: inr(250000),
    netWorth: inr(2480000),
  },
  accounts: [
    {
      id: "account-savings",
      name: "Everyday savings",
      kind: "savings",
      balance: inr(180000),
      description: "Fictional savings account · no account identifier",
    },
    {
      id: "account-current",
      name: "Working account",
      kind: "current",
      balance: inr(60000),
      description: "Fictional current account · no account identifier",
    },
    {
      id: "account-deposit",
      name: "Fixed deposit",
      kind: "deposit",
      balance: inr(600000),
      description: "Fictional deposit · no real interest rate",
    },
  ],
  holdings: [
    {
      id: "holding-equity-a",
      name: "Demo Meridian Industries",
      group: "Equities",
      value: inr(280000),
      cost: inr(250000),
      changePercent: 12,
    },
    {
      id: "holding-equity-b",
      name: "Demo Cedar Systems",
      group: "Equities",
      value: inr(200000),
      cost: inr(180000),
      changePercent: 11.11,
    },
    {
      id: "holding-etf-a",
      name: "Demo Broad Market ETF",
      group: "ETFs",
      value: inr(240000),
      cost: inr(210000),
      changePercent: 14.29,
    },
    {
      id: "holding-etf-b",
      name: "Demo Global ETF",
      group: "ETFs",
      value: inr(120000),
      cost: inr(115000),
      changePercent: 4.35,
    },
    {
      id: "holding-fund-a",
      name: "Demo Balanced Fund",
      group: "Mutual funds",
      value: inr(300000),
      cost: inr(270000),
      changePercent: 11.11,
    },
    {
      id: "holding-fund-b",
      name: "Demo Flex Fund",
      group: "Mutual funds",
      value: inr(160000),
      cost: inr(145000),
      changePercent: 10.34,
    },
    {
      id: "holding-debt",
      name: "Demo Short Duration Basket",
      group: "Debt",
      value: inr(240000),
      cost: inr(220000),
      changePercent: 9.09,
    },
    {
      id: "holding-metals",
      name: "Demo Gold Basket",
      group: "Metals",
      value: inr(100000),
      cost: inr(85000),
      changePercent: 17.65,
    },
  ],
  spending: {
    month: "2026-10",
    purchases: inr(45800),
    refunds: inr(3000),
    net: inr(42800),
    budget: inr(50000),
  },
  spendingCategories: [
    {
      id: "category-food",
      name: "Food",
      purchases: inr(14300),
      refunds: inr(2000),
      net: inr(12300),
      budget: inr(15000),
    },
    {
      id: "category-transport",
      name: "Transport",
      purchases: inr(6000),
      refunds: inr(0),
      net: inr(6000),
      budget: inr(7000),
    },
    {
      id: "category-housing",
      name: "Housing",
      purchases: inr(18000),
      refunds: inr(0),
      net: inr(18000),
      budget: inr(18000),
    },
    {
      id: "category-shopping",
      name: "Shopping",
      purchases: inr(5500),
      refunds: inr(1000),
      net: inr(4500),
      budget: inr(7000),
    },
    {
      id: "category-subscriptions",
      name: "Subscriptions",
      purchases: inr(2000),
      refunds: inr(0),
      net: inr(2000),
      budget: inr(3000),
    },
  ],
  transactions: [
    transaction(
      "tx-food-1",
      "2026-10-03",
      "Demo neighbourhood grocer",
      "Food",
      "purchase",
      6000,
    ),
    transaction(
      "tx-food-2",
      "2026-10-12",
      "Demo pantry",
      "Food",
      "purchase",
      4800,
    ),
    transaction(
      "tx-food-3",
      "2026-10-21",
      "Demo cafe visits",
      "Food",
      "purchase",
      3500,
    ),
    transaction(
      "tx-transport-1",
      "2026-10-05",
      "Demo metro pass",
      "Transport",
      "purchase",
      3000,
    ),
    transaction(
      "tx-transport-2",
      "2026-10-14",
      "Demo city rides",
      "Transport",
      "purchase",
      1200,
    ),
    transaction(
      "tx-transport-3",
      "2026-10-24",
      "Demo fuel stop",
      "Transport",
      "purchase",
      1800,
    ),
    transaction(
      "tx-housing",
      "2026-10-01",
      "Demo monthly rent",
      "Housing",
      "purchase",
      18000,
    ),
    transaction(
      "tx-shopping-1",
      "2026-10-09",
      "Demo home shop",
      "Shopping",
      "purchase",
      3500,
    ),
    transaction(
      "tx-shopping-2",
      "2026-10-16",
      "Demo book shop",
      "Shopping",
      "purchase",
      2000,
    ),
    transaction(
      "tx-subscription-1",
      "2026-10-02",
      "Demo creative subscription",
      "Subscriptions",
      "purchase",
      1400,
    ),
    transaction(
      "tx-subscription-2",
      "2026-10-18",
      "Demo reading subscription",
      "Subscriptions",
      "purchase",
      600,
    ),
    transaction(
      "tx-refund-food",
      "2026-10-25",
      "Demo pantry refund",
      "Food",
      "refund",
      2000,
    ),
    transaction(
      "tx-refund-shopping",
      "2026-10-27",
      "Demo home shop refund",
      "Shopping",
      "refund",
      1000,
    ),
    transaction(
      "tx-transfer",
      "2026-10-10",
      "Transfer between demo accounts",
      "Transfer",
      "transfer",
      25000,
    ),
    transaction(
      "tx-card-repayment",
      "2026-10-20",
      "Demo card repayment",
      "Card repayment",
      "card-repayment",
      84000,
    ),
    transaction(
      "tx-income",
      "2026-10-28",
      "Fictional salary credit",
      "Income",
      "income",
      90000,
    ),
  ],
  cards: [
    {
      id: "card-infinia",
      name: "HDFC INFINIA",
      due: inr(84000),
      dueDate: "2026-11-20",
      points: 32000,
      description:
        "Fictional balance and points. Product name only; benefits and rates are unverified.",
    },
    {
      id: "card-atlas",
      name: "Axis ATLAS",
      due: inr(36000),
      dueDate: "2026-11-24",
      points: 18000,
      description: "Fictional balance and points. No live issuer connection.",
    },
    {
      id: "card-amex",
      name: "American Express Platinum Travel",
      due: inr(30000),
      dueDate: "2026-11-27",
      points: 24000,
      description: "Fictional balance and points. No real reward valuation.",
    },
  ],
  rewardPartners: [
    {
      id: "partner-air",
      name: "DemoAir",
      numerator: 2,
      denominator: 1,
      note: "Hypothetical 1:2 points illustration; fictional partner, not verified issuer terms.",
    },
    {
      id: "partner-stay",
      name: "DemoStay",
      numerator: 2,
      denominator: 1,
      note: "Hypothetical 1:2 points illustration; fictional partner, no cash valuation.",
    },
  ],
  trips: [
    {
      id: "trip-kyoto",
      name: "Kyoto",
      date: "2027-04-12",
      budget: inr(300000),
      paid: inr(120000),
      committed: inr(80000),
      unallocated: inr(100000),
      bookings: [
        {
          id: "booking-kyoto-flight",
          label: "Demo flight reservation",
          status: "paid",
          amount: inr(80000),
          date: "2027-04-12",
        },
        {
          id: "booking-kyoto-hotel-deposit",
          label: "Demo hotel deposit",
          status: "paid",
          amount: inr(40000),
          date: "2027-04-12",
        },
        {
          id: "booking-kyoto-hotel-balance",
          label: "Demo hotel balance",
          status: "committed",
          amount: inr(60000),
          date: "2027-04-19",
        },
        {
          id: "booking-kyoto-rail",
          label: "Demo rail plan",
          status: "committed",
          amount: inr(20000),
          date: "2027-04-13",
        },
      ],
    },
    {
      id: "trip-spiti",
      name: "Spiti",
      date: "2027-06-08",
      budget: inr(60000),
      paid: inr(15000),
      committed: inr(20000),
      unallocated: inr(25000),
      bookings: [
        {
          id: "booking-spiti-stay",
          label: "Demo stay deposit",
          status: "paid",
          amount: inr(15000),
          date: "2027-06-08",
        },
        {
          id: "booking-spiti-transport",
          label: "Demo road transfer",
          status: "committed",
          amount: inr(20000),
          date: "2027-06-08",
        },
      ],
    },
  ],
  goals: [
    {
      id: "goal-buffer",
      name: "Freedom buffer",
      target: inr(500000),
      saved: inr(320000),
      targetDate: "2027-12-01",
    },
  ],
  investmentHistory: [
    { date: "2026-06-30", value: inr(1420000) },
    { date: "2026-07-31", value: inr(1440000) },
    { date: "2026-08-31", value: inr(1500000) },
    { date: "2026-09-30", value: inr(1530000) },
    { date: "2026-10-31", value: inr(1600000) },
    { date: "2026-11-12", value: inr(1640000) },
  ],
  netWorthHistory: [
    { date: "2026-06-30", value: inr(2180000) },
    { date: "2026-07-31", value: inr(2230000) },
    { date: "2026-08-31", value: inr(2300000) },
    { date: "2026-09-30", value: inr(2360000) },
    { date: "2026-10-31", value: inr(2420000) },
    { date: "2026-11-12", value: inr(2480000) },
  ],
  market: [
    {
      id: "market-broad",
      name: "Demo Broad Market",
      value: "12,480.00",
      changePercent: 0.64,
      note: "Fictional index · not a quote or recommendation",
    },
    {
      id: "market-global",
      name: "Demo Global Basket",
      value: "8,260.00",
      changePercent: -0.28,
      note: "Fictional index · no live market feed",
    },
    {
      id: "market-metals",
      name: "Demo Metals Index",
      value: "2,140.00",
      changePercent: 0.42,
      note: "Fictional index · illustrative only",
    },
  ],
  articles: [
    {
      id: "article-allocation",
      title: "Reading an allocation drift",
      category: "Demo learning note",
      summary:
        "A fictional example of how a portfolio mix can move over time. Review real holdings before acting.",
      date: "2026-11-12",
    },
    {
      id: "article-cashflow",
      title: "Purchases, refunds and transfers",
      category: "Demo learning note",
      summary:
        "Why a transfer or card repayment should not count as a second purchase in a spending view.",
      date: "2026-11-10",
    },
    {
      id: "article-travel",
      title: "Separate paid bookings from commitments",
      category: "Demo learning note",
      summary:
        "A planning example that leaves unpaid reservations visible beside cash already spent.",
      date: "2026-11-08",
    },
  ],
  household: {
    shared: inr(40000),
    goalTarget: inr(100000),
    members: [
      { id: "member-maya", name: "Maya Rao", allocation: inr(20000) },
      { id: "member-neel", name: "Neel Rao", allocation: inr(20000) },
    ],
  },
};

/** Each read returns a fresh snapshot: demo UI edits cannot mutate the fixture source. */
export const demoRepository: WorkspaceRepository = {
  read: async () => structuredClone(demoWorkspace),
};
export const demoAccounts = demoWorkspace.accounts;
export const demoHoldings = demoWorkspace.holdings;
export const demoTransactions = demoWorkspace.transactions;
export const demoCards = demoWorkspace.cards;
export const demoTrips = demoWorkspace.trips;
export const demoGoals = demoWorkspace.goals;

/** Repeated synthetic rows for development table profiling; never an aggregate financial dataset. */
export function createDemoTableSample(count: 100 | 1000) {
  return Array.from({ length: count }, (_, index) => ({
    ...demoWorkspace.accounts[index % demoWorkspace.accounts.length]!,
    id: `sample-${index + 1}`,
    name: `Synthetic record ${index + 1}`,
    description: "Repeated demonstration row for rendering checks only",
  }));
}
