import { test, expect, type Page } from "@playwright/test";
import { addArchitecture, billing, board, box, hideArchitecture, modelText, nodes, record, seed, selected, stored, undoButton, withArchitecture } from "./helpers";

// Spec 078 User Story 4 and FR-034: room for the text or the drawing, and the two sides.
const edge = (page: Page) => page.getByRole("separator", { name: "Width of the text" });
const side = (page: Page, name: string) => page.getByTestId("side-switch").getByRole("button", { name }).filter({ visible: true }).first();
const open = async (page: Page) => {
  await seed(page, [record("a", billing)], "#project=a");
  await expect(board(page)).toBeVisible();
};

test("the edge moves by dragging and by key, a double click resets it, and its place survives a reload", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 700 });
  await open(page);
  await expect(edge(page)).toHaveAttribute("aria-valuenow", "38");
  const at = (await edge(page).boundingBox())!;
  expect(at.width).toBeGreaterThanOrEqual(24);
  await page.mouse.move(at.x + 12, 300);
  await page.mouse.down();
  await page.mouse.move(550, 300, { steps: 3 });
  await page.mouse.up();
  await expect(edge(page)).toHaveAttribute("aria-valuenow", "55");
  const moved = (await edge(page).boundingBox())!;
  expect(Math.abs(moved.x + 12 - 550)).toBeLessThan(6);
  await edge(page).press("ArrowLeft");
  await expect(edge(page)).toHaveAttribute("aria-valuenow", "53");
  await edge(page).press("Shift+ArrowRight");
  await expect(edge(page)).toHaveAttribute("aria-valuenow", "63");
  await edge(page).press("Home");
  await expect(edge(page)).toHaveAttribute("aria-valuenow", "20");
  await edge(page).press("End");
  await page.reload();
  await expect(edge(page)).toHaveAttribute("aria-valuenow", "70");
  await edge(page).dblclick();
  await expect(edge(page)).toHaveAttribute("aria-valuenow", "38");
});

test("side by side, the page fills the window and each side scrolls on its own", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 700 });
  await open(page);
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
  const [text, drawing] = [(await modelText(page).boundingBox())!, (await board(page).boundingBox())!];
  expect(text.x + text.width).toBeLessThan(drawing.x);
  await modelText(page).evaluate((t) => t.scrollTo(0, 200));
  expect(await board(page).evaluate((el) => el.scrollTop)).toBe(0);
});

test("on a phone the drawing is above the text and stays while the text scrolls", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect(edge(page)).toBeHidden();
  const pane = page.locator(".mp-drawing");
  const [drawing, text] = [(await pane.boundingBox())!, (await modelText(page).boundingBox())!];
  expect(Math.abs(drawing.height - 844 * 0.46)).toBeLessThan(2);
  expect(text.y).toBeGreaterThanOrEqual(drawing.y + drawing.height);
  expect(text.y).toBeLessThan(844 - 100); // in view without scrolling
  await page.evaluate(() => scrollTo(0, 1e6));
  await expect(board(page)).toBeInViewport();
  expect((await pane.boundingBox())!.y).toBeLessThanOrEqual(56);
});

test("the text can be hidden and shown, keeps its width and caret, and a reload keeps the choice", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 500 });
  await seed(page, [record("a", `${"// a note\n".repeat(80)}${billing}`)], "#project=a");
  await edge(page).press("ArrowRight");
  await modelText(page).evaluate((t: HTMLTextAreaElement) => t.setSelectionRange(7, 7));
  const narrow = (await board(page).boundingBox())!.width;
  await page.getByRole("button", { name: "Hide text" }).click();
  await expect(modelText(page)).toBeHidden();
  await expect(edge(page)).toHaveCount(0);
  expect((await board(page).boundingBox())!.width).toBeGreaterThan(narrow + 300);
  await box(page, "cmd:refundInvoice").click();
  await page.getByRole("button", { name: "Show text" }).click();
  await expect(edge(page)).toHaveAttribute("aria-valuenow", "40");
  await expect(page.getByTestId("lit-line").first()).toBeInViewport();
  expect(await modelText(page).evaluate((t: HTMLTextAreaElement) => t.selectionStart)).toBe(7);
  await page.getByRole("button", { name: "Hide text" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Show text" })).toBeVisible();
  await expect(modelText(page)).toBeHidden();
});

