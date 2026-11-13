import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("workspace hydrates, source inspector and keyboard modules work", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(
    "Your financial life. Connected.",
  );
  const app = page.locator("#workspace");
  await expect(
    app.getByText("₹24,80,000", { exact: true }).first(),
  ).toBeVisible();
  const rect = await app.boundingBox();
  expect(rect!.y + rect!.height).toBeLessThanOrEqual(768);
  await app.getByRole("button", { name: "Hide sources", exact: true }).click();
  await expect(
    app.getByRole("button", { name: "View sources", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");
  await app.getByRole("button", { name: /Everyday account HDFC/ }).click();
  await expect(app.locator(".source-panel")).toContainText("Account statement");
  await app.getByRole("tab", { name: "Home", exact: true }).press("ArrowRight");
  await expect(
    app.getByRole("tab", { name: "Banking", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await app.getByRole("button", { name: /Reserve deposit ICICI/ }).click();
  await expect(app.locator(".detail-panel")).toContainText("18 Feb 2027");
  await app.getByRole("tab", { name: "Spending", exact: true }).click();
  await expect(app.getByText("₹42,850", { exact: true })).toBeVisible();
  await app.getByRole("tab", { name: "Investments", exact: true }).click();
  await app.getByRole("button", { name: /Cash 20%/ }).click();
  await expect(app.locator(".holding-detail")).toContainText(
    "Separate from your banking balances",
  );
  expect(errors).toEqual([]);
});

test("monthly statement reconciliation stays consistent across views", async ({
  page,
}) => {
  await page.goto("/");
  const spending = page.locator("#spending");
  await spending
    .getByRole("button", { name: "Keep one entry", exact: true })
    .click();
  await expect(spending).toContainText("Travel purchase retained once");
  await expect(spending.locator(".statement-summary>strong")).toHaveText(
    "₹42,850",
  );
  await spending
    .getByRole("button", { name: "See the breakdown", exact: true })
    .click();
  await spending
    .getByRole("combobox", { name: "Spending category" })
    .selectOption("Travel");
  await expect(spending.locator(".spend-bars")).toContainText("₹12,400");
  await expect(spending.locator(".spend-bars>div")).toHaveCount(1);
  const app = page.locator("#workspace");
  await app.getByRole("tab", { name: "Spending", exact: true }).click();
  await app
    .getByRole("button", { name: "2 Review & reconcile", exact: true })
    .click();
  await expect(app).toContainText("Travel purchase retained once");
  const tywin = page.locator("#tywin");
  await tywin
    .getByRole("button", {
      name: "What counts as October spending?",
      exact: true,
    })
    .click();
  await expect(tywin.locator(".answer-body")).toContainText(
    "resolved and counted once",
  );
  await expect(page.locator('input[type="file"],textarea')).toHaveCount(0);
});

test("INFINIA route applies the booking cap and cashback minimum", async ({
  page,
}) => {
  await page.goto("/");
  const rewards = page.locator("#rewards");
  await expect(rewards.locator(".redemption-values")).toContainText("₹3,000");
  await expect(rewards.locator(".redemption-values")).toContainText("₹900");
  await rewards.getByRole("button", { name: "9,000", exact: true }).click();
  await expect(rewards.locator(".redemption-values")).toContainText("₹3,500");
  await expect(rewards.locator(".booking-cap")).toContainText("₹1,500");
  await expect(rewards).toContainText("5,500 points remain");
  await rewards.getByRole("button", { name: "1,000", exact: true }).click();
  await expect(rewards.locator(".redemption-values")).toContainText(
    "Below cashback minimum",
  );
  await expect(rewards.locator(".redemption-values")).not.toContainText("₹300");
  await expect(
    rewards.getByRole("link", { name: "Issuer terms" }),
  ).toHaveAttribute("href", /hdfc.bank.in/);
});

test("trip changes reach Tywin, approval links evidence without a new payment", async ({
  page,
}) => {
  await page.goto("/");
  const trip = page.locator("#trips"),
    tywin = page.locator("#tywin");
  await trip
    .getByRole("button", { name: "Increase trip budget by 25000" })
    .click();
  await expect(trip.locator(".trip-totals")).toContainText("₹2,00,000");
  await expect(tywin.locator(".answer-body")).toContainText("₹2,00,000");
  await tywin
    .getByRole("button", { name: "Inspect evidence", exact: true })
    .click();
  await expect(tywin.locator(".evidence-box")).toContainText("₹3,25,000");
  await tywin
    .getByRole("button", { name: "Review a proposed record link", exact: true })
    .click();
  await tywin.getByRole("button", { name: "Reject", exact: true }).click();
  await expect(tywin.getByRole("status")).toContainText("No record changed");
  await tywin.getByRole("button", { name: "Reset", exact: true }).click();
  await tywin
    .getByRole("button", { name: "Review a proposed record link", exact: true })
    .click();
  await tywin
    .getByRole("button", { name: "Approve link", exact: true })
    .click();
  await expect(tywin.getByRole("status")).toContainText(
    "Recorded paid remains ₹85,000",
  );
  await expect(trip).toContainText(
    "September statement entry linked to PAY-01",
  );
  await expect(trip.locator(".trip-totals")).toContainText("₹85,000");
  const app = page.locator("#workspace");
  await app.getByRole("tab", { name: "Trips & Goals", exact: true }).click();
  await expect(app.locator(".trip-budget-head")).toContainText("₹3,25,000");
  const slider = page.getByRole("slider", {
    name: "Hypothetical duration in years",
  });
  for (let i = 0; i < 5; i++) await slider.press("ArrowRight");
  await expect(page.locator(".lab-outcome strong")).toHaveText("₹3,17,217");
  await expect(app).not.toContainText("₹3,17,217");
});

test("supporting routes, links and footer disclosure remain coherent", async ({
  page,
  request,
}) => {
  for (const route of [
    "/",
    "/features",
    "/download",
    "/docs",
    "/privacy",
    "/changelog",
  ]) {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.locator("footer")).toContainText(
      "under development and is not fully available yet",
    );
    await expect(page.locator("main")).not.toContainText(
      /under development|not fully available|synthetic|prototype|coming soon|planned desktop/i,
    );
    const links = await page
      .locator("a[href]")
      .evaluateAll((els) => els.map((e) => e.getAttribute("href") || ""));
    for (const href of new Set(links)) {
      if (href.startsWith("#"))
        expect(
          await page.locator(`[id="${href.slice(1)}"]`).count(),
        ).toBeGreaterThan(0);
    }
    expect(
      new URL((await page.locator("link[rel=canonical]").getAttribute("href"))!)
        .pathname,
    ).toBe(route);
    await expect(page.locator('a[href*="/releases/download/"]')).toHaveCount(0);
  }
  expect(
    (await request.get("/opengraph-image")).headers()["content-type"],
  ).toContain("image/png");
  expect((await request.get("/sitemap.xml")).status()).toBe(200);
  expect((await request.get("/robots.txt")).status()).toBe(200);
  expect((await request.get("/not-a-page")).status()).toBe(404);
});

test("phone navigation and recomposed modules work without horizontal scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Open menu", exact: true });
  const header = page.locator(".site-header");
  const before = await header.boundingBox();
  await menu.click();
  await expect(
    page.getByRole("navigation", { name: "Mobile navigation" }),
  ).toBeVisible();
  expect((await header.boundingBox())!.height).toBe(before!.height);
  await page
    .getByRole("button", { name: "Close menu", exact: true })
    .press("Escape");
  await expect(menu).toBeFocused();
  const selector = page.getByRole("combobox", { name: "Workspace module" });
  for (const name of [
    "Banking",
    "Spending",
    "Investments",
    "Cards & Rewards",
    "Trips & Goals",
    "Home",
  ]) {
    await selector.selectOption(name);
    await expect(selector).toHaveValue(name);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await menu.click();
  await page
    .getByRole("navigation", { name: "Mobile navigation" })
    .getByRole("link", { name: "Features", exact: true })
    .click();
  await expect(page).toHaveURL(/\/features$/);
  await expect(
    page.getByRole("button", { name: "Open menu", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");
});

test("responsive widths and reduced motion keep content readable", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [360, 390, 768, 1024, 1366, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `${width}px overflow`,
    ).toBe(true);
    expect(
      await page
        .locator("html")
        .evaluate((e) => getComputedStyle(e).scrollBehavior),
    ).toBe("auto");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});

test("all routes and interactive panels meet accessibility checks", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const route of [
    "/",
    "/features",
    "/download",
    "/docs",
    "/privacy",
    "/changelog",
  ]) {
    await page.goto(route);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      result.violations,
      JSON.stringify(
        result.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
      ),
    ).toEqual([]);
  }
  await page.goto("/");
  for (const name of [
    "Banking",
    "Spending",
    "Investments",
    "Cards & Rewards",
    "Trips & Goals",
  ]) {
    await page
      .locator("#workspace")
      .getByRole("tab", { name, exact: true })
      .click();
    await expect(page.locator("#workspace [role=tabpanel]")).toContainText(
      name === "Trips & Goals" ? "TRIPS & GOALS" : name.toUpperCase(),
    );
    const result = await new AxeBuilder({ page })
      .include("#workspace")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      result.violations,
      JSON.stringify(
        result.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
      ),
    ).toEqual([]);
  }
});

test("normal and reduced-motion routes hydrate without console errors", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  for (const reducedMotion of ["reduce", "no-preference"] as const) {
    await page.emulateMedia({ reducedMotion });
    for (const route of [
      "/",
      "/download",
      "/features",
      "/privacy",
      "/docs",
      "/changelog",
    ]) {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.getByRole("link", { name: "Skip to content" }).focus();
      await page.getByRole("link", { name: "Skip to content" }).press("Tab");
    }
  }
  expect(errors).toEqual([]);
});
