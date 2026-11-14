import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { test } from "./fixtures";

const sections = [
  ["general", "General"],
  ["appearance", "Appearance"],
  ["ai-providers", "AI Providers"],
  ["retrieval-memory", "Retrieval & Memory"],
  ["skills-tools", "Skills & Tools"],
  ["ai-privacy", "AI Privacy & Permissions"],
  ["keybinds", "Keybinds"],
  ["audio", "Audio"],
  ["financial-connections", "Financial Connections"],
  ["data-backups", "Data & Backups"],
  ["profiles-household", "Profiles & Household"],
  ["updates-sync", "Updates & Sync"],
  ["setup-help", "Setup & Help"],
  ["about", "About MYRITH"],
] as const;

for (const theme of ["dark", "light"]) {
  test(`Settings destinations are accessible and fit a compact window in ${theme}`, async ({
    desktop,
  }, info) => {
    const { page, app } = desktop;
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]!.setSize(1024, 768),
    );
    await page.evaluate((theme) => {
      document.documentElement.dataset.theme = theme;
    }, theme);
    for (const [slug, label] of sections) {
      await page.evaluate((slug) => {
        location.hash = `/settings/${slug}`;
      }, slug);
      await expect(
        page.getByRole("heading", { level: 2, name: label, exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("navigation", { name: "Settings sections" }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            document.querySelector(".main-content")!.scrollWidth <=
              document.querySelector(".main-content")!.clientWidth,
        ),
      ).toBe(true);
      const axe = await new AxeBuilder({ page })
        .setLegacyMode()
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(axe.violations, label).toEqual([]);
      if (["ai-providers", "keybinds", "retrieval-memory"].includes(slug)) {
        await page.screenshot({
          path: info.outputPath(`${theme}-${slug}.png`),
        });
      }
    }
  });
}

