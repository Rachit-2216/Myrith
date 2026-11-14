// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { WorkspaceProvider } from "../state/Workspace";
import Spending from "./Spending";
import Cards from "./Cards";
import Trips from "./Trips";
import Home from "./Home";
import Banking from "./Banking";
import Investments from "./Investments";
beforeAll(() => {
  vi.stubGlobal("CSS", { escape: (value: string) => value });
});
afterEach(cleanup);
const mount = (page: React.ReactNode) =>
  render(
    <WorkspaceProvider>
      <MemoryRouter>{page}</MemoryRouter>
    </WorkspaceProvider>,
  );
describe("core financial workbenches", () => {
  it("renders the reconciled overview without forecasts", () => {
    mount(<Home />);
    const reconciliation = screen.getByRole("region", {
      name: "Net worth reconciliation",
    });
    expect(within(reconciliation).getAllByText("₹24,80,000").length).toBe(2);
    expect(
      screen.getByRole("heading", { name: "Net worth, over time" }),
    ).toBeTruthy();
  });
  it("filters deposits and opens their source details", () => {
    mount(<Banking />);
    fireEvent.change(screen.getByRole("combobox", { name: "Account type" }), {
      target: { value: "deposit" },
    });
    expect(
      screen.queryByRole("button", { name: "View Everyday savings" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Deposit details" }));
    expect(
      within(screen.getByRole("dialog")).getByText(
        "Demo Meridian Bank · fictional",
      ),
    ).toBeTruthy();
  });
  it("shows exact historical gain context and filters investments", () => {
    mount(<Investments />);
    expect(
      screen.getByText("11.19% gain / cost · not annualised or live"),
    ).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox", { name: "Asset class" }), {
      target: { value: "Metals" },
    });
    const table = screen.getByRole("table", { name: "Investment holdings" });
    expect(within(table).getByText("Demo Gold Basket")).toBeTruthy();
    expect(within(table).queryByText("Demo Balanced Fund")).toBeNull();
  });
  it("keeps classifications out of spending and shows an empty November", () => {
    mount(<Spending />);
    expect(screen.getByRole("table", { name: "Transactions" })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Transfers" }));
    expect(screen.getByText("Transfer between demo accounts")).toBeTruthy();
    expect(screen.queryByText("Demo monthly rent")).toBeNull();
    fireEvent.change(
      screen.getByRole("combobox", { name: "Statement period" }),
      { target: { value: "2026-11" } },
    );
    expect(screen.getByText("No records for November")).toBeTruthy();
  });
  it("opens an honest import preview without file upload", () => {
    mount(<Spending />);
    fireEvent.click(
      screen.getByRole("button", { name: "Import Monthly Statements" }),
    );
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Monthly statement preview")).toBeTruthy();
    expect(dialog.querySelector("input[type=file]")).toBeNull();
  });
  it("converts fictional reward points correctly and validates the wallet balance", () => {
    mount(<Cards />);
    fireEvent.click(screen.getByRole("button", { name: "Explore DemoAir" }));
    expect(screen.getByText("6,000 receiving points")).toBeTruthy();
    fireEvent.change(
      screen.getByRole("spinbutton", { name: "Source points" }),
      { target: { value: "32001" } },
    );
    expect(
      screen.getByText("Enter no more than the selected wallet balance."),
    ).toBeTruthy();
  });
  it("changes trips and filters unpaid bookings", () => {
    mount(<Trips />);
    fireEvent.click(screen.getByRole("button", { name: "Select Spiti" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Booking status" }), {
      target: { value: "committed" },
    });
    expect(screen.getByText("Demo road transfer")).toBeTruthy();
    expect(screen.queryByText("Demo stay deposit")).toBeNull();
  });
});
