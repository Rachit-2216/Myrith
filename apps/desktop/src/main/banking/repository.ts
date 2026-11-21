import type Database from "better-sqlite3-multiple-ciphers";
import { FinanceError, type MoneyDTO } from "@myrith/finance-core";
import { businessDateEnd } from "@myrith/banking";
import type {
  Institution,
  BankingAccount,
  FdTerms,
  RdTerms,
  Contribution,
  Restriction,
} from "@myrith/banking";
type Entities = {
  institution: Institution;
  account: BankingAccount;
  fd: FdTerms;
  rd: RdTerms;
  contribution: Contribution;
  restriction: Restriction;
};
type Kind = keyof Entities;
type Row = Record<string, string | number | null>;
const common = { profileId: "profile_id" },
  base = {
    ...common,
    accountId: "account_id",
    maturityDate: "maturity_date",
    annualRate: "annual_rate",
    fundingAccountId: "funding_account_id",
    fundingRelationship: "funding_relationship",
    withdrawalNotes: "withdrawal_notes",
    status: "status",
    sourceId: "source_id",
    revision: "revision",
  };
const configs = {
  institution: {
    table: "banking_institutions",
    id: "id",
    fields: {
      ...common,
      id: "id",
      catalogId: "catalog_id",
      name: "name",
      country: "country",
      category: "category",
      status: "status",
      revision: "revision",
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },
  account: {
    table: "banking_accounts",
    id: "account_id",
    fields: {
      ...common,
      accountId: "account_id",
      institutionId: "institution_id",
      product: "product",
      regulatory: "regulatory",
      nickname: "nickname",
      maskedReference: "masked_reference",
      branch: "branch",
      ifsc: "ifsc",
      openedDate: "opened_date",
      hidden: "hidden",
      favorite: "favorite",
      displayOrder: "display_order",
      freshnessDays: "freshness_days",
      revision: "revision",
    },
  },
  fd: {
    table: "banking_fd_terms",
    id: "account_id",
    fields: {
      ...base,
      openedDate: "opened_date",
      rateType: "rate_type",
      payout: "payout",
      compounding: "compounding",
      renewal: "renewal",
      withdrawal: "withdrawal",
      partialWithdrawal: "partial_withdrawal",
      payoutAccountId: "payout_account_id",
    },
  },
  rd: {
    table: "banking_rd_terms",
    id: "account_id",
    fields: {
      ...base,
      startDate: "start_date",
      frequency: "frequency",
      installmentCount: "installment_count",
    },
  },
  contribution: {
    table: "banking_contributions",
    id: "id",
    fields: {
      ...common,
      id: "id",
      accountId: "account_id",
      dueDate: "due_date",
      paidDate: "paid_date",
      status: "status",
      sourceId: "source_id",
      supersedesId: "supersedes_id",
      recordedAt: "recorded_at",
    },
  },
  restriction: {
    table: "banking_restrictions",
    id: "id",
    fields: {
      ...common,
      id: "id",
      accountId: "account_id",
      kind: "kind",
      extent: "extent",
      availability: "availability",
      overlap: "overlap",
      effectiveDate: "effective_date",
      releaseDate: "release_date",
      sourceId: "source_id",
      revision: "revision",
    },
  },
} as const;
export const canonical = (v: unknown): string =>
  JSON.stringify(v, (_key, value: unknown) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(
          Object.entries(value).sort(([a], [b]) => a.localeCompare(b)),
        )
      : value,
  );
/** Fixed application mappings; no caller-controlled SQL identifiers. */
export class BankingRepository {
  constructor(
    readonly db: Database.Database,
    readonly profileId: string,
  ) {}
  transaction<T>(fn: () => T): T {
    return this.db.transaction(fn)();
  }
  decode<K extends Kind>(kind: K, row: Row): Entities[K] {
    const v: Record<string, unknown> = {};
    for (const [key, column] of Object.entries(configs[kind].fields))
      v[key] =
        key === "hidden" || key === "favorite"
          ? row[column] === 1
          : row[column];
    const amount = (column: string): MoneyDTO | null =>
      row[column] === null
        ? null
        : {
            currency: row.currency as MoneyDTO["currency"],
            minor: row[column] as string,
          };
    if (kind === "fd" || kind === "rd") {
      v[kind === "fd" ? "principal" : "installment"] = amount(
        kind === "fd" ? "principal_minor" : "installment_minor",
      );
      v.maturityAmount = amount("maturity_amount_minor");
      v.accruedInterest = amount("accrued_interest_minor");
    }
    if (kind === "contribution" || kind === "restriction")
      v.amount = amount("amount_minor");
    return v as Entities[K];
  }
  get<K extends Kind>(kind: K, id: string): Entities[K] | undefined {
    const c = configs[kind],
      row = this.db
        .prepare(`SELECT * FROM ${c.table} WHERE profile_id=? AND ${c.id}=?`)
        .get(this.profileId, id) as Row | undefined;
    return row ? this.decode(kind, row) : undefined;
  }
  require<K extends Kind>(kind: K, id: string): Entities[K] {
    const v = this.get(kind, id);
    if (!v) throw new FinanceError("REFERENCE_MISMATCH");
    return v;
  }
  list<K extends Kind>(kind: K): Entities[K][] {
    const c = configs[kind];
    return (
      this.db
        .prepare(`SELECT * FROM ${c.table} WHERE profile_id=? ORDER BY ${c.id}`)
        .all(this.profileId) as Row[]
    ).map((r) => this.decode(kind, r));
  }
  put<K extends Kind>(
    kind: K,
    value: Entities[K],
    currency?: MoneyDTO["currency"],
  ): void {
    const c = configs[kind],
      record = value as unknown as Record<string, unknown>,
      row: Row = {};
    for (const [key, column] of Object.entries(c.fields)) {
      const v = record[key];
      row[column] = typeof v === "boolean" ? Number(v) : (v as Row[string]);
    }
    if (kind === "fd" || kind === "rd") {
      const t = value as FdTerms | RdTerms,
        m = "principal" in t ? t.principal : t.installment;
      row.currency = m.currency;
      row["principal" in t ? "principal_minor" : "installment_minor"] = m.minor;
      row.maturity_amount_minor = t.maturityAmount?.minor ?? null;
      row.accrued_interest_minor = t.accruedInterest?.minor ?? null;
    }
    if (kind === "restriction" || kind === "contribution") {
      const r = value as Contribution | Restriction;
      row.currency = r.amount?.currency ?? currency!;
      row.amount_minor = r.amount?.minor ?? null;
    }
    const id = row[c.id] as string,
      old = this.get(kind, id);
    if (old) {
      if (kind === "contribution") throw new FinanceError("DUPLICATE_ID");
      const fields = Object.keys(row).filter(
        (k) => k !== "profile_id" && k !== c.id,
      );
      this.db
        .prepare(
          `UPDATE ${c.table} SET ${fields.map((k) => k + "=?").join(",")} WHERE profile_id=? AND ${c.id}=?`,
        )
        .run(...fields.map((k) => row[k]), this.profileId, id);
    } else
      this.db
        .prepare(
          `INSERT INTO ${c.table} (${Object.keys(row).join(",")}) VALUES (${Object.keys(
            row,
          )
            .map(() => "?")
            .join(",")})`,
        )
        .run(...Object.values(row));
  }
  operation(id: string) {
    return this.db
      .prepare(
        "SELECT request_hash,entity_id,revision,kind FROM banking_operations WHERE profile_id=? AND id=?",
      )
      .get(this.profileId, id) as
      | {
          request_hash: string;
          entity_id: string;
          revision: number;
          kind: string;
        }
      | undefined;
  }
  recordOperation(
    id: string,
    hash: string,
    entity: string,
    revision: number,
    kind: string,
  ) {
    this.db
      .prepare("INSERT INTO banking_operations VALUES(?,?,?,?,?,?)")
      .run(this.profileId, id, hash, entity, revision, kind);
  }
  history(
    accountId: string,
    asOf: string,
    limit: number,
    cursor: string | null,
  ) {
    const key = decodeCursor(cursor);
    return this.db
      .prepare(
        "SELECT id,reported_as_of FROM balance_snapshots WHERE profile_id=? AND account_id=? AND recorded_at<=? AND reported_as_of<=? AND (? IS NULL OR reported_as_of<? OR (reported_as_of=? AND id<?)) ORDER BY reported_as_of DESC,id DESC LIMIT ?",
      )
      .all(
        this.profileId,
        accountId,
        businessDateEnd(asOf),
        asOf + "T23:59:59.999Z",
        key?.date ?? null,
        key?.date ?? null,
        key?.date ?? null,
        key?.id ?? null,
        limit,
      ) as { id: string; reported_as_of: string }[];
  }
  contributionPage(
    accountId: string,
    asOf: string,
    limit: number,
    cursor: string | null,
  ) {
    const key = decodeCursor(cursor);
    return (
      this.db
        .prepare(
          "SELECT * FROM banking_contributions WHERE profile_id=? AND account_id=? AND recorded_at<=? AND coalesce(paid_date,due_date)<=? AND (? IS NULL OR coalesce(paid_date,due_date)<? OR (coalesce(paid_date,due_date)=? AND id<?)) ORDER BY coalesce(paid_date,due_date) DESC,id DESC LIMIT ?",
        )
        .all(
          this.profileId,
          accountId,
          businessDateEnd(asOf),
          asOf,
          key?.date ?? null,
          key?.date ?? null,
          key?.date ?? null,
          key?.id ?? null,
          limit,
        ) as Row[]
    ).map((r) => this.decode("contribution", r));
  }
}
export function encodeCursor(date: string, id: string): string {
  return Buffer.from(JSON.stringify({ date, id })).toString("base64url");
}
export function decodeCursor(
  value: string | null,
): { date: string; id: string } | null {
  if (value === null) return null;
  try {
    const v = JSON.parse(Buffer.from(value, "base64url").toString()) as {
      date: unknown;
      id: unknown;
    };
    if (
      Object.keys(v).sort().join(",") !== "date,id" ||
      typeof v.date !== "string" ||
      typeof v.id !== "string" ||
      v.date.length > 32 ||
      v.id.length > 128
    )
      throw new Error();
    return v as { date: string; id: string };
  } catch {
    throw new FinanceError("INVALID_RECORD");
  }
}
