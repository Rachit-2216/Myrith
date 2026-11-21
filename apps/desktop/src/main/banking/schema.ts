import type { FinanceSqlObject } from "../finance/schema";
// These immutable, application-owned statements extend the core by reference.
// Monetary observations remain in balance_snapshots; no second balance store.
const objects: FinanceSqlObject[] = [];
const scope = "profile_id TEXT NOT NULL";
const pk = "PRIMARY KEY(profile_id,id)";
const root = "FOREIGN KEY(profile_id) REFERENCES finance_scope(profile_id)";
const fk = (column: string, table: string, target = "id") =>
  `FOREIGN KEY(profile_id,${column}) REFERENCES ${table}(profile_id,${target})`;
const account = fk("account_id", "financial_accounts");
const revision =
  "revision INTEGER NOT NULL CHECK(revision BETWEEN 1 AND 2147483647)";
const table = (name: string, columns: string) =>
  objects.push({
    type: "table",
    name,
    sql: `CREATE TABLE ${name} (${columns}) STRICT`,
  });
const index = (name: string, table: string, columns: string) =>
  objects.push({
    type: "index",
    name,
    sql: `CREATE INDEX ${name} ON ${table}(${columns})`,
  });
table(
  "banking_institutions",
  `${scope},id TEXT NOT NULL,catalog_id TEXT,name TEXT NOT NULL,country TEXT NOT NULL,category TEXT NOT NULL CHECK(category IN ('BANK','COOPERATIVE','OTHER')),status TEXT NOT NULL CHECK(status IN ('ACTIVE','ARCHIVED')),${revision},created_at TEXT NOT NULL,updated_at TEXT NOT NULL,${pk},${root}`,
);
table(
  "banking_accounts",
  `${scope},account_id TEXT NOT NULL,institution_id TEXT NOT NULL,product TEXT NOT NULL,regulatory TEXT NOT NULL,nickname TEXT,masked_reference TEXT,branch TEXT,ifsc TEXT,opened_date TEXT,hidden INTEGER NOT NULL CHECK(hidden IN (0,1)),favorite INTEGER NOT NULL CHECK(favorite IN (0,1)),display_order INTEGER NOT NULL,freshness_days INTEGER NOT NULL CHECK(freshness_days BETWEEN 0 AND 3650),${revision},PRIMARY KEY(profile_id,account_id),${account},${fk("institution_id", "banking_institutions")},${root}`,
);
const terms = `${scope},account_id TEXT NOT NULL,currency TEXT NOT NULL,annual_rate TEXT,maturity_date TEXT,maturity_amount_minor TEXT,accrued_interest_minor TEXT,funding_account_id TEXT,funding_relationship TEXT NOT NULL CHECK(funding_relationship IN ('SEPARATE','INCLUDED_IN_FUNDING','UNKNOWN')),withdrawal_notes TEXT,status TEXT NOT NULL,source_id TEXT NOT NULL,${revision},PRIMARY KEY(profile_id,account_id),${fk("account_id", "banking_accounts", "account_id")},FOREIGN KEY(profile_id,account_id,currency) REFERENCES financial_accounts(profile_id,id,currency),${fk("funding_account_id", "financial_accounts")},${fk("source_id", "source_evidence")},${root}`;
table(
  "banking_fd_terms",
  `principal_minor TEXT NOT NULL,opened_date TEXT NOT NULL,rate_type TEXT NOT NULL,payout TEXT NOT NULL,compounding TEXT NOT NULL,renewal TEXT NOT NULL,withdrawal TEXT NOT NULL,partial_withdrawal TEXT NOT NULL,payout_account_id TEXT,${terms},${fk("payout_account_id", "financial_accounts")}`,
);
table(
  "banking_rd_terms",
  `installment_minor TEXT NOT NULL,start_date TEXT NOT NULL,frequency TEXT NOT NULL CHECK(frequency IN ('MONTHLY','QUARTERLY','WEEKLY')),installment_count INTEGER NOT NULL CHECK(installment_count BETWEEN 1 AND 1200),${terms}`,
);
table(
  "banking_contributions",
  `${scope},id TEXT NOT NULL,account_id TEXT NOT NULL,due_date TEXT NOT NULL,paid_date TEXT,currency TEXT NOT NULL,amount_minor TEXT,status TEXT NOT NULL,source_id TEXT NOT NULL,supersedes_id TEXT,recorded_at TEXT NOT NULL,${pk},${fk("account_id", "banking_rd_terms", "account_id")},FOREIGN KEY(profile_id,account_id,currency) REFERENCES financial_accounts(profile_id,id,currency),${fk("source_id", "source_evidence")},${fk("supersedes_id", "banking_contributions")},${root}`,
);
table(
  "banking_restrictions",
  `${scope},id TEXT NOT NULL,account_id TEXT NOT NULL,kind TEXT NOT NULL,extent TEXT NOT NULL CHECK(extent IN ('AMOUNT','FULL','UNKNOWN')),currency TEXT NOT NULL,amount_minor TEXT,availability TEXT NOT NULL CHECK(availability IN ('INCLUDED','ADDITIONAL','UNKNOWN')),overlap TEXT NOT NULL CHECK(overlap IN ('DISJOINT','UNKNOWN')),effective_date TEXT NOT NULL,release_date TEXT,source_id TEXT NOT NULL,${revision},${pk},${fk("account_id", "banking_accounts", "account_id")},FOREIGN KEY(profile_id,account_id,currency) REFERENCES financial_accounts(profile_id,id,currency),${fk("source_id", "source_evidence")},${root}`,
);
table(
  "banking_lifecycle",
  `${scope},id TEXT NOT NULL,account_id TEXT NOT NULL,kind TEXT NOT NULL,effective_date TEXT NOT NULL,currency TEXT NOT NULL,payout_minor TEXT,destination_account_id TEXT,event_id TEXT,source_id TEXT NOT NULL,notes TEXT NOT NULL,recorded_at TEXT NOT NULL,${pk},${fk("account_id", "banking_accounts", "account_id")},FOREIGN KEY(profile_id,account_id,currency) REFERENCES financial_accounts(profile_id,id,currency),${fk("destination_account_id", "financial_accounts")},${fk("event_id", "financial_events")},${fk("source_id", "source_evidence")},${root}`,
);
table(
  "banking_operations",
  `${scope},id TEXT NOT NULL,request_hash TEXT NOT NULL CHECK(length(request_hash)=64),entity_id TEXT NOT NULL,revision INTEGER NOT NULL,kind TEXT NOT NULL,${pk},${root}`,
);
index(
  "banking_accounts_institution",
  "banking_accounts",
  "profile_id,institution_id,display_order,account_id",
);
index(
  "banking_contributions_dates",
  "banking_contributions",
  "profile_id,account_id,paid_date,id",
);
index(
  "banking_contributions_revisions",
  "banking_contributions",
  "profile_id,supersedes_id",
);
index(
  "banking_restrictions_account",
  "banking_restrictions",
  "profile_id,account_id,effective_date",
);
index(
  "banking_lifecycle_account",
  "banking_lifecycle",
  "profile_id,account_id,effective_date,id",
);
for (const name of [
  "banking_contributions",
  "banking_lifecycle",
  "banking_operations",
])
  for (const operation of ["UPDATE", "DELETE"]) {
    const trigger = `immutable_${name}_${operation.toLowerCase()}`;
    objects.push({
      type: "trigger",
      name: trigger,
      sql: `CREATE TRIGGER ${trigger} BEFORE ${operation} ON ${name} BEGIN SELECT RAISE(ABORT,'IMMUTABLE_BANKING_RECORD'); END`,
    });
  }
export const bankingObjects: readonly FinanceSqlObject[] = Object.freeze(
  objects.map((value) => Object.freeze(value)),
);
export const bankingMigration = Object.freeze({
  version: 3,
  id: "local-banking-domain",
  sql: bankingObjects.map((value) => value.sql + ";").join("\n"),
});
