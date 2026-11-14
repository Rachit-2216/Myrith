import { describe, expect, it } from "vitest";
import type { Money } from "../types/workspace";
import { demoRepository, demoWorkspace as demo } from "./demo";
const units = (money: Money) => BigInt(money.minorUnits);
const sum = (values: readonly Money[]) =>
  values.reduce((total, money) => total + units(money), 0n);

describe("one coherent synthetic workspace", () => {
  it("reconciles assets, liabilities and net worth to source balances", () => {
    expect(sum(demo.accounts.map((account) => account.balance))).toBe(
      units(demo.summary.banking),
    );
    expect(sum(demo.holdings.map((holding) => holding.value))).toBe(
      units(demo.summary.investments),
    );
    expect(sum(demo.holdings.map((holding) => holding.cost))).toBe(
      units(demo.summary.investmentCost),
    );
    expect(sum(demo.cards.map((card) => card.due))).toBe(
      units(demo.summary.cardDues),
    );
    expect(
      units(demo.summary.banking) +
        units(demo.summary.investments) +
        units(demo.summary.otherAssets),
    ).toBe(units(demo.summary.assets));
    expect(
      units(demo.summary.cardDues) + units(demo.summary.otherLiabilities),
    ).toBe(units(demo.summary.liabilities));
    expect(units(demo.summary.assets) - units(demo.summary.liabilities)).toBe(
      248000000n,
    );
    expect(units(demo.summary.netWorth)).toBe(248000000n);
    expect(demo.holdings).toHaveLength(8);
    const expectedGroups: Record<string, bigint> = {
      Equities: 48000000n,
      ETFs: 36000000n,
      "Mutual funds": 46000000n,
      Debt: 24000000n,
      Metals: 10000000n,
    };
    for (const [group, expected] of Object.entries(expectedGroups))
      expect(
        sum(
          demo.holdings
            .filter((holding) => holding.group === group)
            .map((holding) => holding.value),
        ),
      ).toBe(expected);
  });
  it("reconciles category refunds and excludes transfers, repayments and income from spending", () => {
    const purchases = sum(
      demo.transactions
        .filter((row) => row.kind === "purchase")
        .map((row) => row.amount),
    );
    const refunds = sum(
      demo.transactions
        .filter((row) => row.kind === "refund")
        .map((row) => row.amount),
    );
    expect(purchases).toBe(4580000n);
    expect(refunds).toBe(300000n);
    expect(purchases - refunds).toBe(units(demo.spending.net));
    expect(sum(demo.spendingCategories.map((category) => category.net))).toBe(
      4280000n,
    );
    expect(
      sum(demo.spendingCategories.map((category) => category.budget)),
    ).toBe(units(demo.spending.budget));
    for (const category of demo.spendingCategories) {
      const rows = demo.transactions.filter(
        (row) => row.category === category.name,
      );
      expect(
        sum(
          rows
            .filter((row) => row.kind === "purchase")
            .map((row) => row.amount),
        ),
      ).toBe(units(category.purchases));
      expect(
        sum(
          rows.filter((row) => row.kind === "refund").map((row) => row.amount),
        ),
      ).toBe(units(category.refunds));
      expect(units(category.purchases) - units(category.refunds)).toBe(
        units(category.net),
      );
    }
    expect(
      demo.transactions
        .filter((row) =>
          ["transfer", "card-repayment", "income"].includes(row.kind),
        )
        .map((row) => units(row.amount)),
    ).toEqual([2500000n, 8400000n, 9000000n]);
  });
  it("reconciles booking status, goals and household allocations", () => {
    for (const trip of demo.trips) {
      expect(
        sum(
          trip.bookings
            .filter((booking) => booking.status === "paid")
            .map((booking) => booking.amount),
        ),
      ).toBe(units(trip.paid));
      expect(
        sum(
          trip.bookings
            .filter((booking) => booking.status === "committed")
            .map((booking) => booking.amount),
        ),
      ).toBe(units(trip.committed));
      expect(
        units(trip.paid) + units(trip.committed) + units(trip.unallocated),
      ).toBe(units(trip.budget));
    }
    expect(sum(demo.household.members.map((member) => member.allocation))).toBe(
      units(demo.household.shared),
    );
    expect(demo.goals[0]?.saved.minorUnits).toBe("32000000");
    expect(demo.goals[0]?.target.minorUnits).toBe("50000000");
  });
  it("uses stable unique identifiers and historical-only Home data", () => {
    const records = [
      ...demo.accounts,
      ...demo.holdings,
      ...demo.transactions,
      ...demo.cards,
      ...demo.trips,
      ...demo.goals,
      ...demo.market,
      ...demo.articles,
    ];
    expect(new Set(records.map((record) => record.id)).size).toBe(
      records.length,
    );
    expect(
      demo.netWorthHistory.every(
        (point) => point.date <= demo.source.asOf.slice(0, 10),
      ),
    ).toBe(true);
    expect(demo.netWorthHistory.at(-1)?.value).toEqual(demo.summary.netWorth);
    expect(demo.label).toContain("fictional");
    expect(demo.source.label).toContain("no providers connected");
    expect(demo.market.every((item) => item.note.includes("Fictional"))).toBe(
      true,
    );
    expect(
      demo.rewardPartners.every((partner) =>
        partner.note.includes("Hypothetical"),
      ),
    ).toBe(true);
  });
  it("returns independently replaceable in-memory snapshots", async () => {
    const first = await demoRepository.read();
    const second = await demoRepository.read();
    expect(first).toEqual(second);
    expect(first).not.toBe(second);
    expect(first.accounts).not.toBe(second.accounts);
  });
});
