export const site = {
  origin: "https://myrith.vercel.app",
  name: "MYRITH",
  tagline: "Wisdom in every number.",
  pronunciation: "MEER-ith",
  repository: "https://github.com/Rachit-2216/Myrith",
  repositoryPrivate: true,
  description:
    "Your financial life, connected. A personal finance workspace for accounts, monthly spending, investments, rewards and plans, with optional intelligence from Tywin.",
};
export const release: import("../lib/demo-math").ReleaseState = {
  available: false,
  verified: false,
  version: null,
  assets: [],
};
export const features = [
  {
    id: "home",
    eyebrow: "Home",
    name: "The whole picture.",
    description:
      "Assets, liabilities and net worth, with dated sources behind the numbers. Explore the connections without losing the detail.",
  },
  {
    id: "banking",
    eyebrow: "Banking",
    name: "Every account, accounted for.",
    description:
      "Savings, deposits, liquidity and ownership in one place. Source dates make the difference between a balance and an assumption clear.",
  },
  {
    id: "spending",
    eyebrow: "Spending",
    name: "A month, understood.",
    description:
      "Monthly bank and card statements come together inside Spending. Reconcile repayments, transfers and duplicates before exploring the month.",
  },
  {
    id: "investments",
    eyebrow: "Investments",
    name: "Know what you own.",
    description:
      "Reconciled holdings, allocation and historical values across independent sources. Your actual position stays separate from future scenarios.",
  },
  {
    id: "rewards",
    eyebrow: "Cards & Rewards",
    name: "Give every point context.",
    description:
      "Real card programmes, reward currencies and dated issuer rules. Compare eligible travel value with cashback, while keeping caps and conditions visible.",
  },
  {
    id: "trips",
    eyebrow: "Trips & Goals",
    name: "A place for the plans ahead.",
    description:
      "Saved trips, budgets, bookings and linked payments. Paid and committed amounts remain distinct, so you can see what is still unallocated.",
  },
  {
    id: "wealth-lab",
    eyebrow: "Wealth Lab",
    name: "Room for what if.",
    description:
      "Explore hypothetical growth, contributions, debt and allocation assumptions. Future scenarios have their own space, away from recorded finances.",
  },
  {
    id: "tywin",
    eyebrow: "Tywin",
    name: "An answer you can retrace.",
    description:
      "Optional intelligence across permitted records. Inspect the tools and evidence behind an answer, and approve proposed record changes yourself.",
  },
  {
    id: "research",
    eyebrow: "Market Intelligence",
    name: "Follow the source.",
    description:
      "Watchlists, filings and financial research with citations. Keep evidence, interpretation and personal notes distinct.",
  },
  {
    id: "household",
    eyebrow: "Household",
    name: "Shared by choice.",
    description:
      "Individual and joint ownership with explicit visibility. A coherent household picture starts with knowing who owns and can see each record.",
  },
  {
    id: "reports",
    eyebrow: "Reports",
    name: "A record you can retrace.",
    description:
      "Current and historical views that carry source dates, coverage and calculation context. Reports use the same underlying financial records.",
  },
  {
    id: "connections",
    eyebrow: "Connections & Settings",
    name: "Your workspace, your terms.",
    description:
      "Manage authorized provider routes, optional intelligence, storage, backup and recovery. Choose a clear purpose and scope for each connection.",
  },
];
