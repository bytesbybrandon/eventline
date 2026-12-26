import fs from "node:fs";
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

// Requests the server answers with 404, such as a favicon.ico the page never linked (#232).
function missing(page: Page) {
  const found: string[] = [];
  page.on("response", (r) => {
    if (r.status() === 404) found.push(r.url());
  });
  return found;
}

test("the base path renders the app, with its own fonts and no request to another origin", async ({ page, baseURL }) => {
  const foreign = foreignRequests(page, baseURL!);
  const notFound = missing(page);
  const response = await page.goto("./");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tickets go on sale at noon.");
  // A browser loads a face only when the page uses it, and the landing page sets no text in IBM Plex Sans.
  for (const family of ["IBM Plex Sans", "IBM Plex Mono", "Archivo"]) {
    await page.evaluate((f) => document.fonts.load(`16px "${f}"`), family);
    expect(await page.evaluate((f) => [...document.fonts].some((x) => x.family.replace(/"/g, "") === f && x.status === "loaded"), family)).toBe(true);
  }
  // Headless Chromium fetches no icon by itself, so the test fetches the one the page links.
  const link = page.locator('link[rel="icon"]');
  await expect(link).toHaveCount(1);
  const icon = new URL((await link.getAttribute("href"))!, page.url());
  expect(icon.pathname.startsWith(new URL(baseURL!).pathname)).toBe(true);
  const served = await page.request.get(icon.href);
  expect(served.status()).toBe(200);
  expect(await served.text()).toBe(fs.readFileSync(new URL("../public/favicon.svg", import.meta.url), "utf8"));
  expect(foreign).toEqual([]);
  expect(notFound).toEqual([]);
});

for (const route of ROUTES) {
  test(`${route} answers 200 when opened directly`, async ({ page }) => {
    const response = await page.goto(route === "/" ? "./" : `.${route}/`);
    expect(response?.status()).toBe(200);
  });
}

test("every docs page is a listed route", async ({ page, baseURL }) => {
  await page.goto("./docs/getting-started");
  const links = page.getByRole("navigation", { name: "Docs", exact: true }).getByRole("link");
  await expect(links.first()).toBeAttached();
  const paths = await links.evaluateAll((all, base) => all.map((a) => new URL((a as HTMLAnchorElement).href).pathname.slice(base.length - 1)), new URL(baseURL!).pathname);
  expect(paths.length).toBeGreaterThan(0);
  for (const path of paths) expect(ROUTES).toContain(path);
});