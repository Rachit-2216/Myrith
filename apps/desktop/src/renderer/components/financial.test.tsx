/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import {
  BudgetProgress,
  ChangeIndicator,
  CreditCardVisual,
  CurrencyDisplay,
  SourceStatus,
} from "./financial";
import type { Money } from "../types/workspace";

const amount = (minorUnits: string): Money => ({ currency: "INR", minorUnits });
afterEach(cleanup);
describe("financial components", () => {
  it("keeps the full exact accessible amount alongside compact text", () => {
    render(
      <CurrencyDisplay
        value={amount("900719925474099312345")}
        compact
        status="stale"
      />,
    );
    const exact = screen.getByText(
      "₹90,07,19,92,54,74,09,93,123.45 INR, stale value",
    );
    expect(exact.className).toBe("sr-only");
    expect(exact.parentElement?.getAttribute("data-value-status")).toBe(
      "stale",
    );
    expect(
      exact.parentElement?.firstElementChild?.getAttribute("aria-hidden"),
    ).toBe("true");
  });
  it("distinguishes missing and zero amounts", () => {
    render(
      <>
        <CurrencyDisplay value={null} />
        <CurrencyDisplay value={amount("0")} />
      </>,
    );
    expect(screen.getByText("Value not provided")).toBeTruthy();
    expect(screen.getByText("₹0.00 INR")).toBeTruthy();
  });
  it("clamps an over-budget visual meter while announcing the real percentage", () => {
    render(
      <BudgetProgress
        label="Dining"
        spent={amount("12500")}
        budget={amount("10000")}
      />,
    );
    const progress = screen.getByRole("progressbar", { name: "Dining" });
    expect(progress.getAttribute("aria-valuenow")).toBe("100");
    expect(progress.getAttribute("aria-valuetext")).toContain(
      "Over budget, 125.0%",
    );
    expect(progress.getAttribute("aria-valuetext")).toContain(
      "₹125.00 INR of ₹100.00 INR",
    );
  });
  it("labels net credits and unavailable budgets without negative progress", () => {
    const { rerender } = render(
      <BudgetProgress
        label="Refunds"
        spent={amount("-100")}
        budget={amount("10000")}
      />,
    );
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(
      "0",
    );
    expect(
      screen.getByRole("progressbar").getAttribute("aria-valuetext"),
    ).toContain("Net credit");
    rerender(
      <BudgetProgress
        label="Refunds"
        spent={amount("100")}
        budget={amount("0")}
      />,
    );
    expect(
      screen.getByRole("progressbar").getAttribute("aria-valuenow"),
    ).toBeNull();
    expect(
      screen.getByRole("progressbar").getAttribute("aria-valuetext"),
    ).toContain("Budget unavailable");
  });
  it("uses exact minor units for one-paise overspend and credit boundaries", () => {
    const { rerender } = render(
      <BudgetProgress
        label="Boundary"
        spent={amount("10001")}
        budget={amount("10000")}
      />,
    );
    expect(
      screen.getByRole("progressbar").getAttribute("aria-valuetext"),
    ).toContain("₹100.01 INR of ₹100.00 INR. Over budget");
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(
      "100",
    );
    rerender(
      <BudgetProgress
        label="Boundary"
        spent={amount("-1")}
        budget={amount("10000")}
      />,
    );
    expect(
      screen.getByRole("progressbar").getAttribute("aria-valuetext"),
    ).toContain("-₹0.01 INR of ₹100.00 INR. Net credit");
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(
      "0",
    );
    rerender(
      <BudgetProgress
        label="Boundary"
        spent={amount("10000")}
        budget={amount("10000")}
      />,
    );
    expect(
      screen.getByRole("progressbar").getAttribute("aria-valuetext"),
    ).toContain("Budget used");
    expect(
      screen.getByRole("progressbar").getAttribute("aria-valuetext"),
    ).not.toContain("Over budget");
    rerender(
      <BudgetProgress
        label="Boundary"
        spent={amount("0")}
        budget={amount("10000")}
      />,
    );
    expect(
      screen.getByRole("progressbar").getAttribute("aria-valuetext"),
    ).toContain("Budget used");
    expect(
      screen.getByRole("progressbar").getAttribute("aria-valuetext"),
    ).not.toContain("Net credit");
  });
  it("communicates change direction and freshness in text", () => {
    render(
      <>
        <ChangeIndicator value={-2.5} />
        <SourceStatus
          source={{ label: "Statement", asOf: "2026-11-12", status: "unknown" }}
        />
      </>,
    );
    expect(screen.getByText("Decrease", { exact: false })).toBeTruthy();
    expect(screen.getByText("-2.5%")).toBeTruthy();
    expect(screen.getByText("Freshness unknown")).toBeTruthy();
  });
  it("labels original card art as an illustration with no invented card number", () => {
    render(
      <CreditCardVisual
        issuer="amex"
        card={{
          id: "sample",
          name: "Platinum Travel",
          due: amount("12345"),
          dueDate: "2026-11-15",
          points: 100,
          description: "Synthetic card",
        }}
      />,
    );
    expect(screen.getByRole("article").getAttribute("aria-label")).toContain(
      "illustrative card art",
    );
    expect(screen.getByText("AMERICAN EXPRESS")).toBeTruthy();
    expect(screen.getByText("ILLUSTRATION")).toBeTruthy();
  });
});
