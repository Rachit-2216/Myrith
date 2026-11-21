import { expect, it } from "vitest";
import { reviewRows } from "./review";
it("reviews only the actual balance command and preserves names and notes verbatim", () => {
  const rows = reviewRows({
    type: "balance.record",
    operationId: "synthetic-review",
    accountId: "synthetic-account",
    balanceType: "CURRENT_REPORTED",
    amount: { currency: "INR", minor: "12000000" },
    observedDate: "2026-11-21",
    source: "USER_ENTRY",
    supersedesId: null,
    note: "Native NOTE preserved",
  });
  expect(
    rows.some((row) => /due|paid|maturity|funding|lifecycle/i.test(row.label)),
  ).toBe(false);
  expect(rows.find((row) => row.label === "Note")?.value).toBe(
    "Native NOTE preserved",
  );
  expect(rows.find((row) => row.label === "Amount")?.value).toContain(
    "1,20,000",
  );
});
