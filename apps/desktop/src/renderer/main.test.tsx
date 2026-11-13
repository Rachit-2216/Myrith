/** @vitest-environment jsdom */
import { expect, it } from "vitest";

it("shows a static recovery screen when the React mount point is missing", async () => {
  document.body.replaceChildren();
  await import("./main");
  expect(document.body.textContent).toContain("MYRITH");
  expect(document.querySelector("h1")?.textContent).toBe(
    "Your workspace could not open.",
  );
  expect(document.body.textContent).toContain("Close and reopen MYRITH");
});
