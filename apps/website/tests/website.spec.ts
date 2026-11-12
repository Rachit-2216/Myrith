import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("page hydrates cleanly and core concept controls work", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    /Your money\.\s*A clearer\s*perspective\./,
  );
  await page.getByRole("button", { name: /A new lens on banking/ }).click();
  await expect(
    page.getByRole("button", { name: /A new lens on investments/ }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Bring it together", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "See separate sources", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const preview = page.locator("#product");
  await preview.getByRole("button", { name: "Spending", exact: true }).click();
  await expect(
    preview.getByText("October, understood.", { exact: true }),
  ).toBeVisible();
  await preview.getByRole("button", { name: "Trips", exact: true }).click();
  await expect(preview.getByText("₹1,75,000", { exact: true })).toBeVisible();
  await preview.getByRole("button", { name: "Home", exact: true }).click();
  expect(errors).toEqual([]);
});

test("fictional rewards and Spending workflow give consistent output", async ({
  page,
}) => {
  await page.goto("/");
  const rewards = page.locator("#rewards");
  await expect(rewards.locator(".receiving-points strong")).toHaveText(
    "6,000miles",
  );
  await rewards.getByRole("button", { name: /Stillwater Hotels/ }).click();
  await expect(rewards.locator(".receiving-points strong")).toHaveText(
    "3,000hotel points",
  );
  await rewards.getByRole("button", { name: "9,000", exact: true }).click();
  await rewards.getByRole("button", { name: /Northstar Air/ }).click();
  await expect(rewards.locator(".receiving-points strong")).toHaveText(
    "18,000miles",
  );
  const spending = page.locator("#spending");
  await spending
    .getByRole("button", { name: /Import inside Spending/ })
    .click();
  await expect(
    spending.getByRole("heading", { name: "Import Monthly Statements" }),
  ).toBeVisible();
  await spending
    .getByRole("button", { name: "Next step", exact: true })
    .click();
  await expect(
    spending.getByText("Settlement, not another purchase expense.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator("input[type=file]")).toHaveCount(0);
});

test("Tywin approval is a scripted local demonstration and Lab stays separate", async ({
  page,
}) => {
  await page.goto("/");
  const tywin = page.locator("#tywin");
  await tywin
    .getByRole("button", { name: "Run the concept", exact: true })
    .click();
  await expect(
    tywin.getByText("Source: synthetic flight booking · payment #DEMO-01"),
  ).toBeVisible();
  await tywin
    .getByRole("button", {
      name: "Inspect a proposed statement link",
      exact: true,
    })
    .click();
  await tywin.getByRole("button", { name: "Reject", exact: true }).click();
  await expect(tywin.getByRole("status")).toContainText(
    "Proposal rejected. No change.",
  );
  await tywin.getByRole("button", { name: "Reset scripted demo" }).click();
  await tywin
    .getByRole("button", { name: "Run the concept", exact: true })
    .click();
  await tywin
    .getByRole("button", {
      name: "Inspect a proposed statement link",
      exact: true,
    })
    .click();
  await tywin
    .getByRole("button", { name: "Approve demo link", exact: true })
    .click();
  await expect(tywin.getByRole("status")).toContainText(
    "Recorded paid remains ₹85,000",
  );
  const slider = page.getByRole("slider", {
    name: "Hypothetical duration in years",
  });
  for (let i = 0; i < 5; i++) await slider.press("ArrowRight");
  await expect(page.locator("#wealth-lab .lab-value strong")).toHaveText(
    "₹3,17,217",
  );
  await expect(page.locator("#product")).not.toContainText("₹3,17,217");
  await expect(page.locator("textarea")).toHaveCount(0);
});

test("all routes, local links, metadata and honest release state", async ({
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
    const hrefs = await page
      .locator("a[href]")
      .evaluateAll((els) => els.map((e) => e.getAttribute("href") || ""));
    for (const href of [...new Set(hrefs)]) {
      if (href.startsWith("#"))
        expect(
          await page.locator(`[id="${href.slice(1)}"]`).count(),
          `${route}${href}`,
        ).toBeGreaterThan(0);
    }
    expect(
      new URL((await page.locator("link[rel=canonical]").getAttribute("href"))!)
        .href,
    ).toBe(new URL(route, "https://myrith.vercel.app").href);
  }
  await page.goto("/download");
  await expect(
    page.getByText("DESKTOP APPLICATION / IN DEVELOPMENT"),
  ).toBeVisible();
  await expect(page.locator('a[href*="/releases/download/"]')).toHaveCount(0);
  expect(
    (await request.get("/opengraph-image")).headers()["content-type"],
  ).toContain("image/png");
  expect((await request.get("/sitemap.xml")).status()).toBe(200);
  expect((await request.get("/robots.txt")).status()).toBe(200);
  expect((await request.get("/no-such-page")).status()).toBe(404);
});

test("mobile navigation supports keyboard, closes and preserves useful previews", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Open menu", exact: true });
  await menu.click();
  await expect(
    page.getByRole("navigation", { name: "Mobile navigation" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Close menu", exact: true })
    .press("Escape");
  await expect(menu).toHaveAttribute("aria-expanded", "false");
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

test("responsive layouts and reduced motion render without overflow", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      `${width}px overflow`,
    ).toBe(true);
    expect(
      await page
        .locator("html")
        .evaluate((e) => getComputedStyle(e).scrollBehavior),
    ).toBe("auto");
  }
});

test("homepage and supporting routes pass serious accessibility checks", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  test.setTimeout(90000);
  for (const route of [
    "/",
    "/features",
    "/download",
    "/docs",
    "/privacy",
    "/changelog",
  ]) {
    await page.goto(route);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    if (route === "/") {
      for (const selector of [
        "#connected",
        "#product",
        "#investments",
        "#rewards",
        "#spending",
        "#trips",
        "#wealth-lab",
        "#tywin",
        "#privacy",
        ".connections-section",
        ".faq-section",
        ".final-cta",
      ]) {
        await page.locator(selector).scrollIntoViewIfNeeded();
        const section = await new AxeBuilder({ page })
          .include(selector)
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze();
        results.violations.push(...section.violations);
      }
    }
    expect(
      results.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious",
      ),
      JSON.stringify(
        results.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          nodes: v.nodes.map((n) => n.target),
        })),
      ),
    ).toEqual([]);
  }
});

test("capture genuine website review assets", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.screenshot({
    path: "../../local-qa/website-desktop.png",
    animations: "disabled",
  });
  await page.locator("#rewards").scrollIntoViewIfNeeded();
  await page.screenshot({
    path: "../../local-qa/website-rewards.png",
    animations: "disabled",
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.screenshot({
    path: "../../local-qa/website-mobile.png",
    animations: "disabled",
  });
});
