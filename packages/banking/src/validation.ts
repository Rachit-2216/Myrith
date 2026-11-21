import {
  assertId,
  financialDate,
  Money,
  Percentage,
  type CurrencyCode,
  type MoneyDTO,
} from "@myrith/finance-core";
import { BankingError } from "./errors";
export function integer(value: unknown, min = 0, max = 1000000): number {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < min ||
    value > max
  )
    throw new BankingError("INVALID_BANKING_RECORD");
  return value;
}
export function bool(value: unknown): boolean {
  if (typeof value !== "boolean")
    throw new BankingError("INVALID_BANKING_RECORD");
  return value;
}
export function dateOrNull(value: unknown): string | null {
  return value === null ? null : financialDate(value);
}
export function masked(value: unknown): string | null {
  if (value === null) return null;
  if (
    typeof value !== "string" ||
    !/^(?:\*{2,8}|•{2,8}|x{2,8}|X{2,8})[0-9]{1,4}$/.test(value)
  )
    throw new BankingError("INVALID_BANKING_RECORD");
  return value;
}
export function money(
  value: unknown,
  currency?: CurrencyCode,
  positive = false,
): MoneyDTO {
  const m = Money.fromDTO(value);
  if (
    (currency !== undefined && m.currency !== currency) ||
    m.minor < 0n ||
    (positive && m.minor === 0n)
  )
    throw new BankingError("INVALID_TERMS");
  return m.toDTO();
}
export function moneyOrNull(
  value: unknown,
  currency: CurrencyCode,
): MoneyDTO | null {
  return value === null ? null : money(value, currency);
}
export function annualRate(value: unknown): string | null {
  if (value === null) return null;
  if (
    typeof value !== "string" ||
    value.startsWith("-") ||
    Percentage.parse(value).value !== value ||
    Number(value) > 1000
  )
    throw new BankingError("INVALID_TERMS");
  return value;
}
export function sameId(value: unknown, expected: string): string {
  assertId(value);
  if (value !== expected) throw new BankingError("INVALID_REFERENCE");
  return value;
}
export function expectedRevision(actual: number, expected: number): void {
  integer(expected, 1);
  if (actual !== expected) throw new BankingError("REVISION_CONFLICT");
}
export function businessDateEnd(date: string): string {
  return new Date(`${financialDate(date)}T23:59:59.999+05:30`).toISOString();
}
export function plainArray(value: unknown, max: number): readonly unknown[] {
  if (
    !Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    value.length > max
  )
    throw new BankingError("INVALID_BANKING_RECORD");
  const descriptors = Object.getOwnPropertyDescriptors(value);
  if (Reflect.ownKeys(value).length !== value.length + 1)
    throw new BankingError("INVALID_BANKING_RECORD");
  for (let i = 0; i < value.length; i++) {
    const descriptor = descriptors[String(i)];
    if (
      !descriptor ||
      !Object.hasOwn(descriptor, "value") ||
      !descriptor.enumerable
    )
      throw new BankingError("INVALID_BANKING_RECORD");
  }
  return value;
}
