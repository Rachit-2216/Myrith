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
  await rewards.getByRole("button", { name: "INFINIA", exact: true }).click();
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
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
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
  for (const width of [320, 360, 390, 768, 1024, 1366, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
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

test("scroll tour fits every desktop scene, reverses and yields to manual interaction", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const modules = [
    "Home",
    "Banking",
    "Spending",
    "Investments",
    "Cards & Rewards",
    "Trips & Goals",
  ];
  for (const size of [
    { width: 1200, height: 740 },
    { width: 1366, height: 768 },
    { width: 1536, height: 752 },
    { width: 1920, height: 900 },
  ]) {
    await page.setViewportSize(size);
    await page.goto("/");
    const tour = page.locator(".hero-tour");
    await expect(tour).toHaveAttribute("data-tour-enabled", "true");
    for (const i of [0, 1, 2, 3, 4, 5, 3, 1, 0]) {
      await page.evaluate((index) => {
        const el = document.querySelector(".hero-tour")!;
        const top = el.getBoundingClientRect().top + scrollY;
        window.scrollTo({
          top: top + ((el.clientHeight - innerHeight) * (index + 0.45)) / 6,
          behavior: "instant",
        });
      }, i);
      await expect(tour).toHaveAttribute("data-active-scene", modules[i]);
      const bounds = await page.locator("#workspace").evaluate((el) => {
        const frame = el.getBoundingClientRect();
        const content = el.querySelector(".workspace-scene")!;
        const bottom = el
          .querySelector(".workspace-bottom")!
          .getBoundingClientRect().top;
        const overflow = [
          ...content.querySelectorAll(
            "button,select,input,h3,p,strong,.fine-print",
          ),
        ]
          .filter(
            (e) =>
              e.getClientRects().length &&
              getComputedStyle(e).visibility !== "hidden",
          )
          .filter((e) => e.getBoundingClientRect().bottom > bottom + 2)
          .map((e) => e.textContent?.slice(0, 60));
        return {
          top: frame.top,
          bottom: frame.bottom,
          overflow,
          horizontal:
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth,
        };
      });
      expect(bounds.top).toBeGreaterThanOrEqual(69);
      expect(bounds.bottom).toBeLessThanOrEqual(size.height - 25);
      expect(
        bounds.overflow,
        `${size.width} ${modules[i]} clipped content`,
      ).toEqual([]);
      expect(bounds.horizontal).toBe(false);
      if (i === 4) {
        const wallet = page.locator("#workspace");
        const face = await wallet.locator(".front-card").boundingBox();
        await page.mouse.click(
          face!.x + face!.width / 2,
          face!.y + face!.height / 2,
        );
        await expect(
          page.getByRole("button", { name: "Resume scroll tour" }),
        ).toBeVisible();
        for (const name of ["INFINIA", "Axis ATLAS", "Amex"]) {
          await wallet.getByRole("button", { name, exact: true }).click();
          if (name === "INFINIA")
            await wallet
              .getByRole("button", { name: "9,000", exact: true })
              .click();
          const fits = await wallet.evaluate((el) => {
            const edge = el
              .querySelector(".workspace-bottom")!
              .getBoundingClientRect().top;
            return [
              ...el.querySelectorAll(
                ".wallet-detail button,.wallet-detail p,.wallet-detail strong",
              ),
            ]
              .filter((e) => e.getClientRects().length)
              .every((e) => e.getBoundingClientRect().bottom <= edge + 2);
          });
          expect(fits, `${name} expanded details must fit`).toBe(true);
        }
        await wallet
          .getByRole("button", { name: "Close card details" })
          .click();
        await page.getByRole("button", { name: "Resume scroll tour" }).click();
        await expect(tour).toHaveAttribute("data-tour-seeking", "false");
      }
    }
    await page
      .locator("#workspace")
      .getByRole("tab", { name: "Cards & Rewards", exact: true })
      .click();
    await expect(tour).toHaveAttribute("data-tour-seeking", "false");
    await expect(tour).toHaveAttribute("data-tour-paused", "false");
    await page.mouse.wheel(0, 600);
    await expect(tour).toHaveAttribute("data-active-scene", "Trips & Goals");
    await page.getByRole("link", { name: "Skip tour", exact: true }).click();
    await expect(page).toHaveURL(/#connected$/);
  }
  await page.setViewportSize({ width: 1100, height: 680 });
  await page.goto("/");
  await expect(page.locator(".hero-tour")).toHaveAttribute(
    "data-tour-enabled",
    "false",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".hero-tour")).toHaveAttribute(
    "data-tour-enabled",
    "false",
  );
  expect((await page.locator(".hero-tour").boundingBox())!.height).toBeLessThan(
    1200,
  );
});

test("issuer-aware wallet opens, converts and returns keyboard focus", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const wallet = page.locator("#rewards");
  await expect(wallet.locator(".wallet-detail")).toHaveCount(0);
  for (const name of ["INFINIA", "Axis ATLAS", "Amex"]) {
    await wallet.getByRole("button", { name, exact: true }).click();
    await expect(wallet.locator(".wallet-detail")).toBeVisible();
    if (name === "INFINIA") {
      await wallet
        .getByRole("button", { name: "Transfer partners", exact: true })
        .click();
      await wallet
        .getByRole("button", { name: "Accor Live Limitless", exact: true })
        .click();
      await expect(wallet.locator(".transfer-equation")).toContainText("1,500");
    } else {
      await expect(wallet.locator(".transfer-equation")).toContainText(
        name === "Amex" ? "Membership Rewards points" : "EDGE Miles",
      );
      await expect(wallet.locator(".transfer-equation")).toContainText(
        name === "Amex" ? "3,000" : "6,000",
      );
    }
    const result = await new AxeBuilder({ page })
      .include("#rewards")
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
  await expect(wallet).toContainText("expired promotional bonus is excluded");
  await wallet
    .getByRole("button", { name: "Close card details" })
    .press("Escape");
  await expect(
    wallet.getByRole("button", {
      name: "Amex",
      exact: true,
    }),
  ).toBeFocused();
  await page.setViewportSize({ width: 390, height: 844 });
  await wallet.getByRole("button", { name: "Axis ATLAS", exact: true }).click();
  await expect(
    wallet.getByRole("button", { name: "Close card details" }),
  ).toBeFocused();
  await wallet
    .getByRole("button", { name: "Close card details" })
    .press("Escape");
  await expect(
    wallet.getByRole("button", { name: "Axis ATLAS", exact: true }),
  ).toBeFocused();
});

test("hero tab navigation seeks its chapter and preserves native scroll continuity", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1536, height: 752 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const tour = page.locator(".hero-tour");
  const app = page.locator("#workspace");
  await expect(tour).toHaveAttribute("data-tour-enabled", "true");
  for (const [module, next] of [
    ["Investments", "Cards & Rewards"],
    ["Banking", "Spending"],
  ] as const) {
    await app.getByRole("tab", { name: module, exact: true }).click();
    await expect(tour).toHaveAttribute("data-tour-seeking", "false");
    await expect(tour).toHaveAttribute("data-active-scene", module);
    await expect(tour).toHaveAttribute("data-tour-paused", "false");
    const physical = await tour.evaluate((el) =>
      Math.floor(
        ((scrollY - (el.getBoundingClientRect().top + scrollY)) /
          (el.clientHeight - innerHeight)) *
          6,
      ),
    );
    expect(physical).toBe(module === "Investments" ? 3 : 1);
    await page.mouse.wheel(0, 600);
    await expect(tour).toHaveAttribute("data-active-scene", next);
    await page.mouse.wheel(0, -600);
    await expect(tour).toHaveAttribute("data-active-scene", module);
  }
  for (const [key, destination] of [
    ["End", "Trips & Goals"],
    ["Home", "Home"],
  ] as const) {
    await tour.evaluate((el) => {
      const seen: string[] = [];
      el.setAttribute("data-seek-trace", "[]");
      const observer = new MutationObserver(() => {
        const scene = el.getAttribute("data-active-scene")!;
        if (seen.at(-1) !== scene) seen.push(scene);
        el.setAttribute("data-seek-trace", JSON.stringify(seen));
        if (el.getAttribute("data-tour-seeking") === "false")
          observer.disconnect();
      });
      observer.observe(el, {
        attributes: true,
        attributeFilter: ["data-active-scene", "data-tour-seeking"],
      });
    });
    await app.getByRole("tab", { selected: true }).press(key);
    await expect(tour).toHaveAttribute("data-tour-seeking", "false");
    await expect(tour).toHaveAttribute("data-active-scene", destination);
    expect(JSON.parse((await tour.getAttribute("data-seek-trace"))!)).toEqual([
      destination,
    ]);
  }
  await app
    .getByRole("tab", { name: "Cards & Rewards", exact: true })
    .press("ArrowLeft");
  await expect(tour).toHaveAttribute("data-tour-seeking", "false");
  await expect(tour).toHaveAttribute("data-active-scene", "Investments");
  await app.getByRole("tab", { name: "Home", exact: true }).click();
  await app.getByRole("tab", { name: "Cards & Rewards", exact: true }).click();
  await expect(tour).toHaveAttribute("data-tour-seeking", "false");
  await expect(tour).toHaveAttribute("data-active-scene", "Cards & Rewards");
  await app.getByRole("button", { name: "INFINIA", exact: true }).click();
  await expect(tour).toHaveAttribute("data-tour-paused", "true");
  await page.mouse.wheel(0, 600);
  await expect(tour).toHaveAttribute("data-active-scene", "Trips & Goals");
  await expect(tour).toHaveAttribute("data-tour-paused", "false");
});

test("allocation wheel and context permission stay tied to the selected records", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const investment = page.locator("#investments");
  await investment.getByRole("button", { name: /Cash 20%/ }).click();
  await expect(investment.locator(".orbit-readout")).toContainText("Cash");
  await expect(investment.locator(".orbit-readout")).toContainText("3,28,000");
  await expect(investment.locator(".holding-detail")).toContainText(
    "Separate from your banking balances",
  );
  const privacy = page.locator("#privacy");
  const control = privacy.getByRole("switch", {
    name: "Allow trip context for Tywin",
  });
  await expect(control).toHaveAttribute("aria-checked", "false");
  await expect(privacy.locator(".boundary-context")).toContainText(
    "No context shared",
  );
  await control.click();
  await expect(control).toHaveAttribute("aria-checked", "true");
  await expect(privacy.locator(".boundary-context")).toContainText(
    "Only this trip context is allowed",
  );
  const result = await new AxeBuilder({ page })
    .include("#privacy")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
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
  await control.press("Space");
  await expect(control).toHaveAttribute("aria-checked", "false");
});
