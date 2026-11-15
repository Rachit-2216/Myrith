import {
  test as base,
  expect,
  _electron,
  type ElectronApplication,
  type Page,
} from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { resolve, relative, isAbsolute } from "node:path";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
export const electronPath: string = require("electron");
export const appRoot = resolve(import.meta.dirname, "../..");
type Fixtures = {
  startInDemo:boolean;
  vaultDiagnostics:boolean;
  desktop: {
    app: ElectronApplication;
    page: Page;
    environment: Record<string, string>;
  };
};
export const test = base.extend<Fixtures>({
  startInDemo:[true,{option:true}],
  vaultDiagnostics:[false,{option:true}],
  // Playwright parses this destructured parameter to discover fixture dependencies.
  desktop: async ({startInDemo,vaultDiagnostics}, use) => {
    const cacheRoot = resolve(appRoot, ".cache");
    const { mkdir } = await import("node:fs/promises");
    await mkdir(cacheRoot, { recursive: true });
    const userData = await mkdtemp(resolve(cacheRoot, "e2e-"));
    const environment = Object.fromEntries(
      Object.entries(process.env).filter(
        (entry): entry is [string, string] =>
          entry[1] !== undefined && entry[0] !== "ELECTRON_RUN_AS_NODE",
      ),
    );
    environment.MYRITH_DEV_USER_DATA = userData;
    if(vaultDiagnostics)environment.MYRITH_VAULT_TEST_MODE="1";
    // The default executable resolver also installs Playwright's readiness
    // loader. An explicit path skips it and races app startup against CDP.
    const app = await _electron.launch({
      args: [appRoot],
      env: environment,
      timeout: 20_000,
    });
    try {
      const page = await app.firstWindow();
      await page.waitForFunction(() => document.readyState === "complete");
      if(startInDemo){await page.getByRole("button",{name:"Explore Demo Mode",exact:true}).click();await expect(page.locator(".sidebar")).toBeVisible();}
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await use({ app, page, environment });
    } finally {
      await app.close().catch(() => undefined);
      const child = relative(cacheRoot, userData);
      if (child && !child.startsWith("..") && !isAbsolute(child))
        await rm(userData, { recursive: true, force: true });
    }
  },
});
