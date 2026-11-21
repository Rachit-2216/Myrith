import { it, expect } from "vitest";
import { randomBytes, randomUUID } from "node:crypto";
import { VaultDatabase } from "../../src/main/vault/database";
import { BankingService } from "../../src/main/banking/service";
import { seedBankingScenario } from "../../src/main/banking/scenario";
import type { BankingView } from "../../src/shared/banking-view";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
it("persists the five-account exact Banking oracle without creating journals", async () => {
  const root = mkdtempSync(join(tmpdir(), "myrith-banking-")),
    key = randomBytes(32),
    profile = randomUUID(),
    db = new VaultDatabase(join(root, "vault.sqlite"), key, true, "Synthetic");
  db.upgradeFinance(profile, "SYNTHETIC");
  db.upgradeBanking(profile, "SYNTHETIC");
  try {
    const service = new BankingService(
      Reflect.get(db, "db"),
      profile,
      "SYNTHETIC",
    );
    await seedBankingScenario(async (kind, input) =>
      service.execute(kind, input),
    );
    const date = new Date().toLocaleDateString("en-CA");
    const view = service.execute("query", {
      type: "overview",
      asOf: date,
      scope: "TRACKED",
      pageSize: 2,
      cursor: null,
    }) as BankingView;
    expect(view.accounts).toHaveLength(2);
    expect(view.totalAccounts).toBe(5);
    expect(view.totals[0]?.knownAssets.minor).toBe("31500000");
    expect(view.totals[0]?.owners.map((o) => o.amount?.minor).sort()).toEqual([
      "28500000",
      "3000000",
    ]);
    const raw = Reflect.get(db, "db");
    expect(raw.prepare("SELECT count(*) n FROM journals").get().n).toBe(0);
  } finally {
    db.close();
    key.fill(0);
    rmSync(root, { recursive: true, force: true });
  }
});
it("uses scoped idempotency and rolls back compound creation on failure", () => {
  const root = mkdtempSync(join(tmpdir(), "myrith-banking-")),
    key = randomBytes(32),
    profile = randomUUID(),
    db = new VaultDatabase(join(root, "vault.sqlite"), key, true, "Synthetic"),
    raw = Reflect.get(db, "db");
  db.upgradeFinance(profile, "SYNTHETIC");
  db.upgradeBanking(profile, "SYNTHETIC");
  try {
    const service = new BankingService(raw, profile, "SYNTHETIC"),
      command = {
        type: "institution.create",
        operationId: "bank-create",
        catalogId: null,
        name: "Synthetic bank",
        country: "IN",
        category: "BANK",
      };
    const first = service.execute("command", command);
    expect(service.execute("command", command)).toEqual(first);
    expect(() =>
      service.execute("command", { ...command, name: "Changed" }),
    ).toThrow();
    const before = raw
      .prepare("SELECT count(*) n FROM source_evidence")
      .get().n;
    const failed = new BankingService(raw, profile, "SYNTHETIC", {
      failpoint: () => {
        throw new Error("injected");
      },
    });
    expect(() =>
      failed.execute("command", {
        type: "owner.create",
        operationId: "failed-owner",
        label: "Synthetic",
        kind: "PERSON",
      }),
    ).toThrow();
    expect(raw.prepare("SELECT count(*) n FROM financial_owners").get().n).toBe(
      0,
    );
    expect(raw.prepare("SELECT count(*) n FROM source_evidence").get().n).toBe(
      before,
    );
  } finally {
    db.close();
    key.fill(0);
    rmSync(root, { recursive: true, force: true });
  }
});
