import { Money } from "@myrith/finance-core";
import type {
  DraftFdTerms,
  DraftRdTerms,
  EntityReference,
} from "@myrith/banking";
/** Explicitly invoked, independent synthetic scenario; no movements or invented payouts. */
export async function seedBankingScenario(
  execute: (kind: "command" | "query", input: unknown) => Promise<unknown>,
  variant: "QA" | "DEMO" = "QA",
) {
  const today = new Date().toLocaleDateString("en-CA", {
      timeZone: "Asia/Kolkata",
    }),
    month = new Date(today + "T00:00:00Z");
  month.setUTCDate(1);
  month.setUTCMonth(month.getUTCMonth() - 5);
  const start = month.toISOString().slice(0, 10),
    amount = (v: string) => Money.parse("INR", v).toDTO();
  let index = 0;
  const command = async (input: Record<string, unknown>) =>
    (await execute("command", {
      operationId: "banking-demo-" + ++index,
      ...input,
    })) as EntityReference;
  const ownerA = await command({
      type: "owner.create",
      label: variant === "DEMO" ? "Maya Rao (Demo)" : "Synthetic owner A",
      kind: "PERSON",
    }),
    ownerB = await command({
      type: "owner.create",
      label: variant === "DEMO" ? "Aditya Rao (Demo)" : "Synthetic owner B",
      kind: "PERSON",
    });
  const hdfc = await command({
      type: "institution.create",
      catalogId: null,
      name: "HDFC Bank (Synthetic)",
      country: "IN",
      category: "BANK",
    }),
    axis = await command({
      type: "institution.create",
      catalogId: null,
      name: "Axis Bank (Synthetic)",
      country: "IN",
      category: "BANK",
    });
  const ownership = (joint = false) =>
    joint
      ? [
          {
            ownerId: ownerA.id,
            share: "0.5",
            role: "BENEFICIAL",
            visibility: "MANAGE",
          },
          {
            ownerId: ownerB.id,
            share: "0.5",
            role: "BENEFICIAL",
            visibility: "MANAGE",
          },
        ]
      : [
          {
            ownerId: ownerA.id,
            share: "1",
            role: "BENEFICIAL",
            visibility: "MANAGE",
          },
        ];
  const create = async (
    label: string,
    product: string,
    institutionId: string,
    value: string | null,
    terms: DraftFdTerms | DraftRdTerms | null = null,
    joint = false,
  ) =>
    command({
      type: "account.create",
      institutionId,
      product,
      currency: "INR",
      regulatory: "GENERAL",
      label,
      nickname: null,
      maskedReference: "****" + String(1000 + index),
      branch: null,
      ifsc: null,
      openedDate: start,
      hidden: false,
      favorite: label === "Synthetic account A",
      displayOrder: index,
      freshnessDays: 30,
      ownership: ownership(joint),
      initialBalance:
        value === null
          ? null
          : {
              balanceType: "CURRENT_REPORTED",
              amount: amount(value),
              observedDate: today,
              source: "BANK_APP",
            },
      fdTerms: product === "FIXED_DEPOSIT" ? terms : null,
      rdTerms: product === "RECURRING_DEPOSIT" ? terms : null,
    });
  const a = await create(
      variant === "DEMO" ? "Everyday savings" : "Synthetic account A",
      "SAVINGS",
      hdfc.id,
      variant === "DEMO" ? "180000" : "120000",
    ),
    b = await create(
      variant === "DEMO" ? "Working account" : "Synthetic account B",
      "CURRENT",
      axis.id,
      variant === "DEMO" ? "60000" : "40000",
    );
  const common = {
    maturityDate: new Date(
      Date.UTC(month.getUTCFullYear() + 1, month.getUTCMonth(), 1),
    )
      .toISOString()
      .slice(0, 10),
    annualRate: "6.5",
    maturityAmount: null,
    accruedInterest: null,
    fundingAccountId: a.id,
    fundingRelationship: "SEPARATE" as const,
    withdrawalNotes: null,
    status: "ACTIVE" as const,
  };
  const fd = await create(
    variant === "DEMO" ? "Fixed deposit" : "Synthetic fixed deposit",
    "FIXED_DEPOSIT",
    hdfc.id,
    variant === "DEMO" ? "525000" : "80000",
    {
      ...common,
      principal: amount(variant === "DEMO" ? "525000" : "80000"),
      openedDate: start,
      rateType: "UNKNOWN",
      payout: "UNKNOWN",
      compounding: "UNKNOWN",
      renewal: "UNKNOWN",
      withdrawal: "UNKNOWN",
      partialWithdrawal: "UNKNOWN",
      payoutAccountId: null,
    },
  );
  const rd = await create(
    variant === "DEMO" ? "Recurring deposit" : "Synthetic recurring deposit",
    "RECURRING_DEPOSIT",
    hdfc.id,
    null,
    {
      ...common,
      installment: amount("2500"),
      startDate: start,
      frequency: "MONTHLY",
      installmentCount: 12,
    },
  );
  const joint = await create(
    variant === "DEMO" ? "Joint savings" : "Synthetic joint account",
    "SAVINGS",
    axis.id,
    "60000",
    null,
    true,
  );
  await command({
    type: "balance.record",
    accountId: a.id,
    balanceType: "AVAILABLE",
    amount: amount(variant === "DEMO" ? "165000" : "105000"),
    observedDate: today,
    source: "BANK_APP",
    supersedesId: null,
  });
  await command({
    type: "restriction.record",
    accountId: a.id,
    kind: "HOLD",
    extent: "AMOUNT",
    amount: amount("15000"),
    availability: "INCLUDED",
    overlap: "DISJOINT",
    effectiveDate: today,
    releaseDate: null,
    source: "BANK_APP",
  });
  await command({
    type: "allocation.create",
    accountId: a.id,
    ownerId: ownerA.id,
    purpose: "Synthetic travel",
    amount: amount("20000"),
    effectiveDate: today,
  });
  await command({
    type: "restriction.record",
    accountId: fd.id,
    kind: "LIEN",
    extent: "AMOUNT",
    amount: amount("30000"),
    availability: "UNKNOWN",
    overlap: "UNKNOWN",
    effectiveDate: today,
    releaseDate: null,
    source: "BANK_APP",
  });
  for (let i = 0; i < 6; i++) {
    const due = new Date(start + "T00:00:00Z");
    due.setUTCMonth(due.getUTCMonth() + i);
    const date = due.toISOString().slice(0, 10);
    await command({
      type: "contribution.record",
      accountId: rd.id,
      dueDate: date,
      paidDate: date,
      amount: amount("2500"),
      status: "PAID",
      supersedesId: null,
      source: "BANK_APP",
    });
  }
  return {
    ownerA: ownerA.id,
    ownerB: ownerB.id,
    accountA: a.id,
    accountB: b.id,
    fd: fd.id,
    rd: rd.id,
    joint: joint.id,
    asOf: today,
  };
}
