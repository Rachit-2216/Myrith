import { expect, it } from "vitest";
import { bankingLiquidity, depositRestrictionSummary } from "../src";
import { cash, core } from "./fixtures";
it("cannot classify a fixed deposit as immediately available savings cash", () => {
  expect(() =>
    bankingLiquidity({
      account: core("fd", "FIXED_DEPOSIT"),
      product: "SAVINGS",
      asOf: "2026-11-16",
      available: {
        reportedMoney: cash("80000"),
        state: "KNOWN",
        coverage: "FULL",
        snapshotIds: ["s"],
        sourceIds: ["source"],
        flags: [],
      },
      restrictions: [],
      allocations: [],
    }),
  ).toThrow();
});
it("retains the FD asset while describing the unpledged remainder without calling it cash", () => {
  const value = depositRestrictionSummary(
    core("fd", "FIXED_DEPOSIT"),
    cash("80000"),
    [
      {
        profileId: "profile",
        id: "lien",
        accountId: "fd",
        kind: "LIEN",
        extent: "AMOUNT",
        amount: cash("30000"),
        availability: "UNKNOWN",
        overlap: "UNKNOWN",
        effectiveDate: "2026-01-01",
        releaseDate: null,
        sourceId: "source",
        revision: 1,
      },
    ],
    "2026-11-16",
  );
  expect(value.recordedLien).toEqual(cash("30000"));
  expect(value.unpledged).toEqual(cash("50000"));
  expect(value.immediateAvailability).toBe("NOT_DETERMINED");
});
