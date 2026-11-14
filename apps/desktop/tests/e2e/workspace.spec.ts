import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { test } from "./fixtures";
const destinations = [
  ["/", "Your financial perspective"],
  ["/banking", "Banking"],
  ["/spending", "Spending"],
  ["/investments", "Investments"],
  ["/cards", "Cards & Rewards"],
  ["/trips", "Trips & Goals"],
  ["/wealth-lab", "Wealth Lab"],
  ["/market", "Market Intelligence"],
  ["/household", "Household"],
  ["/tywin", "Tywin"],
  ["/reports", "Reports"],
  ["/connections", "Connections"],
  ["/settings", "Settings"],
] as const;
for (const theme of ["dark", "light"] as const) {
  test(`all destinations work offline in ${theme} theme with accessible settled screens`, async ({
    desktop,
  }, info) => {
    const { app, page } = desktop;
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.context().setOffline(true);
    const observations = [];
    await page.evaluate((value) => {
      document.documentElement.dataset.theme = value;
    }, theme);
    for (const [path, title] of destinations) {
      const start = performance.now();
      await page.evaluate((path) => {
        location.hash = path;
      }, path);
      await expect(
        page.getByRole("heading", { level: 1, name: title, exact: true }),
      ).toBeVisible();
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => Number.isFinite(a.effect?.getTiming().iterations))
            .map((a) => a.finished.catch(() => undefined)),
        ),
      );
      await expect(
        page.getByRole("navigation", { name: "Main navigation" }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const axe = await new AxeBuilder({ page })
        .setLegacyMode()
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(axe.violations, `${theme} ${path} accessibility`).toEqual([]);
      observations.push({
        theme,
        path,
        routeReadyMs: Math.round(performance.now() - start),
      });
      await page.screenshot({
        path: info.outputPath(
          `${theme}-${path === "/" ? "home" : path.slice(1)}.png`,
        ),
      });
    }
    const metrics = await app.evaluate(({ BrowserWindow }) => ({
      memory: process.memoryUsage(),
      renderer: BrowserWindow.getAllWindows()[0]?.webContents.getURL(),
    }));
    await info.attach("route-and-memory-observations", {
      body: Buffer.from(
        JSON.stringify(
          {
            observations,
            metrics,
            notes:
              "Timings include route test and accessibility scan, not isolated production benchmarks.",
          },
          null,
          2,
        ),
      ),
      contentType: "application/json",
    });
    expect(errors).toEqual([]);
  });
}

