import { expect, it } from "vitest";
import * as banking from "../src/index";
it("provides strict scoped Banking metadata validation", () => {
  expect(banking).toHaveProperty("validateInstitution");
  expect(banking).toHaveProperty("validateBankingAccount");
  expect(banking).toHaveProperty("validateBankingCommand");
});
it("provides evidence-limited deposits, schedules, liquidity and totals", () => {
  for (const name of [
    "validateFdTerms",
    "validateRdTerms",
    "validateContribution",
    "deriveContributedPrincipal",
    "rdSchedule",
    "bankingLiquidity",
    "bankingTotals",
  ])
    expect(banking).toHaveProperty(name);
});
