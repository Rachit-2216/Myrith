import { afterEach, expect, it } from "vitest";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type Database from "better-sqlite3-multiple-ciphers";
import { VaultDatabase } from "../../src/main/vault/database";
import { seedBankingScenario } from "../../src/main/banking/scenario";
import { validateBankingState } from "../../src/main/banking/validate";
import type { BankingView } from "../../src/shared/banking-view";
const roots: string[] = [];
afterEach(async () => {
  for (const root of roots.splice(0))
    await rm(root, { recursive: true, force: true });
});
async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "myrith-banking-validated-"));
  roots.push(root);
  const key = randomBytes(32),
    profile = randomUUID(),
    path = join(root, "vault.sqlite"),
    db = new VaultDatabase(
      path,
      key,
      true,
      "Synthetic Banking records",
      profile,
      "SYNTHETIC",
    );
  const ids = await seedBankingScenario(async (kind, input) =>
    db.banking(kind, input),
  );
  return {
    root,
    key,
    profile,
    path,
    db,
    ids,
    raw: Reflect.get(db, "db") as Database.Database,
  };
}
it("reopens exact source-backed assets, ownership and liquidity without plaintext records", async () => {
  const f = await fixture();
  try {
    validateBankingState(f.raw, f.profile, "SYNTHETIC");
    const before = f.db.banking("query", {
      type: "overview",
      asOf: f.ids.asOf,
      scope: "TRACKED",
      pageSize: 100,
      cursor: null,
    }) as BankingView;
    expect(before.totals[0]?.knownAssets.minor).toBe("31500000");
    expect(
      before.accounts.find((a) => a.account.id === f.ids.accountA)?.liquidity
        .unallocated?.minor,
    ).toBe("8500000");
    expect(
      before.accounts.find((a) => a.account.id === f.ids.rd)?.contributed
        ?.minor,
    ).toBe("1500000");
    f.db.close();
    const opened = new VaultDatabase(
      f.path,
      f.key,
      false,
      "",
      f.profile,
      "SYNTHETIC",
    );
    try {
      expect(
        opened.banking("query", {
          type: "overview",
          asOf: f.ids.asOf,
          scope: "TRACKED",
          pageSize: 100,
          cursor: null,
        }),
      ).toEqual(before);
    } finally {
      opened.close();
    }
    const bytes = await readFile(f.path);
    for (const marker of [
      "Synthetic account A",
      "Synthetic owner A",
      "Synthetic travel",
    ])
      expect(bytes.includes(Buffer.from(marker))).toBe(false);
  } finally {
    f.db.close();
    f.key.fill(0);
  }
});
it.each([
  "bad-ifsc",
  "funding-cycle",
  "bad-restriction",
  "unknown-product",
  "invented-closure",
])("rejects authenticated semantic corruption: %s", async (kind) => {
  const f = await fixture();
  try {
    if (kind === "bad-ifsc")
      f.raw
        .prepare(
          "UPDATE banking_accounts SET ifsc='not-an-ifsc' WHERE account_id=?",
        )
        .run(f.ids.accountA);
    if (kind === "funding-cycle")
      f.raw
        .prepare("UPDATE banking_fd_terms SET funding_account_id=account_id")
        .run();
    if (kind === "bad-restriction")
      f.raw
        .prepare(
          "UPDATE banking_restrictions SET extent='FULL' WHERE kind='LIEN'",
        )
        .run();
    if (kind === "unknown-product")
      f.raw
        .prepare(
          "UPDATE banking_accounts SET product='CREDIT_CARD' WHERE account_id=?",
        )
        .run(f.ids.accountA);
    if (kind === "invented-closure")
      f.raw
        .prepare(
          "UPDATE banking_fd_terms SET status='CLOSED' WHERE account_id=?",
        )
        .run(f.ids.fd);
    expect(() => validateBankingState(f.raw, f.profile, "SYNTHETIC")).toThrow();
    f.db.close();
    expect(
      () => new VaultDatabase(f.path, f.key, false, "", f.profile, "SYNTHETIC"),
    ).toThrow("Protected storage could not open");
  } finally {
    f.db.close();
    f.key.fill(0);
  }
});
it("enforces immutable observations and changed-key rejection while keeping valid corrections", async () => {
  const f = await fixture();
  try {
    const command = {
      type: "balance.record",
      operationId: "correct-balance",
      accountId: f.ids.accountA,
      balanceType: "CURRENT_REPORTED",
      amount: { currency: "INR", minor: "12000000" },
      observedDate: f.ids.asOf,
      source: "BANK_APP",
      supersedesId: (
        f.db.banking("query", {
          type: "account",
          accountId: f.ids.accountA,
          asOf: f.ids.asOf,
        }) as BankingView
      ).history.find((h) => h.balanceType === "CURRENT_REPORTED")!.id,
    };
    const result = f.db.banking("command", command);
    expect(f.db.banking("command", command)).toEqual(result);
    expect(() =>
      f.db.banking("command", {
        ...command,
        amount: { currency: "INR", minor: "1" },
      }),
    ).toThrow();
    expect(() =>
      f.raw
        .prepare("DELETE FROM balance_snapshots WHERE account_id=?")
        .run(f.ids.accountA),
    ).toThrow();
    expect(() =>
      f.raw
        .prepare("DELETE FROM banking_contributions WHERE account_id=?")
        .run(f.ids.rd),
    ).toThrow();
    validateBankingState(f.raw, f.profile, "SYNTHETIC");
  } finally {
    f.db.close();
    f.key.fill(0);
  }
});
