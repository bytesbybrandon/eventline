import fs from "node:fs";
import { test, expect } from "@playwright/test";

// Spec 076 FR-024: link previews read the served HTML, which said "archline" until the app's code ran.
test("the served page is titled productline before any script runs", async ({ request }) => {
  expect(await (await request.get("./")).text()).toContain("<title>productline</title>");
});

// Each build shares index.html and public/ with archline, whose icon both of the others used to show (spec 076 FR-025).
test("the linked icon is productline's mark, and archline's is not in the build", async ({ page, baseURL }) => {
  await page.goto("./");
  const link = page.locator('link[rel="icon"]');
  await expect(link).toHaveCount(1);
  const icon = new URL((await link.getAttribute("href"))!, page.url());
  expect(icon.pathname.startsWith(new URL(baseURL!).pathname)).toBe(true);
  const served = await page.request.get(icon.href);
  expect(served.status()).toBe(200);
  expect(served.headers()["content-type"]).toContain("image/svg+xml");
  expect(await served.text()).toBe(fs.readFileSync(new URL("../src/icons/productline.svg", import.meta.url), "utf8"));
  expect((await page.request.get("./favicon.svg")).status()).toBe(404);
});