test("the skip link goes to the text, and shows it when it is hidden", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Hide text" }).click();
  await page.reload();
  await expect(board(page)).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to the model" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(modelText(page)).toBeVisible();
  await expect(page.locator("#model")).toBeFocused();
  await expect(page).toHaveURL(/#project=a/);
});

test("the switch shows the Model or archline's workspace, with the same text and choices", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("side-switch")).toHaveCount(0);
  await page.getByRole("button", { name: "Light drawing" }).click();
  await box(page, "cmd:refundInvoice").click();
  await addArchitecture(page).click();
  await expect(nodes(page).first()).toBeVisible();
  await expect(side(page, "Architecture")).toHaveAttribute("aria-pressed", "true");
  await expect(board(page)).toHaveCount(0);
  await expect(modelText(page)).toHaveValue(billing);
  await side(page, "Model").click();
  await expect(side(page, "Model")).toBeFocused();
  await expect(board(page)).toBeVisible();
  await expect(nodes(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Light drawing" })).toHaveAttribute("aria-pressed", "true");
  expect(await selected(page)).toEqual(["cmd:refundInvoice"]);
  await expect(page.getByTestId("saved-state")).toHaveAttribute("data-state", "Saved");
});

test("hiding Architecture shows the Model, without a switch", async ({ page }) => {
  await withArchitecture(page);
  await hideArchitecture(page).click();
  await expect(board(page)).toBeVisible();
  await expect(page.getByTestId("side-switch")).toHaveCount(0);
});

test("a reload and Back return to the side, and an address without one, or with an unknown one, shows the Model", async ({ page }) => {
  const id = await withArchitecture(page);
  await expect(page).toHaveURL(/&side=architecture$/);
  await page.reload();
  await expect(nodes(page).first()).toBeVisible();
  await side(page, "Model").click();
  await expect(page).toHaveURL(/&side=model$/);
  await page.goBack();
  await expect(nodes(page).first()).toBeVisible();
  await page.goForward();
  await expect(board(page)).toBeVisible();
  for (const hash of [`#project=${id}`, `#project=${id}&side=screens`]) {
    await page.goto("about:blank");
    await page.goto(`./${hash}`);
    await expect(board(page)).toBeVisible();
    await expect(side(page, "Model")).toHaveAttribute("aria-pressed", "true");
  }
});

test("a side the project does not have shows the Model", async ({ page }) => {
  await seed(page, [record("a", billing)], "#project=a&side=architecture");
  await expect(board(page)).toBeVisible();
});

