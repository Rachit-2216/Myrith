/** @vitest-environment jsdom */
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { FinancialDataTable, PageHeader, TextInput } from "./ui";
afterEach(cleanup);
it("counts selected visible rows when the filter changes", () => {
  const rows = [
    { id: "purchase", label: "Purchase" },
    { id: "transfer", label: "Transfer" },
  ];
  const columns = [
    {
      key: "label",
      label: "Record",
      render: (row: (typeof rows)[number]) => row.label,
      sortValue: (row: (typeof rows)[number]) => row.label,
    },
  ];
  const { rerender } = render(
    <FinancialDataTable
      label="Selection example"
      rows={rows}
      columns={columns}
      selectable
    />,
  );
  fireEvent.click(
    screen.getByRole("checkbox", { name: "Select record purchase" }),
  );
  expect(screen.getByText("1 selected in this view")).toBeTruthy();
  rerender(
    <FinancialDataTable
      label="Selection example"
      rows={[rows[1]!]}
      columns={columns}
      selectable
    />,
  );
  expect(screen.queryByText("1 selected in this view")).toBeNull();
  rerender(
    <FinancialDataTable
      label="Selection example"
      rows={rows}
      columns={columns}
      selectable
    />,
  );
  expect(
    (
      screen.getByRole("checkbox", {
        name: "Select record purchase",
      }) as HTMLInputElement
    ).checked,
  ).toBe(true);
});
it("keeps input names separate from help and error descriptions", () => {
  render(
    <TextInput
      label="Annual rate"
      description="Up to 20 percent"
      error="Use two decimal places"
    />,
  );
  const input = screen.getByRole("textbox", {
    name: "Annual rate",
  });
  expect(input.getAttribute("aria-describedby")).toBeTruthy();
  expect(
    document.getElementById(input.getAttribute("aria-describedby")!)
      ?.textContent,
  ).toBe("Use two decimal places");
});
it("focuses a heading when resolved route content mounts", () => {
  const { rerender } = render(<p>Loading destination</p>);
  rerender(
    <PageHeader
      title="Resolved route"
      description="Ready after a lazy module."
    />,
  );
  expect(document.activeElement).toBe(
    screen.getByRole("heading", { name: "Resolved route" }),
  );
});
