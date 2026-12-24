import { test, expect } from "@playwright/test";

// The workspace header fits a phone without scrolling inside itself or moving the page sideways (#285, WCAG 1.4.10).
test("the workspace header fits a 390 px screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./app");
  await expect(page.getByTestId("diagram")).toBeVisible();
  const header = page.locator("header");
  const fit = await header.evaluate((el) => ({ scroll: el.scrollWidth, box: el.clientWidth, page: document.documentElement.scrollWidth - innerWidth }));
  expect(fit.scroll, "header scrollWidth").toBeLessThanOrEqual(fit.box);
  expect(fit.page, "page overflow").toBeLessThanOrEqual(0);
  // Every control left in the header is on screen and at least 24 px square (WCAG 2.5.8).
  for (const control of await header.locator("button:visible, a:visible").all()) {
    const box = (await control.boundingBox())!;
    expect(box.x + box.width, await control.getAttribute("aria-label") ?? "control").toBeLessThanOrEqual(390);
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(24);
  }
});