test("a switch ends the typing, saves it, and the header's Undo takes it back on the other side", async ({ page }) => {
  const id = await withArchitecture(page);
  await modelText(page).fill(`${billing}\n// typed here\n`);
  await side(page, "Model").click();
  expect((await stored(page, id)).text).toBe(`${billing}\n// typed here\n`);
  await expect(modelText(page)).toHaveValue(`${billing}\n// typed here\n`);
  await undoButton(page).click();
  await expect(modelText(page)).toHaveValue(billing);
});

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`every control fits a ${width} px screen, on both sides`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await seed(page, [record("a", billing, { name: "A rather long project name for a phone" })], "#project=a");
    await addArchitecture(page).click();
    await expect(nodes(page).first()).toBeVisible();
    const fits = async (controls: ReturnType<Page["locator"]>) => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      for (const c of await controls.all()) {
        await c.scrollIntoViewIfNeeded();
        const b = (await c.boundingBox())!;
        const name = (await c.getAttribute("aria-label")) ?? (await c.textContent()) ?? "";
        expect(Math.min(b.width, b.height), name).toBeGreaterThanOrEqual(24);
        expect(b.x, name).toBeGreaterThanOrEqual(-1);
        expect(b.x + b.width, name).toBeLessThanOrEqual(width + 1);
      }
    };
    await fits(page.locator("[data-testid=side-switch] button:visible"));
    await side(page, "Model").click();
    await expect(board(page)).toBeVisible();
    await fits(page.locator("main button:visible, main [role=separator]:visible"));
    await page.getByRole("button", { name: "Hide text" }).click();
    await fits(page.locator("main button:visible"));
    // The findings, open (User Story 7).
    await page.getByRole("button", { name: "Show text" }).click();
    await page.getByTestId("findings").locator("summary").click();
    await fits(page.locator("[data-testid=findings] :is(button, a):visible"));
    await page.getByTestId("findings").locator("summary").click();
    // The Context list, the contexts beside one, and the open panel (spec 078 User Story 5).
    await fits(page.locator("main select:visible, main input:visible"));
    await page.getByTestId("context").selectOption("Overview");
    await fits(page.locator("main button:visible"));
    await page.getByTestId("context").selectOption("Notifications");
    await page.getByRole("button", { name: /^What the model says/ }).click();
    await expect(board(page)).toBeVisible();
    await fits(page.locator("main button:visible"));
    expect((await board(page).boundingBox())!.height).toBeGreaterThan(100);
  });
}

test.describe("on a phone with its keyboard open", () => {
  // A 390 by 844 phone less the browser's bars. The keyboard covers the page without resizing it, so its height is taken off here.
  test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });
  const keyboard = 336;

  test("at least four lines of text stay in view while typing, and the drawing is pinned again after", async ({ page }) => {
    await open(page);
    const lines = async () => {
      const drawing = (await page.locator(".mp-drawing").boundingBox())!;
      const text = (await modelText(page).boundingBox())!;
      const from = Math.max(0, text.y + 12, drawing.y + drawing.height);
      return Math.floor((Math.min(664 - keyboard, text.y + text.height) - from) / 20);
    };
    const end = () => page.evaluate(() => scrollTo(0, 1e6));
    await modelText(page).tap();
    await end();
    expect(await lines()).toBeGreaterThanOrEqual(4);
    await modelText(page).blur();
    await end();
    await expect(board(page)).toBeInViewport();
    console.log(`lines above the keyboard with the drawing pinned: ${await lines()}`);
  });
});

test("both sides' headers draw productline's mark, never archline's", async ({ page }) => {
  await withArchitecture(page);
  for (const name of ["Architecture", "Model"]) {
    await side(page, name).click();
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      const home = page.getByRole("link", { name: "productline home" });
      const mark = (await home.getByTestId("productline-mark").boundingBox())!;
      expect(mark.width).toBeGreaterThanOrEqual(28);
      expect(mark.x + mark.width).toBeLessThanOrEqual(width);
      await expect(home.locator("svg")).toHaveCount(1);
      await expect(home.locator("svg rect")).toHaveCount(0); // archline's mark is made of boxes
    }
    await page.setViewportSize({ width: 1280, height: 844 });
  }
});

test("with Architecture on, the text fills the panel and grows with the window", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await withArchitecture(page);
  const height = () => modelText(page).evaluate((e) => (e as HTMLElement).offsetHeight);
  const room = async () => {
    const button = (await hideArchitecture(page).boundingBox())!;
    return Math.round(page.viewportSize()!.height - button.y - button.height);
  };
  const before = await height();
  const under = await room();
  expect(before).toBeGreaterThan(500);
  expect(under).toBeLessThan(24);
  await page.setViewportSize({ width: 1280, height: 1100 });
  await expect.poll(height).toBe(before + 200);
  expect(await room()).toBe(under);
});
