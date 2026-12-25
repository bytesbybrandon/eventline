import { test, expect } from "@playwright/test";

// The workspace header fits a phone or tablet without scrolling inside itself or moving the page sideways (#285), down to
// the 320 px of WCAG 1.4.10 Reflow (#289).
for (const width of [320, 390, 768, 1024]) {
  test(`the workspace header fits a ${width} px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("./app");
    await expect(page.getByTestId("diagram")).toBeVisible();
    const header = page.locator("header");
    const fit = await header.evaluate((el) => ({ scroll: el.scrollWidth, box: el.clientWidth, page: document.documentElement.scrollWidth - innerWidth }));
    expect(fit.scroll, "header scrollWidth").toBeLessThanOrEqual(fit.box);
    expect(fit.page, "page overflow").toBeLessThanOrEqual(0);
    // Every control left in the header is on screen and at least 24 px square (WCAG 2.5.8).
    for (const control of await header.locator("button:visible, a:visible").all()) {
      const box = (await control.boundingBox())!;
      expect(box.x + box.width, (await control.getAttribute("aria-label")) ?? "control").toBeLessThanOrEqual(width);
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(24);
    }
  });
}

test("on a phone the style toggles are in the Document menu, and choosing one changes the style", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./app");
  await expect(page.getByRole("radio", { name: "Microservices" })).toBeHidden();
  await page.getByRole("button", { name: "Document menu" }).click();
  for (const group of ["Communication", "Persistence", "Topology"]) await expect(page.getByRole("menu").getByText(group, { exact: true })).toBeVisible();
  await expect(page.getByRole("menuitemradio", { name: "Monolith" })).toHaveAttribute("aria-checked", "true");
  await page.getByRole("menuitemradio", { name: "Microservices" }).click();
  await expect(page.getByTestId("style-label")).toContainText(/microservices/i);
  await page.getByRole("button", { name: "Document menu" }).click();
  await expect(page.getByRole("menuitemradio", { name: "Microservices" })).toHaveAttribute("aria-checked", "true");
});

test("on a desktop the style toggles stay in the header and out of the Document menu", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("./app");
  await expect(page.getByRole("radio", { name: "Microservices" })).toBeVisible();
  // The keyboard skips the hidden style items: the first stop is the first action.
  await page.getByRole("button", { name: "Document menu" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Copy share link" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Export JSON" })).toBeFocused();
  await page.keyboard.press("Home");
  await expect(page.getByRole("menuitem", { name: "Copy share link" })).toBeFocused();
  await expect(page.getByRole("menuitemradio", { includeHidden: true })).toHaveCount(7);
  await expect(page.getByRole("menuitemradio")).toHaveCount(0);
});
