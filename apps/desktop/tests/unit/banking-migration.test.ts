import { afterEach, expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { VaultDatabase } from "../../src/main/vault/database";
import { bankingMigration } from "../../src/main/banking/schema";
import { runFinancialScenario } from "../../src/main/finance/scenario";
const roots: string[] = [];
const profile = "59420bd0-c6f7-45cb-a998-3846bc39f695";
afterEach(async () => {
  for (const root of roots.splice(0))
    await rm(root, { recursive: true, force: true });
});
it("explicitly upgrades a populated encrypted financial generation and reopens without changing core identity", async () => {
  const root = await mkdtemp(join(tmpdir(), "myrith-banking-migration-"));
  roots.push(root);
  const path = join(root, "vault.sqlite"),
    key = randomBytes(32);
  const db = new VaultDatabase(path, key, true, "Synthetic");
  db.upgradeFinance(profile);
  const owner = {
    profileId: profile,
    id: "owner-a",
    label: "Synthetic owner",
    kind: "PERSON",
    createdAt: "2026-11-15T00:00:00.000Z",
  };
  db.finance("registerOwner", owner);
  expect(db.schemaVersion()).toBe(2);
  db.upgradeBanking(profile);
  expect(db.schemaVersion()).toBe(3);
  expect(db.finance("getStatus", {})).toMatchObject({
    schemaVersion: 3,
    counts: { owner: 1 },
  });
  db.upgradeBanking(profile);
  expect(db.integrity()).toBe(true);
  db.close();
  const reopened = new VaultDatabase(path, key, false, "", profile);
  try {
    expect(reopened.schemaVersion()).toBe(3);
    expect(reopened.financeProfileId()).toBe(profile);
    expect(reopened.finance("getStatus", {})).toMatchObject({
      counts: { owner: 1 },
    });
  } finally {
    reopened.close();
    key.fill(0);
  }
});
it("rolls back all Banking DDL when a candidate fails", async () => {
  const root = await mkdtemp(join(tmpdir(), "myrith-banking-rollback-"));
  roots.push(root);
  const db = new VaultDatabase(
    join(root, "vault.sqlite"),
    randomBytes(32),
    true,
    "Synthetic",
  );
  try {
    db.upgradeFinance(profile);
    expect(() =>
      db.migrate([
        { ...bankingMigration, sql: bankingMigration.sql + "\nINVALID SQL" },
      ]),
    ).toThrow();
    expect(db.schemaVersion()).toBe(2);
    db.upgradeBanking(profile);
    expect(db.schemaVersion()).toBe(3);
  } finally {
    db.close();
  }
});
it("preserves the complete shared accounting scenario across a real v2 upgrade", async () => {
  const root = await mkdtemp(join(tmpdir(), "myrith-banking-core-preserved-"));
  roots.push(root);
  const path = join(root, "vault.sqlite"),
    key = randomBytes(32);
  const db = new VaultDatabase(path, key, true, "Synthetic");
  db.upgradeFinance(profile, "SYNTHETIC");
  try {
    await runFinancialScenario((op, input) => db.finance(op, input), profile);
    const before = db.finance("getBalances", { asOf: "2026-11-15" }),
      status = db.finance("getStatus", {});
    db.upgradeBanking(profile, "SYNTHETIC");
    expect(db.finance("getBalances", { asOf: "2026-11-15" })).toEqual(before);
    expect(db.finance("getStatus", {})).toEqual({
      ...(status as object),
      schemaVersion: 3,
    });
    db.close();
    const reopened = new VaultDatabase(
      path,
      key,
      false,
      "",
      profile,
      "SYNTHETIC",
    );
    try {
      expect(reopened.finance("getBalances", { asOf: "2026-11-15" })).toEqual(
        before,
      );
    } finally {
      reopened.close();
    }
  } finally {
    db.close();
    key.fill(0);
  }
});
it("reopens a production-created Banking generation and its authenticated snapshot", async () => {
  const root = await mkdtemp(join(tmpdir(), "myrith-banking-snapshot-"));
  roots.push(root);
  const key = randomBytes(32),
    path = join(root, "vault.sqlite"),
    copy = join(root, "snapshot.sqlite");
  const db = new VaultDatabase(path, key, true, "Synthetic", profile);
  try {
    db.snapshot(copy);
    const reopened = new VaultDatabase(copy, key, false, "", profile);
    try {
      expect(reopened.schemaVersion()).toBe(3);
      expect(reopened.integrity()).toBe(true);
    } finally {
      reopened.close();
    }
  } finally {
    db.close();
    key.fill(0);
  }
});
