import { expect, it } from "vitest";
import { mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir, cpus, totalmem } from "node:os";
import { join, resolve } from "node:path";
import { randomBytes, randomUUID } from "node:crypto";
import { Money } from "@myrith/finance-core";
import type { EntityReference } from "@myrith/banking";
import { VaultDatabase } from "../../src/main/vault/database";
import type { BankingView } from "../../src/shared/banking-view";
it.skipIf(process.env.MYRITH_BANKING_BENCHMARK !== "1")(
  "measures the encrypted representative Banking workload against an independent exact oracle",
  async () => {
    const root = await mkdtemp(join(tmpdir(), "myrith-banking-benchmark-")),
      path = join(root, "vault.sqlite"),
      key = randomBytes(32),
      profile = randomUUID();
    let db = new VaultDatabase(
      path,
      key,
      true,
      "Synthetic Banking benchmark",
      profile,
      "SYNTHETIC",
    );
    const today = new Date().toLocaleDateString("en-CA", {
        timeZone: "Asia/Kolkata",
      }),
      amount = (value: string) => Money.parse("INR", value).toDTO();
    let serial = 0;
    const rss = process.memoryUsage().rss,
      start = performance.now();
    const command = (input: Record<string, unknown>) =>
      db.banking("command", {
        operationId: "benchmark-" + ++serial,
        ...input,
      }) as EntityReference;
    try {
      const owner = command({
          type: "owner.create",
          label: "Synthetic benchmark owner",
          kind: "PERSON",
        }),
        banks = Array.from({ length: 24 }, (_, i) =>
          command({
            type: "institution.create",
            catalogId: null,
            name: "Synthetic bank " + i,
            country: "IN",
            category: "BANK",
          }),
        );
      const accounts: string[] = [];
      let oracle = 0n;
      for (let i = 0; i < 200; i++) {
        const rd = i >= 180,
          base = 1000 + i;
        const terms = {
          maturityDate: null,
          annualRate: null,
          maturityAmount: null,
          accruedInterest: null,
          fundingAccountId: null,
          fundingRelationship: "SEPARATE",
          withdrawalNotes: null,
          status: "ACTIVE",
          installment: amount("25"),
          startDate: "2016-01-01",
          frequency: "MONTHLY",
          installmentCount: 240,
        };
        const account = command({
          type: "account.create",
          institutionId: banks[i % 24]!.id,
          product: rd ? "RECURRING_DEPOSIT" : "SAVINGS",
          currency: "INR",
          regulatory: "UNSPECIFIED",
          label: "Synthetic account " + i,
          nickname: null,
          maskedReference: null,
          branch: null,
          ifsc: null,
          openedDate: null,
          hidden: false,
          favorite: false,
          displayOrder: i,
          freshnessDays: 30,
          ownership: [
            {
              ownerId: owner.id,
              share: "1",
              role: "BENEFICIAL",
              visibility: "MANAGE",
            },
          ],
          initialBalance: rd
            ? null
            : {
                balanceType: "CURRENT_REPORTED",
                amount: amount(String(base)),
                observedDate: today,
                source: "USER_ENTRY",
              },
          fdTerms: null,
          rdTerms: rd ? terms : null,
        });
        accounts.push(account.id);
        if (!rd) {
          oracle += BigInt(base) * 100n;
          for (let d = 0; d < 20; d++) {
            const date = new Date(today + "T00:00:00Z");
            date.setUTCDate(date.getUTCDate() - d);
            command({
              type: "balance.record",
              accountId: account.id,
              balanceType: "CURRENT_REPORTED",
              amount: amount(String(base + d)),
              observedDate: date.toISOString().slice(0, 10),
              source: "USER_ENTRY",
              supersedesId: null,
            });
          }
        } else {
          for (let m = 0; m < 120; m++) {
            const due = new Date(Date.UTC(2016 + Math.floor(m / 12), m % 12, 1))
              .toISOString()
              .slice(0, 10);
            command({
              type: "contribution.record",
              accountId: account.id,
              dueDate: due,
              paidDate: due,
              amount: amount("25"),
              status: "PAID",
              supersedesId: null,
              source: "USER_ENTRY",
            });
          }
          oracle += 300000n;
        }
      }
      const writesMs = performance.now() - start,
        overviewStart = performance.now(),
        view = db.banking("query", {
          type: "overview",
          asOf: today,
          scope: "TRACKED",
          pageSize: 25,
          cursor: null,
        }) as BankingView,
        overviewMs = performance.now() - overviewStart;
      expect(view.totalAccounts).toBe(200);
      expect(view.accounts).toHaveLength(25);
      expect(view.totals[0]!.knownAssets.minor).toBe(String(oracle));
      const historyStart = performance.now();
      const history = db.banking("query", {
        type: "history",
        accountId: accounts[0]!,
        asOf: today,
        pageSize: 10,
        cursor: null,
      }) as BankingView;
      const historyMs = performance.now() - historyStart;
      expect(history.history).toHaveLength(10);
      const bytes = (await stat(path)).size;
      db.close();
      const reopenStart = performance.now();
      db = new VaultDatabase(path, key, false, "", profile, "SYNTHETIC");
      const verifiedReopenMs = performance.now() - reopenStart;
      const report = {
        benchmark: "encrypted-banking",
        institutions: 24,
        accounts: 200,
        snapshots: 3780,
        contributions: 2400,
        knownAssetsMinor: String(oracle),
        node: process.version,
        platform: process.platform,
        cpu: cpus()[0]?.model,
        ramGiB: Math.round(totalmem() / 2 ** 30),
        writesMs,
        overviewMs,
        historyMs,
        verifiedReopenMs,
        bytes,
        rssDeltaBytes: process.memoryUsage().rss - rss,
      };
      await writeFile(
        resolve("../../local-qa/banking/benchmark-result.json"),
        JSON.stringify(report, null, 2),
      );
      console.log(JSON.stringify(report));
    } finally {
      db.close();
      key.fill(0);
      await rm(root, { recursive: true, force: true });
    }
  },
  600000,
);
