import { test, expect } from "@playwright/test";
import { DOC_VERSION } from "archline-axi";

const hashOf = (doc: object) => Buffer.from(JSON.stringify(doc), "utf8").toString("base64");

test("autosave restores the document and a share link opens it elsewhere", async ({ page, context, browser, baseURL }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(baseURL!).origin });
  await page.goto("./app");

  await page.getByRole("tab", { name: "Load", exact: true }).click();
  await page.getByLabel("Zones").fill("2");
  await page.getByLabel("Zones").press("Enter");
  await page.getByRole("tab", { name: "Timeline" }).click();
  await expect(page.getByTestId("timeline-entry-0")).toBeVisible();

  // Saved in the browser: survives a reload.
  await page.reload();
  await page.getByRole("tab", { name: "Timeline" }).click();
  await expect(page.getByTestId("timeline-entry-0")).toContainText("Zones changed");

  // Copy a share link and open it in a fresh browser with empty storage.
  await page.getByRole("button", { name: "Share link" }).click();
  await expect(page.getByText("Share link copied", { exact: true })).toBeVisible();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(url).toContain("#m=");

  const other = await browser.newContext();
  const fresh = await other.newPage();
  await fresh.goto(url);
  await expect(fresh.getByTestId("node-list").getByRole("button", { name: /^Load Balancer/ })).toBeVisible();
  await fresh.getByRole("tab", { name: "Timeline" }).click();
  await expect(fresh.getByTestId("timeline-entry-0")).toContainText("Zones changed");
  await other.close();
});

// The engine opens only DOC_VERSION, so links saved by Dyad (version 2, and version 4 with requirements) are refused (spec 009 Appendix D).
for (const doc of [
  { version: 2, mode: "request-response", draft: null, requirements: [], positions: {} },
  {
    version: 4,
    arch: "arch 1\n\nstyle eda state microservices\n",
    draft: null,
    requirements: [{ id: "1", name: "architecture-users-grown", params: { from_rps: 20, to_rps: 800 }, at: "2026-12-19T00:00:00Z" }],
    positions: {},
  },
]) {
  test(`a share link of version ${doc.version} is turned down with a reason`, async ({ page }) => {
    await page.goto(`./app#m=${hashOf(doc)}`);
    await expect(page.getByTestId("announcer")).toContainText(`version ${doc.version} is not supported; expected ${DOC_VERSION}`);
    await expect(page.getByTestId("node-list").getByRole("button")).toHaveCount(3);
  });
}
