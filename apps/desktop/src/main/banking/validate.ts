import type Database from "better-sqlite3-multiple-ciphers";
import {
  assertId,
  enumValue,
  financialDate,
  Money,
  safeText,
  utcInstant,
  type DataClassification,
  type FinancialAccount,
  type SourceEvidence,
} from "@myrith/finance-core";
import {
  validateInstitution,
  validateBankingAccount,
  validateFdTerms,
  validateRdTerms,
  validateContribution,
  selectContributions,
  validateRestriction,
  rdSchedule,
  type FdTerms,
  type RdTerms,
} from "@myrith/banking";
import { FinanceRepository } from "../finance/repository";
import { BankingRepository } from "./repository";
const demand = (condition: unknown) => {
  if (!condition) throw new Error("Invalid Banking state");
};
const commands = [
  "institution.create",
  "institution.update",
  "owner.create",
  "account.create",
  "account.update",
  "account.lifecycle",
  "ownership.replace",
  "balance.record",
  "fd.terms",
  "rd.terms",
  "deposit.lifecycle",
  "contribution.record",
  "restriction.record",
  "restriction.release",
  "allocation.create",
  "allocation.release",
] as const;
/** Authentication proves bytes, not application semantics. Revalidate every
 * Banking-owned row and its historical references before accepting a vault. */
