import { Money, type MoneyDTO } from "@myrith/finance-core";
export const businessToday = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export function moneyText(value: MoneyDTO | null | undefined) {
  if (!value) return "—";
  return Money.fromDTO(value).format(
    typeof document !== "undefined" && document.documentElement.lang === "en-US"
      ? "en-US"
      : "en-IN",
  );
}
export function majorText(value: MoneyDTO | null | undefined) {
  return value ? Money.fromDTO(value).toDecimal() : "";
}
export function labelText(value: string) {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (c) => c.toUpperCase());
}
