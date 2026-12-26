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

for (const [chosen, back] of [["dark", NAVY], ["light", PAPER]] as const) {
  test(`a reload in ${chosen} mode never shows the other one`, async ({ page }) => {
    // Every frame's colour, from before the page's own first line.
    await page.addInitScript(() => {
      const seen = ((window as unknown as { seen: string[] }).seen = [] as string[]);
      const look = () => {
        if (document.body) seen.push(getComputedStyle(document.body).backgroundColor);
        requestAnimationFrame(look);
      };
      look();
    });
    await page.goto("./");
    await toLight(page).click();
    if (chosen === "dark") await toDark(page).click();
    await page.reload();
    await expect(board(page)).toBeVisible();
    expect(await page.evaluate(() => [...new Set((window as unknown as { seen: string[] }).seen)])).toEqual([back]);
    // The mode is there even when the app never runs.
    await page.route("**/*.js", (route) => route.abort());
    await page.reload();
    await expect(page.locator("#root")).toBeEmpty();
    expect(await paper(page)).toBe(back);
  });
}

test("a second tab keeps its mode until it is loaded again, and can still switch", async ({ page, context }) => {
  await page.goto("./");
  const other = await context.newPage();
  await other.goto("./");
  await toLight(page).click();
  expect(await paper(other)).toBe(NAVY);
  await toLight(other).click();
  await toDark(other).click();
  await page.reload();
  await expect(toLight(page)).toBeVisible();
  expect(await paper(page)).toBe(NAVY);
});

test("a drawing made light before the switch stays light in both modes", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Light drawing" }).click();
  await expect.poll(() => drawn(page)).toBe("#ffffff");
  for (const to of [toLight, toDark]) {
    await to(page).click();
    await expect.poll(() => drawn(page)).toBe("#ffffff");
  }
  await page.reload();
  await expect.poll(() => drawn(page)).toBe("#ffffff");
});

test("a name the bar cuts is whole in the button's name and its tooltip", async ({ page }) => {
  await withArchitecture(page);
  const menu = page.getByRole("button", { name: "Projects, open: BillingPlatform" });
  await expect(menu).toHaveAttribute("title", "BillingPlatform");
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
