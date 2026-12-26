import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

// Spec 081 FR-018 to FR-024: the marks beside the lines, the light from either side, and the small controls of the mock.
const model = (page: Page) => page.getByTestId("model-text");
const lit = (page: Page) => page.getByTestId("lit-line");
const part = (page: Page) => page.locator(".board .one [data-lit]");
const lineOf = async (page: Page, words: string) => (await model(page).inputValue()).split("\n").findIndex((l) => l.includes(words)) + 1;
const caretTo = (page: Page, words: string) =>
  model(page).evaluate((box: HTMLTextAreaElement, w) => { box.focus(); const at = box.value.indexOf(w); box.setSelectionRange(at, at); }, words);
const tab = (page: Page, name: string) => page.locator(".tabs").getByRole("button", { name: new RegExp(`^${name}`) });
const tabCounts = async (page: Page) => (await page.locator(".tabs sup").evaluateAll((all) => all.map((s) => parseInt(s.textContent!)))).reduce((a, b) => a + b, 0);

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("./app/?model=tool-library");
  await expect(page.locator(".thumb")).toHaveCount(8);
});

test("lines are numbered and marked, under the text, and follow it (FR-018, FR-019, FR-023)", async ({ page }) => {
  await expect(page.locator(".key")).toHaveText("on a screen not covered");
  const count = (await model(page).inputValue()).split("\n").length;
  expect((await page.locator(".lines .no").textContent())!.split("\n").length).toBe(count);
  const line = await lineOf(page, "reject LOAN_LIMIT");
  const place = () => page.evaluate((n) => {
    const box = document.querySelector<HTMLTextAreaElement>("#model-pane textarea")!;
    const style = getComputedStyle(box);
    const want = box.getBoundingClientRect().top + parseFloat(style.paddingTop) + (n - 1) * parseFloat(style.lineHeight) - box.scrollTop;
    return Math.min(...[...document.querySelectorAll(".lines .is-gap")].map((i) => Math.abs(i.getBoundingClientRect().top - want)));
  }, line);
  expect(await place()).toBeLessThan(1.5);
  await model(page).evaluate((box) => box.scrollTo(40, 500));
  await expect.poll(place).toBeLessThan(1.5);
  // The numbers move sideways with the text, so they never lie under it.
  expect(await page.locator(".lines > div").nth(1).evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).e)).toBeLessThan(0);
});

test("a written line is bold until Undo (FR-019)", async ({ page }) => {
  await page.locator("li.gap", { hasText: "LOAN_LIMIT has no message" }).getByRole("textbox").fill("Bring one back first.");
  await page.locator("li.gap", { hasText: "LOAN_LIMIT has no message" }).getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".lines b")).toHaveCount(1);
  await expect(page.locator(".lines b")).toContainText("Bring one back first.");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".lines b")).toHaveCount(0);
});

test("pointing at a part lights its lines, and a line or the caret lights the part (FR-020)", async ({ page }) => {
  await tab(page, "ToolPage").click();
  await page.locator(".one .g-part").first().hover();
  const first = await lineOf(page, "readmodel ToolDetails(");
  await expect(lit(page).first()).toHaveAttribute("data-line", String(first));
  await expect(part(page)).toHaveAttribute("data-line", String(first));
  await caretTo(page, "reject TOOL_TAKEN");
  await page.keyboard.press("ArrowDown");
  const command = await lineOf(page, "reserveTool(");
  await expect(part(page)).toHaveAttribute("data-line", String(command));
  await model(page).evaluate((box) => box.scrollTo(0, 0));
  const box = (await model(page).boundingBox())!;
  const height = await model(page).evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
  await model(page).evaluate((el, top) => el.scrollTo(0, top), (first - 3) * height);
  await page.mouse.move(box.x + 120, box.y + 12 + 2.5 * height);
  await expect(part(page)).toHaveAttribute("data-line", String(first));
});

test("opening a gap brings its lines and its part into view (FR-021)", async ({ page }) => {
  await page.getByRole("button", { name: /^LOAN_LIMIT has no message/ }).click();
  await expect(page.locator(".one [data-said]")).toBeInViewport();
  await expect(page.locator(".one [data-said]")).toHaveText("LOAN_LIMIT has no message");
  const line = await lineOf(page, "reject LOAN_LIMIT");
  await expect(lit(page).and(page.locator(`[data-line="${line}"]`))).toBeInViewport();
});

test("Show opens the screen of the line at the caret, by keyboard too (FR-022)", async ({ page }) => {
  await expect(page.getByRole("button", { name: "Show this line's screen" })).toBeDisabled();
  await caretTo(page, "reject LOAN_LIMIT");
  await page.keyboard.press("ArrowRight");
  const show = page.getByRole("button", { name: "Show ToolPage" });
  await show.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".board .cap b")).toHaveText("ToolPage");
  await expect(page.getByRole("button", { name: "LOAN_LIMIT", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(show).toBeFocused();
});

test("marks stay with their lines while the text does not parse (FR-023)", async ({ page }) => {
  const tops = () => page.locator(".lines .is-gap").evaluateAll((all) => all.map((i) => (i as HTMLElement).offsetTop));
  const was = await tops();
  const text = await model(page).inputValue();
  await model(page).fill(`}} broken\n${text}`);
  await expect(page.locator(".say")).toContainText("parse failed");
  const line = await model(page).evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
  const now = await tops();
  expect(now.length).toBe(was.length);
  now.forEach((n, i) => expect(Math.abs(n - was[i] - line)).toBeLessThan(1.5));
});

test("the small controls of the mock (FR-024)", async ({ page }) => {
  await tab(page, "ToolPage").click();
  await expect(page.locator(".one input[type=date]")).toHaveCount(2);
  await page.locator(".one").getByRole("button", { name: "reserveTool" }).click();
  await expect(page.locator(".say")).toHaveText(/^reserveTool would record tool-reserved/);
  await page.getByRole("radio", { name: "Phone" }).check({ force: true });
  await expect(page.locator(".board .cap")).toContainText("scroll it to see the rest");
  await page.getByRole("button", { name: "TOOL_TAKEN", exact: true }).click();
  await expect(page.locator(".say")).toHaveText("");
  await expect(page.locator(".one [data-said]")).toBeInViewport();
  await tab(page, "LoanPage").click();
  await expect(page.locator(".one .f-film")).toHaveText(["TOOL_BOOKED is not in the model"]);
});

test("the tabs' numbers add up to the panel's, before and after every gap is closed", async ({ page }) => {
  await expect(page.locator("#cover-h")).toHaveText("5 gaps");
  expect(await tabCounts(page)).toBe(5);
  for (let left = 5; left > 0; left--) {
    const row = page.locator("li.gap").first();
    if (await row.getByRole("textbox").count()) {
      await row.getByRole("textbox").fill("Some words.");
      await row.getByRole("button", { name: "Save" }).click();
    } else await row.locator(".fixes button").first().click();
    await expect(page.locator("li.gap")).toHaveCount(left - 1);
  }
  await expect(page.locator("#cover-h")).toHaveText("1 gap");
  await expect(page.locator(".tabs sup")).toHaveCount(1);
  await expect(tab(page, "ReportDamageScreen").locator("sup")).toContainText("1");
});

test("no serious accessibility finding with the marks and the light on (FR-026)", async ({ page }) => {
  await page.getByRole("button", { name: /^LOAN_LIMIT has no message/ }).click();
  await expect(lit(page).first()).toBeAttached();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
});
