export type FeatureStatus =
  | "Planned"
  | "In development"
  | "Preview"
  | "Implemented"
  | "Verified"
  | "Released";
export type Media = {
  type: "concept" | "screenshot" | "video" | "interactive";
  src?: string;
  poster?: string;
  caption: string;
  alt: string;
};
export const site = {
  origin: "https://myrith.vercel.app",
  name: "MYRITH",
  tagline: "Wisdom in every number.",
  pronunciation: "MEER-ith",
  repository: "https://github.com/Rachit-2216/Myrith",
  repositoryPrivate: true,
  description:
    "A clearer view of your financial world. MYRITH is a local-first desktop finance workspace in development, with optional intelligence from Tywin.",
};
export const release: import("../lib/demo-math").ReleaseState = {
  available: false,
  verified: false,
  version: null,
  assets: [],
};
export const platforms = [
  {
    name: "Windows",
    architecture: "x64",
    status: "First planned release",
    available: false,
  },
  {
    name: "macOS",
    architecture: "Not announced",
    status: "Future platform · not released",
    available: false,
  },
  {
    name: "Linux",
    architecture: "Not announced",
    status: "Future platform · not released",
    available: false,
  },
];
export const features: {
  id: string;
  name: string;
  eyebrow: string;
  description: string;
  status: FeatureStatus;
  media: Media;
}[] = [
  {
    id: "home",
    name: "The whole picture.",
    eyebrow: "Home",
    description:
      "A source-aware view of assets, liabilities and last-confirmed net worth. Every number with a way back to its evidence.",
    status: "Planned",
    media: {
      type: "interactive",
      caption: "Home concept · synthetic data",
      alt: "Illustrative financial overview",
    },
  },
  {
    id: "banking",
    name: "Every account, accounted for.",
    eyebrow: "Banking",
    description:
      "Multiple accounts, deposits and liquidity, organized by owner. Clear source dates instead of an illusion of live balances.",
    status: "Planned",
    media: {
      type: "concept",
      caption: "Banking concept",
      alt: "Account and source-date illustration",
    },
  },
  {
    id: "spending",
    name: "A month. Made sense of.",
    eyebrow: "Spending",
    description:
      "Import monthly bank and card statements inside Spending. Review categories, repayments and transfers without logging every daily purchase.",
    status: "Planned",
    media: {
      type: "interactive",
      caption: "Spending concept · synthetic statements",
      alt: "Monthly Spending review workflow",
    },
  },
  {
    id: "investments",
    name: "See what you actually own.",
    eyebrow: "Investments",
    description:
      "Independent portfolio sources, reconciled holdings and historical performance. One actual position, even when two providers report it.",
    status: "Planned",
    media: {
      type: "interactive",
      caption: "Portfolio concept · illustrative history",
      alt: "Synthetic asset allocation and historical values",
    },
  },
  {
    id: "rewards",
    name: "More meaning in every point.",
    eyebrow: "Cards & Rewards",
    description:
      "Issuer-aware benefits, pooled reward wallets and dated transfer rules. Distinguish points received from a redemption’s actual value.",
    status: "Planned",
    media: {
      type: "interactive",
      caption: "Fictional rewards program · illustrative rules",
      alt: "Original fictional card and point transfer diagram",
    },
  },
  {
    id: "trips",
    name: "Plans with a place to live.",
    eyebrow: "Trips & Goals",
    description:
      "Save multiple trips, budgets and bookings. See what is paid, what is committed and what is still available.",
    status: "Planned",
    media: {
      type: "interactive",
      caption: "Trip concept · synthetic bookings",
      alt: "Illustrative Japan trip budget",
    },
  },
  {
    id: "wealth-lab",
    name: "Room for what if.",
    eyebrow: "Wealth Lab",
    description:
      "Explore hypothetical compound growth, SIPs, debt and allocation scenarios. Keep every projection separate from actual finances.",
    status: "Planned",
    media: {
      type: "interactive",
      caption: "Hypothetical illustration · not a forecast",
      alt: "Hypothetical compound growth scenario",
    },
  },
  {
    id: "tywin",
    name: "Intelligence with context.",
    eyebrow: "Tywin",
    description:
      "An optional assistant designed to use permitted financial tools, cite its sources and propose changes for your approval.",
    status: "Planned",
    media: {
      type: "interactive",
      caption: "Scripted Tywin concept · no live AI",
      alt: "Synthetic tool results and action approval",
    },
  },
  {
    id: "research",
    name: "Follow the source.",
    eyebrow: "Market Intelligence",
    description:
      "Watchlists, filings and permitted financial research with citations. Opinions remain distinct from evidence.",
    status: "Planned",
    media: {
      type: "concept",
      caption: "Research concept",
      alt: "Cited research illustration",
    },
  },
  {
    id: "household",
    name: "Shared by choice.",
    eyebrow: "Household",
    description:
      "Individual and joint ownership with explicit permissions. Local household records first; no cross-device sync promise.",
    status: "Planned",
    media: {
      type: "concept",
      caption: "Household concept",
      alt: "Explicit account visibility and ownership",
    },
  },
  {
    id: "reports",
    name: "A record you can retrace.",
    eyebrow: "Reports",
    description:
      "Current and historical reports that inherit source dates, coverage and calculation methods. No hidden second set of numbers.",
    status: "Planned",
    media: {
      type: "concept",
      caption: "Reports concept",
      alt: "Source-aware financial report",
    },
  },
  {
    id: "connections",
    name: "Connect with permission.",
    eyebrow: "Connections & Settings",
    description:
      "Official, capability-checked provider routes, optional models, local storage controls and recovery. Support is conditional until tested.",
    status: "Planned",
    media: {
      type: "concept",
      caption: "Connection architecture concept",
      alt: "Read-only authorized connector architecture",
    },
  },
];
export const integrations = ["Zerodha", "Groww", "INDmoney", "Upstox"].map(
  (name) => ({ name, status: "Under evaluation", enabled: false }),
);
export const changelog = [
  {
    date: "12 November 2026",
    kind: "Website update",
    title: "The first look at MYRITH.",
    description:
      "Original website, interactive synthetic concept previews and a public explanation of the desktop product being developed.",
  },
];
export const faqs = [
  [
    "Can I download MYRITH?",
    "Not yet. The desktop application is in development. Windows x64 is the first planned release; verified installers will be linked here when available.",
  ],
  [
    "Is this website the finance application?",
    "This is the public product presentation. Every financial interaction here uses synthetic examples in your browser. There are no financial uploads, account connections or live AI calls on this site.",
  ],
  [
    "Will I have to log every purchase?",
    "No. The planned workflow is to import monthly bank or card PDF, CSV or XLSX statements inside the desktop Spending tab, then review the results. Supported formats will be published after testing.",
  ],
  [
    "Does local-first mean everything stays offline?",
    "Core financial records are designed to live in your local vault. Authorized financial connections and optional cloud AI require external processing. Their data access will be explicit and permission-controlled.",
  ],
  [
    "Do I need an AI subscription?",
    "No. The planned financial application will work without Tywin. Optional providers and supported local models will be configured separately.",
  ],
];
