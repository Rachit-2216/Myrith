import {
  assertFields,
  assertId,
  enumValue,
  nullableId,
  safeText,
  utcInstant,
} from "@myrith/finance-core";
import { BankingError } from "./errors";
import type { Institution } from "./models";
import { integer } from "./validation";
/** Offline names only. Inclusion conveys no connectivity, product or eligibility claim. */
export const INSTITUTION_CATALOG = Object.freeze(
  [
    ["hdfc", "HDFC Bank"],
    ["icici", "ICICI Bank"],
    ["axis", "Axis Bank"],
    ["sbi", "State Bank of India"],
    ["kotak", "Kotak Mahindra Bank"],
    ["indusind", "IndusInd Bank"],
    ["idfc-first", "IDFC FIRST Bank"],
    ["federal", "Federal Bank"],
    ["bob", "Bank of Baroda"],
    ["pnb", "Punjab National Bank"],
  ].map(([id, name]) =>
    Object.freeze({
      id: id!,
      name: name!,
      country: "IN",
      category: "BANK" as const,
    }),
  ),
);
export const INSTITUTION_CATALOG_VERSION = "2026-11-16";
export function institutionInitials(name: string): string {
  return safeText(name, 120)
    .trim()
    .split(/\s+/u)
    .slice(0, 2)
    .map((part) => Array.from(part)[0]!)
    .join("")
    .toLocaleUpperCase("en-IN");
}
export function validateInstitution(value: unknown): Institution {
  assertFields(value, [
    "profileId",
    "id",
    "catalogId",
    "name",
    "country",
    "category",
    "status",
    "revision",
    "createdAt",
    "updatedAt",
  ]);
  assertId(value.profileId);
  assertId(value.id);
  const catalogId = nullableId(value.catalogId);
  if (
    catalogId !== null &&
    !INSTITUTION_CATALOG.some((x) => x.id === catalogId)
  )
    throw new BankingError("INVALID_REFERENCE");
  const country = safeText(value.country, 2);
  if (!/^[A-Z]{2}$/.test(country))
    throw new BankingError("INVALID_BANKING_RECORD");
  const createdAt = utcInstant(value.createdAt),
    updatedAt = utcInstant(value.updatedAt);
  if (updatedAt < createdAt) throw new BankingError("INVALID_BANKING_RECORD");
  return Object.freeze({
    profileId: value.profileId,
    id: value.id,
    catalogId,
    name: safeText(value.name, 120),
    country,
    category: enumValue(value.category, ["BANK", "COOPERATIVE", "OTHER"]),
    status: enumValue(value.status, ["ACTIVE", "ARCHIVED"]),
    revision: integer(value.revision, 1),
    createdAt,
    updatedAt,
  });
}
