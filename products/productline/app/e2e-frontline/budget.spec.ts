import { test, expect } from "@playwright/test";

// PERFORMANCE-STANDARDS.md: from a keypress to the report and wireframe updating takes the 300 ms pause plus under 200 ms,
// read from the page's pl:key, pl:status and pl:painted marks on twitter-ui.dsl, the largest example.
const PAUSE = 300;
const BUDGET = 200;

test("an edit to twitter-ui.dsl updates the report and the wireframe within the pause plus 200 ms", async ({ page }) => {
  await page.goto("./app/?model=twitter-ui");
  await expect(page.locator(".thumb")).toHaveCount(3);
  const text = page.locator("#model-text");
  const took: number[] = [];
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => performance.clearMarks());
    await text.press("End");
    await text.press(i % 2 ? "Backspace" : "Space");
    await page.waitForFunction(() => performance.getEntriesByName("pl:painted").length > 0);
    took.push(await page.evaluate(() => {
      const at = (name: string) => performance.getEntriesByName(name).at(-1)!.startTime;
      return Math.max(at("pl:status"), at("pl:painted")) - at("pl:key");
    }));
  }
  const worst = Math.max(...took);
  test.info().annotations.push({ type: "keypress to painted (ms)", description: took.map((t) => t.toFixed(1)).join(", ") });
  console.log(`keypress to painted on twitter-ui.dsl: ${took.map((t) => t.toFixed(1)).join(", ")} ms`);
  expect(worst - PAUSE).toBeLessThan(BUDGET);
});