test("history, reload, route fallback, keyboard palette and safe preferences work", async ({
  desktop,
}) => {
  const { page } = desktop;
  await page.getByRole("link", { name: "Banking", exact: true }).click();
  await expect(page).toHaveURL(/#\/banking$/);
  await page.getByRole("link", { name: "Spending", exact: true }).click();
  await page.getByRole("button", { name: "Go back", exact: true }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Banking", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Go forward", exact: true }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Spending", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { level: 1, name: "Spending", exact: true }),
  ).toBeVisible();
  const trigger = page.getByRole("button", { name: "Find anything" });
  await trigger.click();
  const search = page.getByRole("combobox", {
    name: "Search pages and commands",
  });
  await search.fill("investment");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { level: 1, name: "Investments", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Control+k");
  await expect(search).toBeVisible();
  await search.fill("no such command");
  await expect(page.getByText("No matching commands")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await page.keyboard.press("Control+b");
  await expect(page.locator(".app-shell")).toHaveClass(/sidebar-collapsed/);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator(".app-shell")).toHaveClass(/sidebar-collapsed/);
  await page.getByRole("link", { name: "Skip to workspace" }).focus();
  const hash = await page.evaluate(() => location.hash);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  expect(await page.evaluate(() => location.hash)).toBe(hash);
  await page.evaluate(() => {
    location.hash = "/missing-destination";
  });
  await expect(
    page.getByRole("heading", { name: "That page is not here" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Go to Home" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Your financial perspective" }),
  ).toBeVisible();
  const stored = await page.evaluate(() =>
    Object.keys(localStorage).map((key) => ({
      key,
      value: JSON.parse(localStorage.getItem(key)!),
    })),
  );
  expect(stored).toEqual([
    {
      key: "myrith.ui.preferences.v1",
      value: {
        version: 1,
        theme: "light",
        collapsed: true,
        density: "comfortable",
        locale: "en-IN",
      },
    },
  ]);
});
test("compact window layouts, empty mode and overlays preserve keyboard access", async ({
  desktop,
}, info) => {
  const { app, page } = desktop;
  for (const [width, height] of [
    [980, 680],
    [1024, 768],
    [1280, 800],
    [1440, 900],
    [1920, 1080],
  ]) {
    await app.evaluate(
      ({ BrowserWindow }, size) =>
        BrowserWindow.getAllWindows()[0]?.setSize(size.width, size.height),
      { width: width!, height: height! },
    );
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
    for (const [path, title] of destinations) {
      await page.evaluate((path) => {
        location.hash = path;
      }, path);
      await expect(
        page.getByRole("heading", { level: 1, name: title, exact: true }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () =>
            document.querySelector(".main-content")!.scrollWidth <=
            document.querySelector(".main-content")!.clientWidth,
        ),
      ).toBe(true);
    }
    await page.screenshot({
      path: info.outputPath(`window-${width}x${height}.png`),
    });
  }
  await page
    .getByRole("button", { name: "Ask Tywin", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("dialog", { name: "Tywin", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("combobox", { name: "Workspace content" })
    .selectOption("empty");
  await page.getByRole("link", { name: "Banking", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Your workspace starts here" }),
  ).toBeVisible();
  await expect(page.getByText("Everyday savings", { exact: true })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Explore demonstration" }).click();
  await expect(
    page.getByRole("heading", { name: "Everyday savings", exact: true }),
  ).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(
    await page
      .locator(".route-content")
      .evaluate((el) => getComputedStyle(el).animationName),
  ).toBe("none");
});

test("keeps saved UI references and submitted Tywin questions stable during navigation", async ({
  desktop,
}) => {
  const { page } = desktop;
  const go = async (path: string) => {
    await page.evaluate((p) => {
      location.hash = p;
    }, path);
  };
  await page
    .getByRole("link", { name: "Market Intelligence", exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Market Intelligence",
      exact: true,
    }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Read note" }).first().click();
  await page
    .getByRole("button", { name: "Save demo note", exact: true })
    .click();
  await page.keyboard.press("Escape");
  await go("/");
  await go("/market");
  await page.getByRole("tab", { name: "Saved (1)", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "Reading an allocation drift",
      exact: true,
    }),
  ).toBeVisible();
  await go("/reports");
  await page.getByRole("button", { name: "Save preview reference" }).click();
  await go("/");
  await go("/reports");
  await expect(
    page.getByText(/Historical net worth · 2026-06-01/),
  ).toBeVisible();
  await go("/tywin");
  await page
    .getByRole("button", { name: "Explain my net worth", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Your question", exact: true })
    .fill("Review the Kyoto budget");
  await expect(page.locator(".message-user")).toHaveText(
    "Explain my net worth",
  );
  await page.getByRole("button", { name: "Review proposed action" }).click();
  await page
    .getByRole("button", { name: "Pin demo explanation", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "Pinned explanation" }),
  ).toBeVisible();
  await go("/");
  await go("/tywin");
  await expect(
    page.getByRole("region", { name: "Pinned explanation" }),
  ).toContainText("Explain my net worth");
  await go("/wealth-lab");
  for (const rate of ["8.03", "0.07", "1.10", "19.99"]) {
    await page
      .getByRole("spinbutton", { name: "Nominal annual rate · %", exact: true })
      .fill(rate);
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "One path through the assumptions" }),
    ).toBeVisible();
  }
  await page.getByRole("button", { name: "Compare assumptions" }).click();
  await expect(page.getByText("Lower rate · 17.99%")).toBeVisible();
});

test("production dialogs trap and restore focus and never inject blocked styles", async ({
  desktop,
}) => {
  const { page } = desktop;
  await page.evaluate(() => {
    Reflect.set(window, "__uiCsp", []);
    document.addEventListener("securitypolicyviolation", (event) =>
      (Reflect.get(window, "__uiCsp") as string[]).push(
        event.violatedDirective,
      ),
    );
    location.hash = "/spending";
  });
  const trigger = page.getByRole("button", {
    name: "Import Monthly Statements",
    exact: true,
  });
  await trigger.click();
  const dialog = page.getByRole("dialog", {
    name: "Monthly statement preview",
  });
  await expect(dialog).toBeVisible();
  expect(await dialog.locator("input[type=file]").count()).toBe(0);
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("Tab");
    expect(
      await dialog.evaluate((el) => el.contains(document.activeElement)),
    ).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await page.getByRole("checkbox", { name: "Select record tx-food-1" }).check();
  await expect(page.getByText("1 selected in this view")).toBeVisible();
  await page.getByRole("tab", { name: "Transfers", exact: true }).click();
  await expect(page.getByText("1 selected in this view")).toHaveCount(0);
  await page.evaluate(() => {
    location.hash = "/cards";
  });
  await page
    .getByRole("button", { name: "Explore DemoAir", exact: true })
    .click();
  await expect(page.getByText("6,000 receiving points")).toBeVisible();
  await page
    .getByRole("spinbutton", { name: "Source points", exact: true })
    .fill("32001");
  await expect(page.getByRole("alert")).toContainText(
    "selected wallet balance",
  );
  expect(await page.evaluate(() => Reflect.get(window, "__uiCsp"))).toEqual([]);
  expect(await page.locator("style").count()).toBe(0);
  await expect(page.locator("link#react-aria-pressable-style")).toHaveCount(1);
});
