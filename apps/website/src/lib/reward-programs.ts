export const issuerForm =
  "https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/pdf/forms-centre/credit-cards/Rewards%20Redemption%20Form.pdf";
export type RewardRoute = {
  name: string;
  unit: string;
  numerator: number;
  denominator: number;
  source: string;
  note: string;
};
export type RewardCard = {
  id: string;
  name: string;
  issuer: string;
  currency: string;
  balance: number;
  tone: string;
  product: string;
  terms: string;
  travel?: {
    valuePaise: number;
    cashbackPaise: number;
    cashbackMinimum: number;
    monthlyLimit: number;
  };
  routes: readonly RewardRoute[];
};
const infiniaTerms =
  "https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/personal-banking/discover-products/cards/credit-cards/infinia-credit-card/rewards-points-program-terms-and-conditions.pdf";
const axisTerms =
  "https://www.axis.bank.in/docs/default-source/default-document-library/credit-cards/terms-and-conditions-of-features-of-axis-bank-atlas-credit-card.pdf";
const amexTerms =
  "https://www.americanexpress.com/content/dam/amex/en-in/benefits/MarriottTnCs1.pdf";
export const rewardCards: readonly RewardCard[] = [
  {
    id: "infinia",
    name: "INFINIA Metal",
    issuer: "HDFC Bank",
    currency: "Reward Points",
    balance: 18000,
    tone: "graphite",
    product: "https://www.hdfc.bank.in/credit-cards/infinia-credit-card",
    terms: infiniaTerms,
    travel: {
      valuePaise: 100,
      cashbackPaise: 30,
      cashbackMinimum: 1665,
      monthlyLimit: 150000,
    },
    routes: [
      {
        name: "KrisFlyer",
        unit: "KrisFlyer miles",
        numerator: 1,
        denominator: 1,
        source: issuerForm,
        note: "Issuer redemption form. Eligibility, minimums, fees and monthly caps apply.",
      },
      {
        name: "Accor Live Limitless",
        unit: "ALL Reward points",
        numerator: 1,
        denominator: 2,
        source: infiniaTerms,
        note: "Issuer rule effective 15 January 2024: 2 Reward Points to 1 loyalty point. Check current issuer conditions.",
      },
    ],
  },
  {
    id: "atlas",
    name: "ATLAS",
    issuer: "Axis Bank",
    currency: "EDGE Miles",
    balance: 12000,
    tone: "jade",
    product:
      "https://www.axis.bank.in/cards/credit-card/axis-bank-atlas-credit-card",
    terms: axisTerms,
    routes: [
      {
        name: "KrisFlyer",
        unit: "KrisFlyer miles",
        numerator: 2,
        denominator: 1,
        source: axisTerms,
        note: "ATLAS issuer terms: 1 EDGE Mile to 2 partner miles. Partner eligibility, group caps and fees apply. EDGE Miles are distinct from EDGE REWARD Points.",
      },
    ],
  },
  {
    id: "amex",
    name: "Platinum Travel",
    issuer: "American Express",
    currency: "Membership Rewards points",
    balance: 24000,
    tone: "coral",
    product:
      "https://www.americanexpress.com/in/credit-cards/platinum-travel-credit-card/",
    terms: amexTerms,
    routes: [
      {
        name: "Marriott Bonvoy",
        unit: "Marriott Bonvoy points",
        numerator: 1,
        denominator: 1,
        source: amexTerms,
        note: "Base-ratio illustration from Amex India published 2025 terms. The expired promotional bonus is excluded. Recheck current account eligibility, minimums and terms before a real redemption.",
      },
    ],
  },
];
export function cardRedemption(
  card: RewardCard,
  points: number,
  bookingPaise: number,
) {
  const rule = card.travel;
  if (
    !rule ||
    ![points, bookingPaise].every(Number.isSafeInteger) ||
    points < 0 ||
    bookingPaise < 0 ||
    points > card.balance ||
    points > rule.monthlyLimit
  )
    throw new RangeError("Invalid reward comparison");
  const cap = (BigInt(bookingPaise) * 70n) / 100n;
  const usedPoints = Math.min(points, Number(cap / BigInt(rule.valuePaise)));
  return {
    usedPoints,
    remainingPoints: points - usedPoints,
    valuePaise: usedPoints * rule.valuePaise,
    payablePaise: bookingPaise - usedPoints * rule.valuePaise,
    cashbackEligible: points >= rule.cashbackMinimum,
    cashbackPaise:
      points >= rule.cashbackMinimum
        ? Math.min(points, 50000) * rule.cashbackPaise
        : 0,
  };
}
export function convertedPoints(
  points: number,
  numerator: number,
  denominator: number,
) {
  if (
    ![points, numerator, denominator].every(Number.isSafeInteger) ||
    points < 0 ||
    numerator < 1 ||
    denominator < 1
  )
    throw new RangeError("Invalid points conversion");
  const result = (BigInt(points) * BigInt(numerator)) / BigInt(denominator);
  if (result > BigInt(Number.MAX_SAFE_INTEGER))
    throw new RangeError("Points conversion is too large");
  return Number(result);
}
