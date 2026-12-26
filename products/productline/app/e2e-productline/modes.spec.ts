import { test, expect, type Page } from "@playwright/test";
import { addArchitecture, board, nodes, openProjects, withArchitecture } from "./helpers";

// The dark and light mode (spec 078 FR-066).
const paper = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const toLight = (page: Page) => page.getByRole("button", { name: "Switch to light mode" });
const toDark = (page: Page) => page.getByRole("button", { name: "Switch to dark mode" });
const drawn = (page: Page) => board(page).locator("svg > rect").first().getAttribute("fill");
const NAVY = "rgb(13, 20, 48)";
const PAPER = "rgb(249, 249, 246)";

test("the page opens dark, and the keyboard switches it on both sides", async ({ page }) => {
  await page.goto("./");
  await expect.poll(() => paper(page)).toBe(NAVY);
  await toLight(page).focus();
  await page.keyboard.press("Enter");
  await expect(toDark(page)).toBeFocused();
  expect(await paper(page)).toBe(PAPER);
  await addArchitecture(page).click();
  await expect(nodes(page).first()).toBeVisible();
  expect(await paper(page)).toBe(PAPER);
  await toDark(page).click();
  expect(await paper(page)).toBe(NAVY);
  // Architecture's drawing stays on paper.
  await expect(page.locator("#diagram-region")).toHaveCSS("background-color", PAPER);
});

test("the chosen mode is on the page before the app runs", async ({ page }) => {
  await page.goto("./");
  await toLight(page).click();
  await page.route("**/*.js", (route) => route.abort());
  await page.reload();
  await expect(page.locator("#root")).toBeEmpty();
  expect(await paper(page)).toBe(PAPER);
  await page.unroute("**/*.js");
  await page.reload();
  await expect(toDark(page)).toBeVisible();
});

test("the drawing follows the mode until Light drawing is pressed", async ({ page }) => {
  await page.goto("./");
  await expect.poll(() => drawn(page)).toBe("#0a0e1a");
  await toLight(page).click();
  await expect.poll(() => drawn(page)).toBe("#ffffff");
  const light = page.getByRole("button", { name: "Light drawing" });
  await expect(light).toHaveAttribute("aria-pressed", "true");
  await light.click();
  await expect.poll(() => drawn(page)).toBe("#0a0e1a");
  await toDark(page).click();
  await toLight(page).click();
  await expect(light).toHaveAttribute("aria-pressed", "false");
});

test("the mode works for the visit when storage is blocked", async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ["getItem", "setItem"] as const) Storage.prototype[name] = () => { throw new DOMException("blocked", "SecurityError"); };
  });
  await page.goto("./");
  await expect.poll(() => paper(page)).toBe(NAVY);
  await toLight(page).click();
  expect(await paper(page)).toBe(PAPER);
  await toDark(page).click();
  expect(await paper(page)).toBe(NAVY);
});

for (const [width, model, architecture] of [[320, "menu", "menu"], [390, "menu", "menu"], [700, "bar", "menu"], [800, "bar", "bar"], [1100, "bar", "menu"], [1280, "bar", "bar"]] as const) {
  test(`the switch is in one place at ${width} px: ${model} on the Model, ${architecture} on Architecture`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const at = async (where: string) => {
      await expect(toLight(page)).toHaveCount(where === "bar" ? 1 : 0);
      const item = (await openProjects(page)).getByRole("menuitem", { name: "Switch to light mode" });
      await expect(item).toHaveCount(where === "menu" ? 1 : 0);
      if (where === "menu") {
        await page.keyboard.press("ArrowDown"); // New project
        await page.keyboard.press("ArrowDown");
        await expect(item).toBeFocused();
        await page.keyboard.press("Enter");
        expect(await paper(page)).toBe(PAPER);
        await (await openProjects(page)).getByRole("menuitem", { name: "Switch to dark mode" }).click();
      } else await page.keyboard.press("Escape");
      await expect(page.getByTestId("projects-list")).toHaveCount(0);
    };
    await page.goto("./");
    await at(model);
    await withArchitecture(page);
    await at(architecture);
  });
}
