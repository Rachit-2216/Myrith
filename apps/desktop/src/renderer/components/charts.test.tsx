/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Chart, type ChartDatum } from "./charts";

const data: readonly ChartDatum[] = [
  {
    label: "September",
    value: { currency: "INR", minorUnits: "900719925474099312345" },
  },
  {
    label: "October",
    value: { currency: "INR", minorUnits: "900719925474099312346" },
  },
];
afterEach(cleanup);
describe("financial charts", () => {
  it("shows honest loading and empty states without an invented chart", () => {
    const { rerender } = render(<Chart title="Net worth" data={[]} loading />);
    expect(screen.getByRole("status").textContent).toContain(
      "Loading Net worth",
    );
    rerender(<Chart title="Net worth" data={[]} />);
    expect(screen.getByText("No chart data yet")).toBeTruthy();
    expect(screen.queryByRole("group")).toBeNull();
  });
  it("retains exact minor-unit precision in its accessible table", () => {
    render(<Chart title="Net worth" data={data} kind="area" />);
    fireEvent.click(screen.getByText("View exact chart data"));
    const table = screen.getByRole("table", { name: "Net worth data" });
    expect(table.textContent).toContain("₹90,07,19,92,54,74,09,93,123.45 INR");
    expect(table.textContent).toContain("₹90,07,19,92,54,74,09,93,123.46 INR");
  });
  it("supports keyboard movement between marks and announces exact focused values", () => {
    render(<Chart title="Net worth" data={data} kind="line" />);
    const first = screen.getByRole("img", { name: /September:/ });
    fireEvent.focus(first);
    expect(screen.getByRole("status").textContent).toContain("September");
    fireEvent.keyDown(first, { key: "ArrowRight" });
    expect(document.activeElement?.getAttribute("aria-label")).toContain(
      "October:",
    );
    expect(screen.getByRole("status").textContent).toContain("October");
  });
  it("uses a table for mixed currencies and refuses negative donut allocations", () => {
    const { rerender } = render(
      <Chart
        title="Mixed"
        data={[
          data[0]!,
          { label: "USD", value: { currency: "USD", minorUnits: "100" } },
        ]}
      />,
    );
    expect(screen.getByRole("table", { name: "Mixed data" })).toBeTruthy();
    expect(screen.getByText("These values need a table")).toBeTruthy();
    rerender(
      <Chart
        title="Credits"
        kind="donut"
        data={[
          { label: "Credit", value: { currency: "INR", minorUnits: "-100" } },
        ]}
      />,
    );
    expect(
      screen.getByText(
        "An allocation chart requires non-negative values and a positive total.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("table", { name: "Credits data" })).toBeTruthy();
  });
  it("draws finite bar coordinates for zero and negative balances", () => {
    const { container } = render(
      <Chart
        title="Balances"
        kind="bar"
        data={[
          { label: "Zero", value: { currency: "INR", minorUnits: "0" } },
          { label: "Credit", value: { currency: "INR", minorUnits: "-100" } },
        ]}
      />,
    );
    const bars = container.querySelectorAll("rect");
    expect(bars.length).toBe(2);
    for (const bar of bars)
      expect(Number.isFinite(Number(bar.getAttribute("height")))).toBe(true);
  });
});