export function validateBankingState(
  db: Database.Database,
  profileId: string,
  classification: DataClassification,
): void {
  const repo = new BankingRepository(db, profileId),
    core = new FinanceRepository(db, profileId);
  const institutions = new Map(
    repo.list("institution").map((i) => [i.id, validateInstitution(i)]),
  );
  const accounts = new Map<string, FinancialAccount>();
  const sources = new Map(core.list("source").map((s) => [s.id, s]));
  const source = (
    id: string,
    accountId: string | null = null,
  ): SourceEvidence => {
    const s = sources.get(id);
    demand(
      s &&
        s.profileId === profileId &&
        s.classification === classification &&
        s.sourceType === "MANUAL" &&
        s.verification === "USER_CONFIRMED" &&
        s.status === "ACCEPTED",
    );
    if (accountId !== null) demand(s!.accountScope === accountId);
    return s!;
  };
  for (const m of repo.list("account")) {
    const a = core.require("account", m.accountId),
      i = institutions.get(m.institutionId);
    demand(i);
    validateBankingAccount(m, a, i!);
    source(a.sourceId, a.id);
    accounts.set(a.id, a);
  }
  const account = (id: string) => {
    const a = accounts.get(id);
    demand(a);
    return a!;
  };
  const terms = new Map<string, FdTerms | RdTerms>();
  for (const row of repo.list("fd")) {
    const a = account(row.accountId);
    validateFdTerms(row, a);
    demand(repo.require("account", a.id).product === "FIXED_DEPOSIT");
    source(row.sourceId, a.id);
    terms.set(a.id, row);
  }
  for (const row of repo.list("rd")) {
    const a = account(row.accountId);
    validateRdTerms(row, a);
    demand(repo.require("account", a.id).product === "RECURRING_DEPOSIT");
    source(row.sourceId, a.id);
    rdSchedule(row, row.startDate);
    terms.set(a.id, row);
  }
  for (const [id, a] of accounts) {
    const product = repo.require("account", id).product;
    demand(product !== "FIXED_DEPOSIT" || repo.get("fd", id));
    demand(product !== "RECURRING_DEPOSIT" || repo.get("rd", id));
    const t = terms.get(id);
    if (!t) continue;
    for (const link of [
      t.fundingAccountId,
      ...("payoutAccountId" in t ? [t.payoutAccountId] : []),
    ])
      if (link !== null)
        demand(link !== id && account(link).currency === a.currency);
    const seen = new Set([id]);
    let parent = t.fundingAccountId;
    while (parent) {
      demand(!seen.has(parent));
      seen.add(parent);
      parent = terms.get(parent)?.fundingAccountId ?? null;
    }
  }
  const schedules = new Map(
    [...terms]
      .filter((entry): entry is [string, RdTerms] => "installment" in entry[1])
      .map(([id, t]) => [
        id,
        new Set(rdSchedule(t, t.startDate).map((row) => row.dueDate)),
      ]),
  );
  const contributions = repo.list("contribution");
  for (const row of contributions) {
    const a = account(row.accountId),
      t = repo.require("rd", a.id);
    validateContribution(row, a, source(row.sourceId, a.id));
    demand(schedules.get(t.accountId)?.has(row.dueDate));
  }
  for (const [id, a] of accounts)
    if (repo.get("rd", id)) {
      const rows = contributions.filter((r) => r.accountId === id);
      const ids = new Set(rows.map((r) => r.sourceId));
      for (const id of ids) {
        let s = sources.get(id);
        while (s?.supersedesId) {
          if (ids.has(s.supersedesId)) break;
          ids.add(s.supersedesId);
          s = sources.get(s.supersedesId);
        }
      }
      selectContributions(
        a,
        rows,
        [...ids].map((id) => sources.get(id)!),
        "9999-12-31",
      );
      const roots = new Set<string>();
      for (const row of rows)
        if (row.supersedesId === null) {
          demand(!roots.has(row.dueDate));
          roots.add(row.dueDate);
        }
    }
  for (const row of repo.list("restriction")) {
    validateRestriction(row, account(row.accountId));
    source(row.sourceId, row.accountId);
  }
  const lifecycle = db
    .prepare("SELECT * FROM banking_lifecycle WHERE profile_id=?")
    .all(profileId) as Record<string, unknown>[];
  for (const [id, t] of terms) {
    const a = account(id);
    if (
      ["MATURED", "RENEWED", "CLOSED", "PREMATURELY_CLOSED"].includes(t.status)
    )
      demand(lifecycle.some((r) => r.account_id === id && r.kind === t.status));
    if (["CLOSED", "PREMATURELY_CLOSED"].includes(t.status))
      demand(a.status === "CLOSED");
    if (a.status === "CLOSED")
      demand(["CLOSED", "PREMATURELY_CLOSED"].includes(t.status));
  }
  for (const row of lifecycle) {
    assertId(row.id);
    const a = account(String(row.account_id));
    enumValue(row.kind, ["MATURED", "RENEWED", "CLOSED", "PREMATURELY_CLOSED"]);
    demand(terms.has(a.id));
    const date = financialDate(row.effective_date),
      recorded = utcInstant(row.recorded_at);
    demand(
      date <= recorded.slice(0, 10) ||
        date <=
          new Date(recorded).toLocaleDateString("en-CA", {
            timeZone: "Asia/Kolkata",
          }),
    );
    source(String(row.source_id), a.id);
    demand(row.currency === a.currency);
    if (row.payout_minor !== null)
      demand(
        Money.fromDTO({ currency: row.currency, minor: row.payout_minor })
          .minor >= 0n,
      );
    if (row.destination_account_id !== null)
      demand(
        account(String(row.destination_account_id)).currency === a.currency &&
          row.destination_account_id !== a.id,
      );
    if (row.event_id !== null)
      demand(
        ["POSTED", "DISPUTED"].includes(
          core.require("event", String(row.event_id)).status,
        ),
      );
    if (row.notes !== "") safeText(row.notes, 500);
  }
  const operations = db
    .prepare("SELECT * FROM banking_operations WHERE profile_id=?")
    .all(profileId) as {
    id: string;
    request_hash: string;
    entity_id: string;
    revision: number;
    kind: string;
  }[];
  for (const row of operations) {
    assertId(row.id);
    assertId(row.entity_id);
    enumValue(row.kind, commands);
    demand(
      /^[0-9a-f]{64}$/.test(row.request_hash) &&
        Number.isSafeInteger(row.revision) &&
        row.revision >= 1,
    );
    const kind = row.kind;
    if (kind.startsWith("institution."))
      demand(institutions.has(row.entity_id));
    else if (kind === "owner.create") core.require("owner", row.entity_id);
    else if (kind === "balance.record") core.require("balance", row.entity_id);
    else if (kind.startsWith("contribution."))
      repo.require("contribution", row.entity_id);
    else if (kind.startsWith("restriction."))
      repo.require("restriction", row.entity_id);
    else if (kind.startsWith("allocation."))
      core.require("allocation", row.entity_id);
    else account(row.entity_id);
  }
  const audit = db
    .prepare(
      "SELECT entity_kind,entity_id,at,before_data,after_data FROM finance_audit WHERE profile_id=? AND entity_kind LIKE 'banking.%' ORDER BY rowid",
    )
    .all(profileId) as {
    entity_kind: string;
    entity_id: string;
    at: string;
    before_data: string | null;
    after_data: string | null;
  }[];
  for (const row of audit) {
    utcInstant(row.at);
    assertId(row.entity_id);
    const kind = enumValue(row.entity_kind, [
      "banking.institution",
      "banking.account",
      "banking.fd",
      "banking.rd",
      "banking.restriction",
    ]);
    for (const json of [row.before_data, row.after_data])
      if (json !== null) {
        const v: unknown = JSON.parse(json);
        if (kind === "banking.institution") validateInstitution(v);
        else if (kind === "banking.account") {
          const a = account(row.entity_id);
          validateBankingAccount(
            v,
            a,
            institutions.get(repo.require("account", a.id).institutionId)!,
          );
        } else if (kind === "banking.fd")
          validateFdTerms(v, account(row.entity_id));
        else if (kind === "banking.rd")
          validateRdTerms(v, account(row.entity_id));
        else {
          const current = repo.require("restriction", row.entity_id);
          validateRestriction(v, account(current.accountId));
        }
      }
  }
}
