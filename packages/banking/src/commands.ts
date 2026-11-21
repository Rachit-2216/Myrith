import {
  assertFields,
  assertId,
  enumValue,
  financialDate,
  getCurrency,
  nullableId,
  nullableText,
  safeText,
  type CurrencyCode,
  type MoneyDTO,
  type Ownership,
} from "@myrith/finance-core";
import { BankingError } from "./errors";
import {
  BANKING_PRODUCTS,
  REGULATORY_CLASSES,
  type BankingProduct,
  type RegulatoryClass,
  type FdTerms,
  type RdTerms,
  type Contribution,
  type Restriction,
} from "./models";
import {
  annualRate,
  bool,
  dateOrNull,
  integer,
  masked,
  money,
  moneyOrNull,
  plainArray,
} from "./validation";
export type BankingSourceChoice = "USER_ENTRY" | "BANK_APP" | "BANK_DOCUMENT";
export type DraftOwnership = Pick<
  Ownership,
  "ownerId" | "share" | "role" | "visibility"
>;
export type DraftFdTerms = Omit<
  FdTerms,
  "profileId" | "accountId" | "sourceId" | "revision"
>;
export type DraftRdTerms = Omit<
  RdTerms,
  "profileId" | "accountId" | "sourceId" | "revision"
>;
export type BalanceDraft = Readonly<{
  balanceType: "CURRENT_REPORTED" | "AVAILABLE" | "BOOK";
  amount: MoneyDTO | null;
  observedDate: string;
  source: BankingSourceChoice;
  note?: string | null;
}>;
export type AccountMetadataDraft = Readonly<{
  regulatory: RegulatoryClass;
  label: string;
  nickname: string | null;
  maskedReference: string | null;
  branch: string | null;
  ifsc: string | null;
  openedDate: string | null;
  hidden: boolean;
  favorite: boolean;
  displayOrder: number;
  freshnessDays: number;
}>;
type Operation = Readonly<{ operationId: string }>;
type Revision = Readonly<{ expectedRevision: number }>;
type InstitutionDraft = Readonly<{
  catalogId: string | null;
  name: string;
  country: string;
  category: "BANK" | "COOPERATIVE" | "OTHER";
}>;
export type BankingCommand =
  | (Operation & InstitutionDraft & Readonly<{ type: "institution.create" }>)
  | (Operation &
      InstitutionDraft &
      Revision &
      Readonly<{
        type: "institution.update";
        institutionId: string;
        status: "ACTIVE" | "ARCHIVED";
      }>)
  | (Operation &
      Readonly<{
        type: "owner.create";
        label: string;
        kind: "PERSON" | "ORGANIZATION";
      }>)
  | (Operation &
      AccountMetadataDraft &
      Readonly<{
        type: "account.create";
        institutionId: string;
        product: BankingProduct;
        currency: CurrencyCode;
        ownership: readonly DraftOwnership[];
        initialBalance: BalanceDraft | null;
        fdTerms: DraftFdTerms | null;
        rdTerms: DraftRdTerms | null;
      }>)
  | (Operation &
      AccountMetadataDraft &
      Revision &
      Readonly<{ type: "account.update"; accountId: string }>)
  | (Operation &
      Revision &
      Readonly<{
        type: "account.lifecycle";
        accountId: string;
        status: "ACTIVE" | "ARCHIVED" | "CLOSED";
      }>)
  | (Operation &
      Revision &
      Readonly<{
        type: "ownership.replace";
        accountId: string;
        ownership: readonly DraftOwnership[];
      }>)
  | (Operation &
      BalanceDraft &
      Readonly<{
        type: "balance.record";
        accountId: string;
        supersedesId: string | null;
      }>)
  | (Operation &
      Revision &
      Readonly<{
        type: "fd.terms";
        accountId: string;
        terms: DraftFdTerms;
        observedDate: string;
        source: BankingSourceChoice;
        note?: string | null;
      }>)
  | (Operation &
      Revision &
      Readonly<{
        type: "rd.terms";
        accountId: string;
        terms: DraftRdTerms;
        observedDate: string;
        source: BankingSourceChoice;
        note?: string | null;
      }>)
  | (Operation &
      Revision &
      Readonly<{
        type: "deposit.lifecycle";
        accountId: string;
        status: "MATURED" | "RENEWED" | "CLOSED" | "PREMATURELY_CLOSED";
        observedDate: string;
        payout: MoneyDTO | null;
        destinationAccountId: string | null;
        eventId: string | null;
        notes: string | null;
        source: BankingSourceChoice;
      }>)
  | (Operation &
      Pick<
        Contribution,
        | "accountId"
        | "dueDate"
        | "paidDate"
        | "amount"
        | "status"
        | "supersedesId"
      > &
      Readonly<{ type: "contribution.record"; source: BankingSourceChoice }>)
  | (Operation &
      Pick<
        Restriction,
        | "accountId"
        | "kind"
        | "extent"
        | "amount"
        | "availability"
        | "overlap"
        | "effectiveDate"
        | "releaseDate"
      > &
      Readonly<{ type: "restriction.record"; source: BankingSourceChoice }>)
  | (Operation &
      Revision &
      Readonly<{
        type: "restriction.release";
        restrictionId: string;
        releaseDate: string;
        source: BankingSourceChoice;
      }>)
  | (Operation &
      Readonly<{
        type: "allocation.create";
        accountId: string;
        ownerId: string | null;
        purpose: string;
        amount: MoneyDTO;
        effectiveDate: string;
      }>)
  | (Operation &
      Readonly<{ type: "allocation.release"; allocationId: string }>);
