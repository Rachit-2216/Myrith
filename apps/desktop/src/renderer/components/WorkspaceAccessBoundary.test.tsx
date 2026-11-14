/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { WorkspaceAccessBoundary } from "./WorkspaceAccessBoundary";
afterEach(cleanup);
it("keeps protected children unmounted while locked or opening", () => {
  const mounted = vi.fn();
  function Records() {
    mounted();
    return <p>Protected records</p>;
  }
  const { rerender } = render(
    <WorkspaceAccessBoundary state="locked">
      <Records />
    </WorkspaceAccessBoundary>,
  );
  expect(mounted).not.toHaveBeenCalled();
  expect(screen.queryByText("Protected records")).toBeNull();
  rerender(
    <WorkspaceAccessBoundary state="unlocking">
      <Records />
    </WorkspaceAccessBoundary>,
  );
  expect(mounted).not.toHaveBeenCalled();
  rerender(
    <WorkspaceAccessBoundary state="unlocked">
      <Records />
    </WorkspaceAccessBoundary>,
  );
  expect(screen.getByText("Protected records")).toBeTruthy();
});
