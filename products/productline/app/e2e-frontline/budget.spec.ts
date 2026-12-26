import { test, expect } from "@playwright/test";

// PERFORMANCE-STANDARDS.md: from a keypress to the report and wireframe updating takes the 300 ms pause plus under 200 ms,
// read from the page's pl:key, pl:status and pl:painted marks on twitter-ui.dsl, the largest example.
const PAUSE = 300;
const BUDGET = 200;

test("an edit to twitter-ui.dsl updates the report and the wireframe within the pause plus 200 ms", async ({ page }) => {
  await page.goto("./app/?model=twitter-ui");
  await expect(page.locator(".thumb")).toHaveCount(3);
  const text = page.getByTestId("model-text");
  const took: number[] = [];
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => performance.clearMarks());
    await text.press("End");
    await text.press(i % 2 ? "Backspace" : "Space");
    // The editor marks pl:painted for its own highlight at once; the one after pl:status is the screens'.
    await page.waitForFunction(() => {
      const last = (name: string) => performance.getEntriesByName(name).at(-1)?.startTime ?? 0;
      return last("pl:status") > 0 && last("pl:painted") > last("pl:status");
    });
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

// Spec 081 FR-027: one action on the 10x model, tool-library ten times over, from the press to the new count in the page.
const ACTION = 300;

test("an action on the 10x model takes less than 300 ms", async ({ page }) => {
  await page.goto("./app/?model=tool-library");
  await expect(page.locator("#cover-h")).toHaveText("5 gaps");
  const text = page.getByTestId("model-text");
  const one = await text.inputValue();
  const body = one.slice(one.indexOf("context "));
  const ten = one + Array.from({ length: 9 }, (_, i) => body.replace(/^(context|flow) (\w+)/gm, `$1 $2${i}`)).join("\n");
  expect(ten.length).toBeGreaterThan(30_000);
  await text.fill(ten);
  await expect(page.locator("#cover-h")).not.toHaveText("5 gaps");
  await expect(page.locator(".off")).toHaveCount(0);
  const took: number[] = [];
  for (let i = 0; i < 5; i++) {
    const before = await page.locator("#cover-h").textContent();
    took.push(await page.evaluate(() => new Promise<number>((done) => {
      const start = performance.now();
      const heading = document.querySelector("#cover-h")!;
      new MutationObserver((_, watch) => { watch.disconnect(); requestAnimationFrame(() => setTimeout(() => done(performance.now() - start))); }).observe(heading, { childList: true, characterData: true, subtree: true });
      [...document.querySelectorAll<HTMLElement>(".cover .fixes button")].find((b) => b.textContent === "No one reads it" || b.textContent === "Remove the message")!.click();
    })));
    await expect(page.locator("#cover-h")).not.toHaveText(before!);
  }
  console.log(`an action on the 10x model: ${took.map((t) => t.toFixed(1)).join(", ")} ms`);
  expect(Math.max(...took)).toBeLessThan(ACTION);
});
