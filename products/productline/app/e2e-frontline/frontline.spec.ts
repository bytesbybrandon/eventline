import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

// frontline's page in the production build (spec 075 FR-018): what loads, a pick, a red state kept in the address,
// full screen and Esc, a parse error, the wireframe page and axe.
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const tabs = (page: Page) => page.locator(".tabs");
const model = (page: Page) => page.locator("#model-text");

test("billing loads with its screens, tabs and coverage", async ({ page }) => {
  await page.goto("./app/");
  await expect(page.getByRole("radio", { name: "billing.dsl" })).toBeChecked();
  await expect(page).toHaveTitle("billing.dsl - frontline");
  await expect(tabs(page).getByRole("button")).toHaveText(["All screens", "InvoicesPage3 gaps", "InvoiceStatusScreen1 gaps", "OverdueInvoicesScreen3 gaps", "Wireframe page"]);
  await expect(page.locator(".thumb")).toHaveCount(3);
  await expect(page.locator(".thumb.is-suggested")).toHaveCount(2);
  await expect(page.locator("#cover-h")).toHaveText("7 gaps");
  await expect(page.locator(".cells i.is-gap")).toHaveCount(7);
});

test("picking twitter-pure shows its suggested screens and the lines to copy", async ({ page }) => {
  await page.goto("./app/");
  await page.getByRole("radio", { name: "twitter-pure.dsl" }).check();
  await expect(page).toHaveURL(/\?model=twitter-pure$/);
  await expect(page).toHaveTitle("twitter-pure.dsl - frontline");
  await expect(page.locator(".thumb.is-suggested")).toHaveCount(5);
  await page.locator(".thumb .open").first().click();
  await expect(page.locator(".copy li").first()).toContainText("@trigger(type=ui");
});

test("a red state opens from coverage, and the address keeps it and the size through a reload", async ({ page }) => {
  await page.goto("./app/");
  await page.getByRole("button", { name: /AMOUNT_INVALID on InvoicesPage has no message/ }).click();
  await expect(page.getByRole("button", { name: "AMOUNT_INVALID", pressed: true })).toHaveClass(/is-gap/);
  await expect(page.locator(".one .f-film").first()).toHaveText("AMOUNT_INVALID has no message");
  await page.getByRole("radio", { name: "Phone" }).check();
  await expect(page).toHaveURL(/size=phone&screen=InvoicesPage&state=reject%3AAMOUNT_INVALID/);
  await page.reload();
  await expect(page.getByRole("radio", { name: "Phone" })).toBeChecked();
  await expect(page.locator(".one .f-film").first()).toHaveText("AMOUNT_INVALID has no message");
  await expect(page.locator(".board .cap")).toContainText("390 × 844");
});

test("full screen leaves with Esc and with its button", async ({ page }) => {
  await page.goto("./app/?model=billing&screen=InvoicesPage");
  await page.getByRole("button", { name: "Full screen" }).click();
  await expect(page.locator(".work")).toHaveClass(/is-full/);
  await page.keyboard.press("Escape");
  await expect(page.locator(".work")).not.toHaveClass(/is-full/);
  await page.getByRole("button", { name: "Full screen" }).click();
  await page.getByRole("button", { name: "Exit full screen" }).click();
  await expect(page.locator(".work")).not.toHaveClass(/is-full/);
});

test("a parse error says where, keeps the last screens, and clears when fixed", async ({ page }) => {
  await page.goto("./app/");
  await expect(page.locator(".thumb")).toHaveCount(3);
  const text = await model(page).inputValue();
  await model(page).fill(`${text}\nsystem {`);
  await expect(page.getByRole("status")).toContainText("parse failed: model.dsl:");
  await expect(page.locator(".thumb")).toHaveCount(3);
  await model(page).fill(text);
  await expect(page.locator(".say")).toBeEmpty();
});

test("the wireframe page is frontline's own page, sandboxed, and its links stay inside it", async ({ page }) => {
  await page.goto("./app/");
  await tabs(page).getByRole("button", { name: "Wireframe page" }).click();
  const frame = page.locator("iframe.page");
  await expect(frame).toHaveAttribute("sandbox", "");
  const inner = page.frameLocator("iframe.page");
  const link = inner.locator('a[href^="#"]').first();
  await link.click();
  await expect(page).toHaveURL(new URL("./app/?model=billing", test.info().project.use.baseURL).href);
});

test("the page has no axe violation, on the board and on one screen", async ({ page }) => {
  for (const where of ["./app/", "./app/?model=billing&screen=InvoicesPage&state=reject%3AAMOUNT_INVALID"]) {
    await page.goto(where);
    await expect(page.locator(".board")).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(TAGS).exclude("iframe").analyze();
    expect(violations.flatMap((v) => v.nodes.map((n) => `${where}: ${v.id} at ${n.target.join(" ")}`))).toEqual([]);
  }
});

for (const width of [390, 320]) {
  test(`at ${width} px the app does not scroll sideways, and every example can be picked`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("./app/");
    const examples = page.getByRole("group", { name: "Example model" }).getByRole("radio");
    await expect(examples).toHaveCount(4);
    for (const example of await examples.all()) {
      await example.click();
      await expect(example).toBeChecked();
      const box = (await example.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      await expect(page.locator(".board .cap").first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
  });
}

test("on a desktop the app fills the window and each pane scrolls on its own", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("./app/?model=tool-library");
  const top = page.locator(".top");
  const panes = [page.locator(".stage"), page.locator("#model-text"), page.locator(".cover")]; // the model scrolls in its text box
  await expect(page.locator("#cover-h")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(720);
  for (const pane of panes) {
    await pane.hover();
    await page.mouse.wheel(0, 150);
    await expect.poll(() => pane.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    const others = panes.filter((p) => p !== pane);
    expect(await Promise.all(others.map((p) => p.evaluate((el) => el.scrollTop)))).toEqual([0, 0]);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await expect(top).toBeInViewport({ ratio: 1 });
    await pane.evaluate((el) => { el.scrollTop = 0; });
  }
});

test("on a phone the app scrolls as one page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./app/?model=tool-library");
  await expect(page.locator("#cover-h")).toBeAttached();
  for (const pane of [".stage", ".model", ".cover"]) {
    expect(await page.locator(pane).evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  }
  await page.mouse.move(200, 500);
  await page.mouse.wheel(0, 600);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(300);
});
