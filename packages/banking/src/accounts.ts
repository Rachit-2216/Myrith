import {
  assertFields,
  assertId,
  createFinancialAccount,
  enumValue,
  nullableText,
  scoped,
  utcInstant,
  type FinancialAccount,
  type FinancialAccountKind,
} from "@myrith/finance-core";
import { BankingError } from "./errors";
import { validateInstitution } from "./catalog";
import {
  BANKING_PRODUCTS,
  REGULATORY_CLASSES,
  type BankingAccount,
  type BankingProduct,
  type Institution,
} from "./models";
import { bool, dateOrNull, integer, masked, sameId } from "./validation";
export const CORE_ACCOUNT_KIND: Readonly<
  Record<BankingProduct, FinancialAccountKind>
> = Object.freeze({
  SAVINGS: "SAVINGS",
  CURRENT: "CURRENT",
  SALARY: "SAVINGS",
  OTHER_DEMAND: "SAVINGS",
  FIXED_DEPOSIT: "FIXED_DEPOSIT",
  RECURRING_DEPOSIT: "RECURRING_DEPOSIT",
  OTHER_TERM: "OTHER_ASSET",
});
export function isTermProduct(product: BankingProduct): boolean {
  return (
    product === "FIXED_DEPOSIT" ||
    product === "RECURRING_DEPOSIT" ||
    product === "OTHER_TERM"
  );
}
export function validateBankingAccount(
  value: unknown,
  account: FinancialAccount,
  institution: Institution,
): BankingAccount {
  assertFields(value, [
    "profileId",
    "accountId",
    "institutionId",
    "product",
    "regulatory",
    "nickname",
    "maskedReference",
    "branch",
    "ifsc",
    "openedDate",
    "hidden",
    "favorite",
    "displayOrder",
    "freshnessDays",
    "revision",
  ]);
  const real = createFinancialAccount(account),
    bank = validateInstitution(institution);
  assertId(value.profileId);
  scoped(real.profileId, value.profileId);
  scoped(real.profileId, bank.profileId);
  sameId(value.accountId, real.id);
  sameId(value.institutionId, bank.id);
  const product = enumValue(value.product, BANKING_PRODUCTS);
  if (
    real.kind !== CORE_ACCOUNT_KIND[product] ||
    real.financialClass !== "ASSET" ||
    (real.institutionRef !== null && real.institutionRef !== bank.id)
  )
    throw new BankingError("INVALID_REFERENCE");
  const ifsc = nullableText(value.ifsc, 11);
  if (ifsc !== null && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc))
    throw new BankingError("INVALID_BANKING_RECORD");
  const maskedReference = masked(value.maskedReference);
  return Object.freeze({
    profileId: value.profileId,
    accountId: real.id,
    institutionId: bank.id,
    product,
    regulatory: enumValue(value.regulatory, REGULATORY_CLASSES),
    nickname: nullableText(value.nickname, 80),
    maskedReference,
    branch: nullableText(value.branch, 120),
    ifsc,
    openedDate: dateOrNull(value.openedDate),
    hidden: bool(value.hidden),
    favorite: bool(value.favorite),
    displayOrder: integer(value.displayOrder),
    freshnessDays: integer(value.freshnessDays, 0, 3650),
    revision: integer(value.revision, 1),
  });
}
export function bankingAccountTransition(
  account: FinancialAccount,
  status: FinancialAccount["status"],
  at: string,
): FinancialAccount {
  const real = createFinancialAccount(account);
  enumValue(status, ["ACTIVE", "ARCHIVED", "CLOSED"]);
  utcInstant(at);
  if (at < real.updatedAt || real.status === "CLOSED" || status === real.status)
    throw new BankingError("INVALID_TRANSITION");
  return createFinancialAccount({ ...real, status, updatedAt: at });
}
/** A suffix match is a review hint, never identity or permission to merge. */
export function duplicateCandidates(
  candidate: BankingAccount,
  existing: readonly BankingAccount[],
): readonly Readonly<{ accountId: string; reason: "POSSIBLE_MASK_MATCH" }>[] {
  return Object.freeze(
    existing
      .filter(
        (x) =>
          x.accountId !== candidate.accountId &&
          x.profileId === candidate.profileId &&
          x.institutionId === candidate.institutionId &&
          x.product === candidate.product &&
          candidate.maskedReference !== null &&
          x.maskedReference === candidate.maskedReference,
      )
      .map((x) =>
        Object.freeze({
          accountId: x.accountId,
          reason: "POSSIBLE_MASK_MATCH" as const,
        }),
      ),
  );
}
