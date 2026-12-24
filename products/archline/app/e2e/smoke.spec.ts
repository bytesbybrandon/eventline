import { expect, test, type Page } from "@playwright/test";
import { ROUTES } from "../src/routes";

// Requests to any origin but the app's own (spec 010 SC-006).
function foreignRequests(page: Page, baseURL: string) {
  const own = new URL(baseURL).origin;
  const found: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (/^https?:$/.test(u.protocol) && u.origin !== own) found.push(r.url());
  });
  return found;
}

test("the base path renders the app, with its own fonts and no request to another origin", async ({ page, baseURL }) => {
  const foreign = foreignRequests(page, baseURL!);
  const response = await page.goto("./");
  expect(response?.status()).toBe(200);
  // No screen is routed in phase 1, so the base path shows the not-found page.
  await expect(page.getByRole("heading", { name: "This page isn't on the map." })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const family of ["IBM Plex Sans", "IBM Plex Mono"]) {
    expect(await page.evaluate((f) => [...document.fonts].some((x) => x.family.replace(/"/g, "") === f && x.status === "loaded"), family)).toBe(true);
  }
  expect(foreign).toEqual([]);
});

for (const route of ROUTES) {
  test(`${route} answers 200 when opened directly`, async ({ page }) => {
    const response = await page.goto(`.${route}/`);
    expect(response?.status()).toBe(200);
  });
}
