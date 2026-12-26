import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

// Spec 081 FR-013 to FR-015: the model pane's handle, and hiding it, remembered in this browser.
const handle = (page: Page) => page.getByRole("separator", { name: "Resize the model" });
const width = async (page: Page) => Math.round((await page.locator("#model-pane").boundingBox())!.width);
const model = (page: Page) => page.getByTestId("model-text");

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("./app/?model=billing");
  await expect(page.locator(".thumb")).toHaveCount(3);
});

test("the handle drags, takes the keys, keeps its limits, resets and is remembered", async ({ page }) => {
  const start = await width(page);
  const box = (await handle(page).boundingBox())!;
  await page.mouse.move(box.x + 4, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + 104, box.y + 100, { steps: 4 });
  await page.mouse.up();
  expect(Math.abs((await width(page)) - start - 100)).toBeLessThanOrEqual(1);
  await expect(handle(page)).toHaveAttribute("aria-valuenow", String(await width(page)));
  const dragged = await width(page);
  await page.reload();
  await expect.poll(() => width(page)).toBe(dragged);
  await handle(page).focus();
  await page.keyboard.press("ArrowLeft");
  expect(await width(page)).toBe(dragged - 24);
  await page.keyboard.press("Home");
  expect(await width(page)).toBe(200);
  await page.keyboard.press("End");
  expect(await width(page)).toBe(576);
  // Set on a wide window, still at most 45% on a narrower one.
  await page.setViewportSize({ width: 1200, height: 720 });
  expect(await width(page)).toBe(540);
  await expect(handle(page)).toHaveAttribute("aria-valuemax", "540");
  await page.setViewportSize({ width: 1280, height: 720 });
  await handle(page).dblclick();
  expect(await width(page)).toBe(start);
});

test("a hidden model leaves the tab order, is remembered, and actions and Undo still work", async ({ page }) => {
  const text = await model(page).inputValue();
  await page.getByRole("button", { name: "Hide model" }).click();
  await expect(handle(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Model", exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Show model" })).toBeVisible();
  await expect(page.locator(".thumb")).toHaveCount(3);
  expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([1280, 720]);
  const { violations } = await new AxeBuilder({ page }).exclude("iframe").analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement?.closest("#model-pane") && document.activeElement.outerHTML.slice(0, 80))).toBeFalsy();
  }
  await page.locator(".cover").getByRole("button", { name: /^Put it on InvoiceStatusScreen/ }).first().click();
  await expect(page.locator("#cover-h")).toHaveText("5 gaps");
  await page.keyboard.press("Control+z");
  await expect(model(page)).toHaveValue(text);
  await page.locator(".cover").getByRole("button", { name: /^Put it on InvoiceStatusScreen/ }).first().click();
  await page.locator(".did").getByRole("button", { name: "Undo" }).click();
  await expect(model(page)).toHaveValue(text);
  await page.getByRole("button", { name: "Show model" }).click();
  await expect(handle(page)).toBeVisible();
});

test("a pane hidden with the caret in an element leaves the tab order too", async ({ page }) => {
  await model(page).evaluate((box: HTMLTextAreaElement) => { box.focus(); const at = box.value.indexOf("openInvoice("); box.setSelectionRange(at, at); });
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("button", { name: "Show InvoicesPage" })).toBeEnabled();
  await page.getByRole("button", { name: "Hide model" }).click();
  await expect(page.locator("#model-pane .show")).toBeDisabled();
  await page.locator(".cover").getByRole("button", { name: /^Put it on InvoiceStatusScreen/ }).first().click();
  await expect(page.locator("#cover-h")).toHaveText("5 gaps");
  expect(await page.locator("#model-pane").evaluate((el) => [...el.querySelectorAll<HTMLElement>("button, a, input, textarea")].filter((x) => x.tabIndex >= 0 && !(x as HTMLButtonElement).disabled).length)).toBe(0);
  const { violations } = await new AxeBuilder({ page }).exclude("iframe").analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
});

test("undo keys do nothing in full screen, and undo still works after it", async ({ page }) => {
  const text = await model(page).inputValue();
  await page.locator(".cover").getByRole("button", { name: /^Put it on InvoiceStatusScreen/ }).first().click();
  await expect(page.locator("#cover-h")).toHaveText("5 gaps");
  const after = await model(page).inputValue();
  await page.getByRole("button", { name: "Full screen" }).click();
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Escape");
  await expect(model(page)).toHaveValue(after);
  await model(page).focus();
  await page.keyboard.press("Control+z");
  await expect(model(page)).toHaveValue(text);
});

test("where the panes stack the handle is off", async ({ page }) => {
  await page.setViewportSize({ width: 1150, height: 720 });
  await expect(handle(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Hide model" })).toBeVisible();
});

test("with storage blocked the pane still resizes and hides", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }));
  await page.reload();
  await handle(page).focus();
  await page.keyboard.press("Home");
  expect(await width(page)).toBe(200);
  await page.getByRole("button", { name: "Hide model" }).click();
  await expect(page.getByRole("button", { name: "Show model" })).toBeVisible();
});