const META = [
  "regulatory",
  "label",
  "nickname",
  "maskedReference",
  "branch",
  "ifsc",
  "openedDate",
  "hidden",
  "favorite",
  "displayOrder",
  "freshnessDays",
];
const INSTITUTION = ["catalogId", "name", "country", "category"];
const BALANCE = ["balanceType", "amount", "observedDate", "source"];
const COMMAND_FIELDS: Readonly<
  Record<BankingCommand["type"], readonly string[]>
> = {
  "institution.create": INSTITUTION,
  "institution.update": [
    ...INSTITUTION,
    "institutionId",
    "expectedRevision",
    "status",
  ],
  "owner.create": ["label", "kind"],
  "account.create": [
    ...META,
    "institutionId",
    "product",
    "currency",
    "ownership",
    "initialBalance",
    "fdTerms",
    "rdTerms",
  ],
  "account.update": [...META, "accountId", "expectedRevision"],
  "account.lifecycle": ["accountId", "expectedRevision", "status"],
  "ownership.replace": ["accountId", "expectedRevision", "ownership"],
  "balance.record": ["accountId", ...BALANCE, "supersedesId"],
  "fd.terms": [
    "accountId",
    "expectedRevision",
    "terms",
    "observedDate",
    "source",
  ],
  "rd.terms": [
    "accountId",
    "expectedRevision",
    "terms",
    "observedDate",
    "source",
  ],
  "deposit.lifecycle": [
    "accountId",
    "expectedRevision",
    "status",
    "observedDate",
    "payout",
    "destinationAccountId",
    "eventId",
    "notes",
    "source",
  ],
  "contribution.record": [
    "accountId",
    "dueDate",
    "paidDate",
    "amount",
    "status",
    "supersedesId",
    "source",
  ],
  "restriction.record": [
    "accountId",
    "kind",
    "extent",
    "amount",
    "availability",
    "overlap",
    "effectiveDate",
    "releaseDate",
    "source",
  ],
  "restriction.release": [
    "restrictionId",
    "expectedRevision",
    "releaseDate",
    "source",
  ],
  "allocation.create": [
    "accountId",
    "ownerId",
    "purpose",
    "amount",
    "effectiveDate",
  ],
  "allocation.release": ["allocationId"],
};
const BASE_TERMS = [
  "maturityDate",
  "annualRate",
  "maturityAmount",
  "accruedInterest",
  "fundingAccountId",
  "fundingRelationship",
  "withdrawalNotes",
  "status",
];
const FD_TERMS = [
  ...BASE_TERMS,
  "principal",
  "openedDate",
  "rateType",
  "payout",
  "compounding",
  "renewal",
  "withdrawal",
  "partialWithdrawal",
  "payoutAccountId",
];
const RD_TERMS = [
  ...BASE_TERMS,
  "installment",
  "startDate",
  "frequency",
  "installmentCount",
];
function draftTerms(
  value: unknown,
  kind: "FD" | "RD",
  currency?: CurrencyCode,
): DraftFdTerms | DraftRdTerms {
  assertFields(value, kind === "FD" ? FD_TERMS : RD_TERMS);
  const amount = money(
      kind === "FD" ? value.principal : value.installment,
      currency,
      true,
    ),
    start = financialDate(kind === "FD" ? value.openedDate : value.startDate),
    maturityDate = dateOrNull(value.maturityDate);
  if (maturityDate !== null && maturityDate < start)
    throw new BankingError("INVALID_TERMS");
  const fundingAccountId = nullableId(value.fundingAccountId),
    fundingRelationship = enumValue(value.fundingRelationship, [
      "SEPARATE",
      "INCLUDED_IN_FUNDING",
      "UNKNOWN",
    ]);
  if (
    fundingRelationship === "INCLUDED_IN_FUNDING" &&
    fundingAccountId === null
  )
    throw new BankingError("INVALID_REFERENCE");
  const common = {
    maturityDate,
    annualRate: annualRate(value.annualRate),
    maturityAmount: moneyOrNull(value.maturityAmount, amount.currency),
    accruedInterest: moneyOrNull(value.accruedInterest, amount.currency),
    fundingAccountId,
    fundingRelationship,
    withdrawalNotes: nullableText(value.withdrawalNotes, 500),
    status: enumValue(value.status, [
      "ACTIVE",
      "MATURED",
      "RENEWED",
      "CLOSED",
      "PREMATURELY_CLOSED",
      "RESTRICTED",
      "UNKNOWN",
    ]),
  };
  if (kind === "FD")
    return Object.freeze({
      ...common,
      principal: amount,
      openedDate: start,
      rateType: enumValue(value.rateType, ["FIXED", "FLOATING", "UNKNOWN"]),
      payout: enumValue(value.payout, [
        "CUMULATIVE",
        "MONTHLY",
        "QUARTERLY",
        "MATURITY",
        "OTHER",
        "UNKNOWN",
      ]),
      compounding: enumValue(value.compounding, [
        "NONE",
        "MONTHLY",
        "QUARTERLY",
        "HALF_YEARLY",
        "ANNUAL",
        "OTHER",
        "UNKNOWN",
      ]),
      renewal: enumValue(value.renewal, ["YES", "NO", "UNKNOWN"]),
      withdrawal: enumValue(value.withdrawal, [
        "ALLOWED_CONDITIONAL",
        "NON_CALLABLE",
        "UNKNOWN",
      ]),
      partialWithdrawal: enumValue(value.partialWithdrawal, [
        "YES",
        "NO",
        "UNKNOWN",
      ]),
      payoutAccountId: nullableId(value.payoutAccountId),
    });
  return Object.freeze({
    ...common,
    installment: amount,
    startDate: start,
    frequency: enumValue(value.frequency, ["MONTHLY", "QUARTERLY", "WEEKLY"]),
    installmentCount: integer(value.installmentCount, 1, 1200),
  });
}
function ownership(value: unknown): readonly DraftOwnership[] {
  const rows = plainArray(value, 99);
  const seen = new Set<string>();
  let shares = 0n;
  const unit = 10n ** 18n;
  return Object.freeze(
    rows.map((row: unknown) => {
      assertFields(row, ["ownerId", "share", "role", "visibility"]);
      assertId(row.ownerId);
      if (seen.has(row.ownerId)) throw new BankingError("DUPLICATE_ID");
      seen.add(row.ownerId);
      const share = row.share;
      if (
        share !== null &&
        (typeof share !== "string" ||
          !/^(?:0(?:\.[0-9]{1,18})?|1(?:\.0{1,18})?)$/.test(share))
      )
        throw new BankingError("INVALID_TERMS");
      const role = enumValue(row.role, [
        "BENEFICIAL",
        "LEGAL",
        "GUARDIAN",
        "VIEWER",
      ]);
      if (role === "BENEFICIAL" && share !== null) {
        const [whole, fraction = ""] = share.split(".");
        shares += BigInt(whole!) * unit + BigInt(fraction.padEnd(18, "0"));
        if (shares > unit) throw new BankingError("INVALID_TERMS");
      }
      return Object.freeze({
        ownerId: row.ownerId,
        share: share as string | null,
        role,
        visibility: enumValue(row.visibility, ["NONE", "VIEW", "MANAGE"]),
      });
    }),
  );
}
/** Strict untrusted request boundary; identity, evidence, classification and time come from main. */
export function validateBankingCommand(value: unknown): BankingCommand {
  assertFields(
    value,
    ["type"],
    Object.values(COMMAND_FIELDS).flat().concat("operationId", "note"),
  );
  const type = enumValue(
    value.type,
    Object.keys(COMMAND_FIELDS) as BankingCommand["type"][],
  );
  assertFields(
    value,
    ["type", "operationId", ...COMMAND_FIELDS[type]],
    type === "balance.record" ? ["note"] : [],
  );
  assertId(value.operationId);
  const result: Record<string, unknown> = {
    type,
    operationId: value.operationId,
  };
  for (const key of COMMAND_FIELDS[type]) {
    const field = value[key];
    if (
      ["accountId", "institutionId", "restrictionId", "allocationId"].includes(
        key,
      )
    ) {
      assertId(field);
      result[key] = field;
    } else if (
      [
        "ownerId",
        "supersedesId",
        "destinationAccountId",
        "eventId",
        "catalogId",
      ].includes(key)
    )
      result[key] = nullableId(field);
    else if (key === "expectedRevision") result[key] = integer(field, 0);
    else if (["observedDate", "dueDate", "effectiveDate"].includes(key))
      result[key] = financialDate(field);
    else if (["paidDate", "releaseDate", "openedDate"].includes(key))
      result[key] = dateOrNull(field);
    else if (key === "source")
      result[key] = enumValue(field, [
        "USER_ENTRY",
        "BANK_APP",
        "BANK_DOCUMENT",
      ]);
    else if (key === "label" || key === "name")
      result[key] = safeText(field, 120);
    else if (key === "country") {
      const country = safeText(field, 2);
      if (!/^[A-Z]{2}$/.test(country))
        throw new BankingError("INVALID_BANKING_RECORD");
      result[key] = country;
    } else if (key === "category")
      result[key] = enumValue(field, ["BANK", "COOPERATIVE", "OTHER"]);
    else if (key === "kind")
      result[key] =
        type === "owner.create"
          ? enumValue(field, ["PERSON", "ORGANIZATION"])
          : enumValue(field, ["HOLD", "LIEN", "LOCK_IN", "OTHER"]);
    else if (key === "status")
      result[key] =
        type === "institution.update"
          ? enumValue(field, ["ACTIVE", "ARCHIVED"])
          : type === "account.lifecycle"
            ? enumValue(field, ["ACTIVE", "ARCHIVED", "CLOSED"])
            : type === "deposit.lifecycle"
              ? enumValue(field, [
                  "MATURED",
                  "RENEWED",
                  "CLOSED",
                  "PREMATURELY_CLOSED",
                ])
              : enumValue(field, [
                  "PAID",
                  "PARTIAL",
                  "SKIPPED",
                  "REVERSED",
                  "UNKNOWN",
                ]);
    else if (key === "product")
      result[key] = enumValue(field, BANKING_PRODUCTS);
    else if (key === "regulatory")
      result[key] = enumValue(field, REGULATORY_CLASSES);
    else if (key === "currency") result[key] = getCurrency(field).code;
    else if (key === "maskedReference") result[key] = masked(field);
    else if (["nickname", "branch", "ifsc", "notes"].includes(key))
      result[key] = nullableText(
        field,
        key === "notes" ? 500 : key === "ifsc" ? 11 : 120,
      );
    else if (key === "hidden" || key === "favorite") result[key] = bool(field);
    else if (key === "displayOrder" || key === "freshnessDays")
      result[key] = integer(field, 0, key === "freshnessDays" ? 3650 : 1000000);
    else if (key === "ownership") result[key] = ownership(field);
    else if (key === "balanceType")
      result[key] = enumValue(field, ["CURRENT_REPORTED", "AVAILABLE", "BOOK"]);
    else if (key === "amount" || key === "payout")
      result[key] =
        field === null
          ? null
          : money(field, undefined, type === "allocation.create");
    else if (key === "initialBalance") {
      if (field === null) result[key] = null;
      else {
        assertFields(field, BALANCE, ["note"]);
        result[key] = Object.freeze({
          balanceType: enumValue(field.balanceType, [
            "CURRENT_REPORTED",
            "AVAILABLE",
            "BOOK",
          ]),
          amount: field.amount === null ? null : money(field.amount),
          observedDate: financialDate(field.observedDate),
          source: enumValue(field.source, [
            "USER_ENTRY",
            "BANK_APP",
            "BANK_DOCUMENT",
          ]),
          ...(Object.hasOwn(field, "note")
            ? { note: nullableText(field.note, 500) }
            : {}),
        });
      }
    } else if (key === "fdTerms" || key === "rdTerms")
      result[key] =
        field === null
          ? null
          : draftTerms(
              field,
              key === "fdTerms" ? "FD" : "RD",
              getCurrency(value.currency).code,
            );
    else if (key === "terms")
      result[key] = draftTerms(field, type === "fd.terms" ? "FD" : "RD");
    else if (key === "extent")
      result[key] = enumValue(field, ["AMOUNT", "FULL", "UNKNOWN"]);
    else if (key === "availability")
      result[key] = enumValue(field, ["INCLUDED", "ADDITIONAL", "UNKNOWN"]);
    else if (key === "overlap")
      result[key] = enumValue(field, ["DISJOINT", "UNKNOWN"]);
    else if (key === "purpose") result[key] = safeText(field, 160);
  }
  if (type === "account.create") {
    if (
      (result.product === "FIXED_DEPOSIT") !== (result.fdTerms !== null) ||
      (result.product === "RECURRING_DEPOSIT") !== (result.rdTerms !== null)
    )
      throw new BankingError("INVALID_TERMS");
    const initial = result.initialBalance as BalanceDraft | null;
    if (initial?.amount && initial.amount.currency !== result.currency)
      throw new BankingError("INVALID_TERMS");
  }
  if (
    (type === "account.create" || type === "account.update") &&
    result.ifsc !== null &&
    !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(result.ifsc as string)
  )
    throw new BankingError("INVALID_BANKING_RECORD");
  if (type === "contribution.record") {
    const amount = result.amount as MoneyDTO | null;
    if (
      ((result.status === "PAID" || result.status === "PARTIAL") &&
        (amount === null ||
          amount.minor === "0" ||
          result.paidDate === null)) ||
      ((result.status === "SKIPPED" || result.status === "REVERSED") &&
        (result.paidDate !== null || (amount !== null && amount.minor !== "0")))
    )
      throw new BankingError("INVALID_TERMS");
  }
  if (type === "restriction.record") {
    const amount = result.amount as MoneyDTO | null;
    if (
      (result.extent === "AMOUNT" &&
        (amount === null || amount.minor === "0")) ||
      (result.extent !== "AMOUNT" && amount !== null) ||
      (result.releaseDate !== null &&
        (result.releaseDate as string) < (result.effectiveDate as string))
    )
      throw new BankingError("INVALID_TERMS");
  }
  if (type === "balance.record" && Object.hasOwn(value, "note"))
    result.note = nullableText(value.note, 500);
  return Object.freeze(result) as BankingCommand;
}
export type BankingQuery =
  | Readonly<{ type: "catalog" | "owners" }>
  | Readonly<{
      type: "overview" | "totals";
      asOf: string;
      scope: "TRACKED" | "CLOSED" | "ALL";
      pageSize: number;
      cursor: string | null;
    }>
  | Readonly<{ type: "account" | "liquidity"; accountId: string; asOf: string }>
  | Readonly<{
      type: "history" | "contributions" | "schedule";
      accountId: string;
      asOf: string;
      pageSize: number;
      cursor: string | null;
    }>;
