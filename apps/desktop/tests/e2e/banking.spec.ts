import { expect, _electron } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { test, appRoot } from "./fixtures";
import { seedBankingScenario } from "../../src/main/banking/scenario";
import type { BankingCommand, BankingQuery } from "@myrith/banking";
test("Banking Demo is usable offline, source-aware and isolated from a Personal session", async ({
  desktop,
}, info) => {
  const { page } = desktop;
  await page.context().setOffline(true);
  await page.evaluate(() => {
    location.hash = "/banking";
  });
  await expect(
    page.getByRole("heading", { name: "Banking", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".banking-metric").first()).toContainText(
    "8,40,000",
  );
  await expect(page.locator(".banking-metric").last()).toContainText(
    "1,45,000",
  );
  await expect(page.locator(".banking-account-card")).toHaveCount(5);
  await page
    .locator(".banking-account-card")
    .filter({ hasText: "Everyday savings" })
    .click();
  await page.getByRole("tab", { name: "Liquidity", exact: true }).click();
  await expect(page.locator(".banking-details")).toContainText("1,45,000");
  await page.getByRole("tab", { name: "Balances", exact: true }).click();
  await expect(page.locator(".banking-table")).toContainText("1,80,000");
  await page.getByRole("button", { name: "Close dialog", exact: true }).click();
  const accessibility = await new AxeBuilder({ page })
    .setLegacyMode()
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await page.setViewportSize({ width: 980, height: 680 });
  await page.screenshot({ path: info.outputPath("banking-dark-compact.png") });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > innerWidth,
  );
  expect(overflow).toBe(false);
  await page.evaluate(() => {
    document.documentElement.dataset.theme = "light";
  });
  await page.screenshot({ path: info.outputPath("banking-light-compact.png") });
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "Synthetic account A",
  );
});
test.describe("Personal Banking", () => {
  test.use({ startInDemo: false });
  test("creates a user account and confirmed zero through review forms, then clears on lock", async ({
    desktop,
  }) => {
    const { page } = desktop;
    await page
      .getByRole("button", { name: "Create personal vault", exact: true })
      .click();
    await page
      .getByLabel("Profile name", { exact: true })
      .fill("Synthetic Banking UI");
    await page
      .getByLabel("Passphrase", { exact: true })
      .fill("Synthetic Banking UI passphrase");
    await page
      .getByLabel("Confirm passphrase", { exact: true })
      .fill("Synthetic Banking UI passphrase");
    await page.getByRole("checkbox", { name: /losing the passphrase/ }).check();
    await page
      .getByRole("button", { name: "Create vault", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Lock Now", exact: true }).first(),
    ).toBeVisible();
    await page.evaluate(() => {
      location.hash = "/banking";
    });
    await page
      .getByRole("button", { name: "Add institution", exact: true })
      .click();
    await page
      .getByLabel("Institution name", { exact: true })
      .fill("Synthetic UI Bank");
    await page
      .getByRole("button", { name: "Review details", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Save to workspace", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Add account", exact: true }),
    ).toBeEnabled();
    await page
      .getByRole("button", { name: "Add account", exact: true })
      .click();
    await page
      .getByLabel("Institution", { exact: true })
      .selectOption({ label: "Synthetic UI Bank" });
    await page
      .getByLabel("Account name", { exact: true })
      .fill("Synthetic zero account");
    await page
      .getByLabel("Initial reported balance (optional)", { exact: true })
      .fill("0");
    await page
      .getByRole("button", { name: "Review details", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Save to workspace", exact: true })
      .click();
    await expect(page.locator(".banking-account-card")).toContainText(
      "Synthetic zero account",
    );
    await expect(page.locator(".banking-metric").first()).toContainText("0.00");
    await page
      .getByRole("button", { name: "Lock Now", exact: true })
      .first()
      .click();
    await expect(
      page.getByRole("heading", { name: "Welcome back", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Synthetic zero account", { exact: true }),
    ).toHaveCount(0);
  });
  test("persists the Banking oracle through a real process restart without egress or browser storage", async ({
    desktop,
  }, info) => {
    test.setTimeout(120000);
    const { page, app, environment } = desktop,
      password = "Synthetic persistent Banking passphrase",
      outbound: string[] = [];
    page.on("request", (request) => {
      if (/^https?:/.test(request.url())) outbound.push(request.url());
    });
    await page.context().setOffline(true);
    await page
      .getByRole("button", { name: "Create personal vault", exact: true })
      .click();
    await page
      .getByLabel("Profile name", { exact: true })
      .fill("Synthetic Banking restart");
    await page.getByLabel("Passphrase", { exact: true }).fill(password);
    await page.getByLabel("Confirm passphrase", { exact: true }).fill(password);
    await page.getByRole("checkbox", { name: /losing the passphrase/ }).check();
    await page
      .getByRole("button", { name: "Create vault", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Lock Now", exact: true }).first(),
    ).toBeVisible();
    const ids = await seedBankingScenario((kind, input) =>
      page.evaluate(
        async ({ kind, input }) => {
          const s = await window.myrith!.vault!.getStatus();
          if (!s.ok || !s.data.profile)
            throw new Error("Synthetic session missing");
          const session = { profileId: s.data.profile.id, epoch: s.data.epoch };
          const r =
            kind === "command"
              ? await window.myrith!.banking!.command({
                  session,
                  input: input as BankingCommand,
                })
              : await window.myrith!.banking!.query({
                  session,
                  input: input as BankingQuery,
                });
          if (!r.ok) throw new Error(r.error.code);
          return r.data;
        },
        { kind, input },
      ),
    );
    await page.evaluate(() => {
      location.hash = "/banking";
    });
    await expect(page.locator(".banking-metric").first()).toContainText(
      "3,15,000",
    );
    await expect(page.locator(".banking-metric").last()).toContainText(
      "85,000",
    );
    await page.screenshot({
      path: info.outputPath("banking-personal-oracle.png"),
    });
    expect(outbound).toEqual([]);
    expect(
      await page.evaluate(() => JSON.stringify(localStorage)),
    ).not.toContain("Synthetic account A");
    await app.close();
    const restarted = await _electron.launch({
      args: [appRoot],
      env: environment,
      timeout: 20000,
    });
    try {
      const p = await restarted.firstWindow();
      await expect(
        p.getByRole("heading", { name: "Welcome back", exact: true }),
      ).toBeVisible();
      await p.getByLabel("Passphrase", { exact: true }).fill(password);
      await p
        .getByRole("button", { name: "Unlock vault", exact: true })
        .click();
      await expect(
        p.getByRole("button", { name: "Lock Now", exact: true }).first(),
      ).toBeVisible();
      await p.evaluate(() => {
        location.hash = "/banking";
      });
      await expect(p.locator(".banking-metric").first()).toContainText(
        "3,15,000",
      );
      const result = await p.evaluate(async (asOf) => {
        const s = await window.myrith!.vault!.getStatus();
        if (!s.ok || !s.data.profile) throw new Error();
        const r = await window.myrith!.banking!.query({
          session: { profileId: s.data.profile.id, epoch: s.data.epoch },
          input: {
            type: "overview",
            asOf,
            scope: "TRACKED",
            pageSize: 100,
            cursor: null,
          },
        });
        if (!r.ok) throw new Error(r.error.code);
        return r.data;
      }, ids.asOf);
      expect(
        result.totals[0]!.owners.map((o) => o.amount!.minor).sort(),
      ).toEqual(["28500000", "3000000"]);
    } finally {
      await restarted.close();
    }
  });
});
test("creates and edits deposit evidence through the visible review forms", async ({
  desktop,
}) => {
  const { page } = desktop;
  await page.evaluate(() => {
    location.hash = "/banking";
  });
  await expect(page.locator(".banking-account-card")).toHaveCount(5);
  await page.getByRole("button", { name: "Add account", exact: true }).click();
  await page
    .getByLabel("Institution", { exact: true })
    .selectOption({ label: "HDFC Bank (Synthetic)" });
  await page
    .getByLabel("Account name", { exact: true })
    .fill("Synthetic UI FD");
  await page
    .getByLabel("Account product", { exact: true })
    .selectOption("FIXED_DEPOSIT");
  await page.getByLabel("Recorded principal", { exact: true }).fill("80000");
  await page
    .getByLabel("Relationship to the funding account balance", { exact: true })
    .selectOption("SEPARATE");
  await page
    .getByRole("button", { name: "Review details", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Save to workspace", exact: true })
    .click();
  await expect(
    page
      .locator(".banking-account-card")
      .filter({ hasText: "Synthetic UI FD" }),
  ).toBeVisible();
  await page
    .locator(".banking-account-card")
    .filter({ hasText: "Synthetic UI FD" })
    .click();
  await page.getByRole("tab", { name: "Deposit terms", exact: true }).click();
  await expect(page.locator(".banking-details")).toContainText("80,000");
  await page.getByRole("button", { name: "Close dialog", exact: true }).click();
  await page.getByRole("button", { name: "Add account", exact: true }).click();
  await page
    .getByLabel("Institution", { exact: true })
    .selectOption({ label: "Axis Bank (Synthetic)" });
  await page
    .getByLabel("Account name", { exact: true })
    .fill("Synthetic UI RD");
  await page
    .getByLabel("Account product", { exact: true })
    .selectOption("RECURRING_DEPOSIT");
  await page
    .getByLabel("Contractual installment", { exact: true })
    .fill("2500");
  await page
    .getByLabel("Relationship to the funding account balance", { exact: true })
    .selectOption("SEPARATE");
  await page
    .getByRole("button", { name: "Review details", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Save to workspace", exact: true })
    .click();
  await page
    .locator(".banking-account-card")
    .filter({ hasText: "Synthetic UI RD" })
    .click();
  await page.getByRole("tab", { name: "Contributions", exact: true }).click();
  await page
    .getByRole("button", {
      name: "Record installment observation",
      exact: true,
    })
    .click();
  await page
    .getByLabel("Actually contributed amount (blank for skipped)", {
      exact: true,
    })
    .fill("2500");
  await page
    .getByRole("button", { name: "Review details", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Save to workspace", exact: true })
    .click();
  await expect(page.locator(".banking-details")).toContainText("2,500");
});
