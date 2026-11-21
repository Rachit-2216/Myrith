import { afterEach, expect, it } from "vitest";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { VaultController } from "../../src/main/vault/controller";
import { VaultDatabase } from "../../src/main/vault/database";
import { CredentialStore } from "../../src/main/vault/credentials";
import { seedBankingScenario } from "../../src/main/banking/scenario";
import type {
  VaultStorage,
  StorageFactory,
} from "../../src/main/vault/storage";
import type { BankingView } from "../../src/shared/banking-view";
import { DEMO_BANKING_PROFILE } from "../../src/shared/banking-api";
const roots: string[] = [],
  controllers: VaultController[] = [];
const password = "Synthetic Banking recovery passphrase only";
afterEach(async () => {
  for (const c of controllers.splice(0)) await c.lock();
  for (const root of roots.splice(0))
    await rm(root, { recursive: true, force: true });
});
const storage: StorageFactory = async (...args) => {
  const db = new VaultDatabase(...args);
  const result: Record<string, unknown> = {};
  for (const name of [
    "schemaVersion",
    "upgradeFinance",
    "upgradeBanking",
    "finance",
    "banking",
    "profileName",
    "readTestRecord",
    "writeTestRecord",
    "autoLockMinutes",
    "setAutoLockMinutes",
    "appendAudit",
    "audit",
    "snapshot",
    "integrity",
    "setCredential",
    "getCredential",
    "deleteCredential",
    "clearCredentials",
    "close",
  ] as const)
    result[name] = async (...values: unknown[]) =>
      Reflect.apply(db[name], db, values);
  return result as unknown as VaultStorage;
};
async function fixture(customStorage: StorageFactory = storage) {
  const root = await mkdtemp(join(tmpdir(), "myrith-banking-controller-"));
  roots.push(root);
  const c = new VaultController({
    root,
    storage: customStorage,
    classification: "SYNTHETIC",
    harden: async (path) => {
      await mkdir(path, { recursive: true });
    },
    credentials: new CredentialStore({
      available: async () => false,
      encrypt: async () => Buffer.alloc(0),
      decrypt: async () => "",
    }),
  });
  controllers.push(c);
  await c.initialize();
  return c;
}
it("recovers the complete Banking oracle through encrypted portable backup into a fresh vault", async () => {
  const first = await fixture();
  await first.create("Synthetic Banking recovery", password);
  const session = first.session(),
    ids = await seedBankingScenario((kind, input) =>
      first.banking(session, kind, input),
    ),
    query = {
      type: "overview",
      asOf: ids.asOf,
      scope: "TRACKED",
      pageSize: 100,
      cursor: null,
    };
  const before = (await first.banking(session, "query", query)) as BankingView;
  expect(before.totals[0]!.knownAssets.minor).toBe("31500000");
  const backup = join(first.root, "synthetic.myrith-backup");
  await first.backupTo(session, backup, password);
  await first.lock();
  await expect(first.banking(session, "query", query)).rejects.toMatchObject({
    code: "VAULT_LOCKED",
  });
  const fresh = await fixture();
  await fresh.restoreFrom(backup, password, password, false);
  await fresh.unlock(password);
  const after = (await fresh.banking(
    fresh.session(),
    "query",
    query,
  )) as BankingView;
  expect(after).toEqual(before);
  expect(
    after.accounts.find((a) => a.account.id === ids.accountA)!.liquidity
      .unallocated!.minor,
  ).toBe("8500000");
}, 30000);
it("rejects wrong-profile sessions and discards an in-flight Banking reply when locking", async () => {
  let unblock = () => {},
    entered = () => {},
    calls = 0;
  const gate = new Promise<void>((resolve) => {
      unblock = resolve;
    }),
    started = new Promise<void>((resolve) => {
      entered = resolve;
    });
  const delayed: StorageFactory = async (...args) => {
    const db = await storage(...args);
    return {
      ...db,
      banking: async (kind, input) => {
        calls++;
        entered();
        await gate;
        return db.banking(kind, input);
      },
    };
  };
  const c = await fixture(delayed);
  await c.create("Synthetic Banking race", password);
  const session = c.session();
  await expect(
    c.banking(
      { ...session, profileId: "59420bd0-c6f7-45cb-a998-3846bc39f695" },
      "query",
      { type: "catalog" },
    ),
  ).rejects.toMatchObject({ code: "OPERATION_NOT_AUTHORIZED" });
  expect(calls).toBe(0);
  const pending = c.banking(session, "query", { type: "catalog" });
  await started;
  const locking = c.lock();
  unblock();
  await expect(pending).rejects.toMatchObject({ code: "VAULT_LOCKED" });
  await locking;
});
it("keeps the transient Demo database separate and revokes its session on return to Personal", async () => {
  const c = await fixture();
  await c.create("Synthetic isolated Personal", password);
  await c.enterDemo();
  const demoSession = {
    profileId: DEMO_BANKING_PROFILE,
    epoch: c.status().epoch,
  };
  const date = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });
  const demo = (await c.banking(demoSession, "query", {
    type: "overview",
    asOf: date,
    scope: "TRACKED",
    pageSize: 25,
    cursor: null,
  })) as BankingView;
  expect(demo.classification).toBe("SYNTHETIC");
  expect(demo.totals[0]!.knownAssets.minor).toBe("84000000");
  await c.enterPersonal();
  await c.unlock(password);
  await expect(
    c.banking(demoSession, "query", { type: "catalog" }),
  ).rejects.toMatchObject({ code: "OPERATION_NOT_AUTHORIZED" });
  const personal = (await c.banking(c.session(), "query", {
    type: "overview",
    asOf: date,
    scope: "TRACKED",
    pageSize: 25,
    cursor: null,
  })) as BankingView;
  expect(personal.accounts).toHaveLength(0);
  expect(personal.totalAccounts).toBe(0);
}, 15000);
