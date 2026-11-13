// Website-only synthetic illustrations. Not the future authoritative finance engine.
export const allocation = [
  { name: "Equity", percent: 45, color: "#8fae9c", value: 738000 },
  { name: "Debt", percent: 25, color: "#edf1ed", value: 410000 },
  { name: "Cash", percent: 20, color: "#e79a94", value: 328000 },
  { name: "Gold", percent: 10, color: "#346e5e", value: 164000 },
];
export function transferPoints(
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
    throw new RangeError("Invalid illustrative transfer input");
  const received = (BigInt(points) * BigInt(numerator)) / BigInt(denominator);
  if (received > BigInt(Number.MAX_SAFE_INTEGER))
    throw new RangeError("Transfer too large");
  return Number(received);
}
export const trip = { budget: 300000, paid: 85000, committed: 40000 };
export const balances = {
  banking: 840000,
  investments: 1640000,
  other: 250000,
  liabilities: 250000,
};
export const spending = [
  { name: "Travel", amount: 12400 },
  { name: "Food & dining", amount: 9650 },
  { name: "Shopping", amount: 8300 },
  { name: "Home & bills", amount: 12500 },
];
export const monthlySpend = spending.reduce((sum, row) => sum + row.amount, 0);
// INFINIA SmartBuy flights/hotels: integer points, INR booking in paise.
// The illustrative route excludes fees; issuer conditions apply.
export function travelRedemption(points: number, bookingPaise: number) {
  if (
    ![points, bookingPaise].every(Number.isSafeInteger) ||
    points < 0 ||
    bookingPaise < 0 ||
    points > 150000
  )
    throw new RangeError("Invalid redemption input");
  const capPaise = (BigInt(bookingPaise) * 70n) / 100n;
  const usable = Math.min(points, Number(capPaise / 100n));
  return {
    usedPoints: usable,
    remainingPoints: points - usable,
    valuePaise: usable * 100,
    payablePaise: bookingPaise - usable * 100,
    cashbackEligible: points >= 1665,
    cashbackPaise: points >= 1665 ? Math.min(points, 50000) * 30 : 0,
  };
}
export const history = [
  { month: "May", value: 1420000 },
  { month: "Jun", value: 1480000 },
  { month: "Jul", value: 1460000 },
  { month: "Aug", value: 1530000 },
  { month: "Sep", value: 1580000 },
  { month: "Oct", value: 1640000 },
];
export const formatINR = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
export function hypotheticalValue(
  principal: number,
  rate: number,
  years: number,
) {
  if (
    !Number.isFinite(principal) ||
    principal < 0 ||
    !Number.isFinite(rate) ||
    rate <= -1 ||
    !Number.isInteger(years) ||
    years < 0 ||
    years > 40
  )
    throw new RangeError("Invalid hypothetical assumptions");
  return Math.round(principal * Math.pow(1 + rate, years));
}
export type ReleaseState = {
  available: boolean;
  verified: boolean;
  version: string | null;
  assets: readonly { url: string }[];
};
export function canDownload(state: ReleaseState) {
  return (
    state.available &&
    state.verified &&
    !!state.version &&
    state.assets.some((a) =>
      /^https:\/\/github\.com\/Rachit-2216\/Myrith\/releases\/download\//.test(
        a.url,
      ),
    )
  );
}
