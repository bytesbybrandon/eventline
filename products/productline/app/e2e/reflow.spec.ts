import { test, expect } from "@playwright/test";

// At 320 px nothing reads in two directions (WCAG 1.4.10 Reflow, #289). Code, tables and the diagram may scroll sideways,
// as the criterion allows for content that needs a two-dimensional layout.
test.beforeEach(({ page }) => page.setViewportSize({ width: 320, height: 640 }));

for (const slug of ["getting-started", "reading-the-diagram", "loads", "arch-language", "rules"]) {
  test(`the title block of docs/${slug} fits a 320 px screen`, async ({ page }) => {
    await page.goto(`./docs/${slug}`);
    // The site clips sideways overflow, so the page doesn't scroll; a cell past the edge loses its padding and border instead.
    const cells = page.getByTestId("doc-title-block").locator("xpath=./div");
    await expect(cells).toHaveCount(3);
    for (const cell of await cells.all()) {
      const box = (await cell.boundingBox())!;
      expect(box.x + box.width, (await cell.textContent()) ?? "cell").toBeLessThanOrEqual(320);
    }
  });
}

test("no workspace panel scrolls sideways on a 320 px screen", async ({ page }) => {
  await page.goto("./app");
  await expect(page.getByTestId("diagram")).toBeVisible();
  for (const [open, close] of [["Show design panel", "Hide design panel"], ["Show trace panel", "Hide trace panel"]]) {
    await page.getByRole("button", { name: open }).click();
    const panel = page.locator("aside");
    for (const tab of await panel.getByRole("tab").all()) {
      await tab.click();
      const wide = await panel.evaluate((el) =>
        [...el.querySelectorAll<HTMLElement>(".overflow-y-auto")].filter((s) => s.scrollWidth > s.clientWidth).map((s) => `${s.clientWidth}/${s.scrollWidth}`),
      );
      expect(wide, `${await tab.textContent()}: scrollers wider than their box`).toEqual([]);
    }
    await page.getByRole("button", { name: close }).click();
  }
});
