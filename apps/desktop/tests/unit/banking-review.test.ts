import { expect, it } from "vitest";
import { randomBytes, randomUUID } from "node:crypto";
import { VaultDatabase } from "../../src/main/vault/database";
import { BankingService } from "../../src/main/banking/service";
import { seedBankingScenario } from "../../src/main/banking/scenario";
import { validateBankingState } from "../../src/main/banking/validate";
import type { BankingView } from "../../src/shared/banking-view";
import type { EntityReference } from "@myrith/banking";
const fixture = () => {
  const profile = randomUUID(),
    db = new VaultDatabase(
      ":memory:",
      randomBytes(32),
      true,
      "Synthetic review",
      profile,
      "SYNTHETIC",
    );
  return { db, profile };
};
it("keeps closed deposit queries usable when funding remains outside the selected scope", async () => {
  const { db } = fixture();
  try {
    const ids = await seedBankingScenario(async (kind, input) =>
      db.banking(kind, input),
    );
    db.banking("command", {
      type: "deposit.lifecycle",
      operationId: "close-fd",
      accountId: ids.fd,
      expectedRevision: 1,
      status: "PREMATURELY_CLOSED",
      observedDate: ids.asOf,
      payout: null,
      destinationAccountId: null,
      eventId: null,
      notes: null,
      source: "USER_ENTRY",
    });
    const view = db.banking("query", {
      type: "overview",
      asOf: ids.asOf,
      scope: "CLOSED",
      pageSize: 25,
      cursor: null,
    }) as BankingView;
    expect(view.accounts.map((a) => a.account.id)).toEqual([ids.fd]);
  } finally {
    db.close();
  }
});
it("preserves an explicit unknown FD observation instead of silently reverting to principal", async () => {
  const { db } = fixture();
  try {
    const ids = await seedBankingScenario(async (kind, input) =>
        db.banking(kind, input),
      ),
      old = (
        db.banking("query", {
          type: "account",
          accountId: ids.fd,
          asOf: ids.asOf,
        }) as BankingView
      ).history[0]!;
    db.banking("command", {
      type: "balance.record",
      operationId: "unknown-fd",
      accountId: ids.fd,
      balanceType: "CURRENT_REPORTED",
      amount: null,
      observedDate: ids.asOf,
      source: "USER_ENTRY",
      supersedesId: old.id,
    });
    const view = db.banking("query", {
      type: "account",
      accountId: ids.fd,
      asOf: ids.asOf,
    }) as BankingView;
    expect(view.accounts[0]!.balance.amount).toBeNull();
    expect(view.accounts[0]!.balance.state).toBe("MISSING");
  } finally {
    db.close();
  }
});
it("does not reveal backdated balances or restrictions before their recording time", () => {
  const { db, profile } = fixture();
  let now = "2026-11-01T12:00:00.000Z",
    serial = 0;
  const service = new BankingService(
      Reflect.get(db, "db"),
      profile,
      "SYNTHETIC",
      { now: () => now },
    ),
    command = (c: Record<string, unknown>) =>
      service.execute("command", {
        operationId: "review-" + ++serial,
        ...c,
      }) as EntityReference;
  try {
    const institution = command({
        type: "institution.create",
        catalogId: null,
        name: "Synthetic review bank",
        country: "IN",
        category: "BANK",
      }),
      account = command({
        type: "account.create",
        institutionId: institution.id,
        product: "SAVINGS",
        currency: "INR",
        regulatory: "GENERAL",
        label: "Synthetic review account",
        nickname: null,
        maskedReference: null,
        branch: null,
        ifsc: null,
        openedDate: null,
        hidden: false,
        favorite: false,
        displayOrder: 0,
        freshnessDays: 30,
        ownership: [],
        initialBalance: {
          balanceType: "CURRENT_REPORTED",
          amount: { currency: "INR", minor: "10000" },
          observedDate: "2026-11-01",
          source: "USER_ENTRY",
        },
        fdTerms: null,
        rdTerms: null,
      });
    now = "2026-11-21T12:00:00.000Z";
    command({
      type: "restriction.record",
      accountId: account.id,
      kind: "HOLD",
      extent: "AMOUNT",
      amount: { currency: "INR", minor: "1000" },
      availability: "ADDITIONAL",
      overlap: "DISJOINT",
      effectiveDate: "2026-11-05",
      releaseDate: null,
      source: "USER_ENTRY",
    });
    command({
      type: "balance.record",
      accountId: account.id,
      balanceType: "CURRENT_REPORTED",
      amount: { currency: "INR", minor: "20000" },
      observedDate: "2026-11-05",
      source: "USER_ENTRY",
      supersedesId: null,
    });
    const historical = service.execute("query", {
      type: "history",
      accountId: account.id,
      asOf: "2026-11-10",
      pageSize: 25,
      cursor: null,
    }) as BankingView;
    expect(historical.accounts[0]!.restrictions).toHaveLength(0);
    expect(historical.history).toHaveLength(1);
    expect(historical.accounts[0]!.balance.amount?.minor).toBe("10000");
  } finally {
    db.close();
  }
});
it("preserves valid matured terms edits without losing the separately recorded outcome evidence", async () => {
  const { db, profile } = fixture();
  try {
    const ids = await seedBankingScenario(async (kind, input) =>
        db.banking(kind, input),
      ),
      get = () =>
        (
          db.banking("query", {
            type: "account",
            accountId: ids.fd,
            asOf: ids.asOf,
          }) as BankingView
        ).accounts[0]!.fd!;
    const original = get(),
      {
        profileId: _p,
        accountId: _a,
        sourceId: _s,
        revision: _r,
        ...draft
      } = original;
    void _p;
    void _a;
    void _s;
    void _r;
    db.banking("command", {
      type: "fd.terms",
      operationId: "set-past-maturity",
      accountId: ids.fd,
      expectedRevision: 1,
      terms: { ...draft, maturityDate: ids.asOf },
      observedDate: ids.asOf,
      source: "USER_ENTRY",
    });
    db.banking("command", {
      type: "deposit.lifecycle",
      operationId: "confirm-maturity",
      accountId: ids.fd,
      expectedRevision: 2,
      status: "MATURED",
      observedDate: ids.asOf,
      payout: null,
      destinationAccountId: null,
      eventId: null,
      notes: null,
      source: "USER_ENTRY",
    });
    db.banking("command", {
      type: "fd.terms",
      operationId: "clarify-matured-rate",
      accountId: ids.fd,
      expectedRevision: 3,
      terms: {
        ...draft,
        maturityDate: ids.asOf,
        status: "MATURED",
        annualRate: "7",
      },
      observedDate: ids.asOf,
      source: "BANK_DOCUMENT",
    });
    expect(get().annualRate).toBe("7");
    expect(() =>
      validateBankingState(Reflect.get(db, "db"), profile, "SYNTHETIC"),
    ).not.toThrow();
  } finally {
    db.close();
  }
});