test("provider layouts and permission previews never claim connection or persist scopes", async ({
  desktop,
}) => {
  const { page } = desktop;
  await page.evaluate(() => {
    location.hash = "/settings/ai-providers";
  });
  await expect(page.getByLabel("Active model", { exact: true })).toBeDisabled();
  await page.getByRole("tab", { name: "Local agents" }).click();
  await page.getByRole("button", { name: "Configure OpenAI Codex" }).click();
  await expect(
    page.getByRole("dialog", { name: "OpenAI Codex" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Test connection", exact: true }),
  ).toBeDisabled();
  await page.getByRole("tab", { name: "Models", exact: true }).click();
  await expect(
    page.getByLabel("Reasoning effort", { exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Cancel request", exact: true }),
  ).toBeDisabled();
  await page.getByRole("tab", { name: "Policy", exact: true }).click();
  await expect(page.getByText("None granted", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Configure Google Antigravity" })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Google Antigravity" }),
  ).toBeVisible();
  await expect(
    page.getByText("Not checked by MYRITH", { exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Local models & gateways" }).click();
  await expect(
    page.getByRole("button", { name: "Configure Ollama" }),
  ).toBeVisible();
  await page.evaluate(() => {
    location.hash = "/settings/ai-privacy";
  });
  await page.getByRole("switch", { name: "Banking summaries" }).click();
  await expect(
    page.getByText("1 scope in this preview", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => Object.values(localStorage).join(" ")),
  ).not.toContain("banking");
  await page.reload();
  await expect(
    page.getByRole("switch", { name: "Banking summaries" }),
  ).not.toBeChecked();
});

test("expanded Settings controls preserve provider boundaries and compact keyboard access", async ({
  desktop,
}, info) => {
  const { page, app } = desktop;
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]!.setSize(980, 680),
  );
  await page.evaluate(() => {
    location.hash = "/settings/ai-providers";
  });
  await page.getByRole("tab", { name: "Local agents" }).click();
  const configure = page.getByRole("button", {
    name: "Configure Google Antigravity",
  });
  await configure.click();
  const dialog = page.getByRole("dialog", { name: "Google Antigravity" });
  await expect(dialog).toBeVisible();
  await page.getByRole("tab", { name: "Models", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByLabel("Provider model", { exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByLabel("Request timeout", { exact: true }),
  ).toBeDisabled();
  expect(
    (
      await new AxeBuilder({ page })
        .setLegacyMode()
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.screenshot({
    path: info.outputPath("compact-antigravity-models.png"),
  });
  await page.keyboard.press("Escape");
  await expect(configure).toBeFocused();
  await page.evaluate(() => {
    location.hash = "/settings/retrieval-memory";
  });
  await page.getByRole("tab", { name: "Rerankers", exact: true }).click();
  await expect(
    page.getByLabel("Reranker model", { exact: true }),
  ).toBeDisabled();
  await page.getByRole("tab", { name: "Index management" }).click();
  await expect(
    page.getByRole("button", { name: "Delete index", exact: true }),
  ).toBeDisabled();
  await page.evaluate(() => {
    location.hash = "/settings/ai-privacy";
  });
  await expect(page.getByRole("switch")).toHaveCount(12);
  await page.getByRole("switch", { name: "Banking summaries" }).click();
  await page.getByLabel("Permission preview provider").selectOption("codex");
  await expect(
    page.getByRole("switch", { name: "Banking summaries" }),
  ).not.toBeChecked();
  await page.getByLabel("Permission preview provider").selectOption("openai");
  await expect(
    page.getByRole("switch", { name: "Banking summaries" }),
  ).toBeChecked();
  await expect(
    page.getByRole("button", { name: "Apply permissions", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Revoke granted access", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Clear permission preview" }).click();
  await page
    .getByRole("button", { name: "Clear preview", exact: true })
    .click();
  await expect(
    page.getByRole("switch", { name: "Banking summaries" }),
  ).not.toBeChecked();
});

test("all application keyboard actions and nested Settings history work", async ({
  desktop,
}) => {
  const { page } = desktop;
  await page.keyboard.press("Control+Comma");
  await expect(page).toHaveURL(/#\/settings\/general$/);
  await page.keyboard.press("Alt+PageDown");
  await expect(page).toHaveURL(/#\/settings\/appearance$/);
  await page.keyboard.press("Alt+PageUp");
  await expect(page).toHaveURL(/#\/settings\/general$/);
  await page.getByRole("button", { name: "Go back", exact: true }).click();
  await expect(page).toHaveURL(/#\/settings\/appearance$/);
  await page.keyboard.press("Control+Shift+f");
  await expect(
    page.getByRole("combobox", { name: "Search pages and commands" }),
  ).toBeFocused();
  await page
    .getByRole("combobox", { name: "Search pages and commands" })
    .fill("retrieval");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/settings\/retrieval-memory$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.press("Shift+F10");
  await expect(
    page.getByRole("dialog", { name: "Workspace actions" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.press("Control+b");
  await expect(page.locator(".app-shell")).toHaveClass(/sidebar-collapsed/);
  await page.evaluate(() => {
    location.hash = "/settings?section=About";
  });
  await expect(page).toHaveURL(/#\/settings\/about$/);
  await expect(page.getByRole("button", { name: "Recheck" })).toBeVisible();
});

test("shortcut editing detects conflicts and changes actual shell actions across reload", async ({
  desktop,
}) => {
  const { page } = desktop;
  await page.evaluate(() => {
    location.hash = "/settings/keybinds";
  });
  await page
    .getByRole("button", { name: "Edit Open Tywin", exact: true })
    .click();
  const capture = page.getByLabel("New shortcut", { exact: true });
  await capture.focus();
  await page.keyboard.press("Control+k");
  await page
    .getByRole("button", { name: "Save shortcut", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    /already|conflict|assigned/i,
  );
  await capture.focus();
  await page.keyboard.press("Control+Shift+j");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Save shortcut", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("myrith.ui.settings.v1")!).shortcuts
          .tywin,
    ),
  ).toBe("Mod+Shift+J");
  await page.reload();
  await expect(
    page.getByRole("heading", { level: 2, name: "Keybinds", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Control+Shift+j");
  await expect(
    page.getByRole("dialog", { name: "Tywin", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+j");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Reset all shortcuts" }).click();
  await page
    .getByRole("button", { name: "Restore defaults", exact: true })
    .click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await page.keyboard.press("Control+j");
  await expect(
    page.getByRole("dialog", { name: "Tywin", exact: true }),
  ).toBeVisible();
});