export function validateBankingQuery(value: unknown): BankingQuery {
  assertFields(
    value,
    ["type"],
    ["asOf", "scope", "pageSize", "cursor", "accountId"],
  );
  const type = enumValue(value.type, [
    "catalog",
    "owners",
    "overview",
    "totals",
    "account",
    "liquidity",
    "schedule",
    "history",
    "contributions",
  ]);
  if (type === "catalog" || type === "owners") {
    assertFields(value, ["type"]);
    return Object.freeze({ type });
  }
  if (type === "overview" || type === "totals") {
    assertFields(value, ["type", "asOf", "scope", "pageSize", "cursor"]);
    return Object.freeze({
      type,
      asOf: financialDate(value.asOf),
      scope: enumValue(value.scope, ["TRACKED", "CLOSED", "ALL"]),
      pageSize: integer(value.pageSize, 1, 100),
      cursor: nullableText(value.cursor, 256),
    });
  }
  assertId(value.accountId);
  if (type === "history" || type === "contributions" || type === "schedule") {
    assertFields(value, ["type", "accountId", "asOf", "pageSize", "cursor"]);
    return Object.freeze({
      type,
      accountId: value.accountId,
      asOf: financialDate(value.asOf),
      pageSize: integer(value.pageSize, 1, 100),
      cursor: nullableText(value.cursor, 256),
    });
  }
  assertFields(value, ["type", "accountId", "asOf"]);
  return Object.freeze({
    type,
    accountId: value.accountId,
    asOf: financialDate(value.asOf),
  });
}
