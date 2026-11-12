// Website-only synthetic illustrations. Not the future authoritative finance engine.
export const allocation = [
  { name: "Equity", percent: 45, color: "#d8ba7e", value: 738000 },
  { name: "Debt", percent: 25, color: "#83aa99", value: 410000 },
  { name: "Cash", percent: 20, color: "#b1c6cb", value: 328000 },
  { name: "Gold", percent: 10, color: "#8b806a", value: 164000 },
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
