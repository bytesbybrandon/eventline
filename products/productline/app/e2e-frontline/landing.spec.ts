import fs from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

// frontline's landing page in the production build (spec 076 FR-022): the film, the message, the wall, the way into the app,
// reduced motion, a phone, direct loads and axe.
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const GAPS = 5;
const said = (page: Page) => page.getByLabel("What should the screen say?");
const mark = (page: Page) => page.locator(".easel .f-film");
const loose = (page: Page) => page.locator(".peel").evaluate((el) => Number(getComputedStyle(el).getPropertyValue("--k")));
const peel = async (page: Page) => {
  await page.getByRole("button", { name: "Peel it back" }).click();
  await expect.poll(() => loose(page)).toBe(1);
};
const violations = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(TAGS).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} at ${n.target.join(" ")}`));

test("every address loads directly and after a reload", async ({ page }) => {
  for (const [address, title] of [["./", "frontline: what did you forget to draw?"], ["./app", "billing.dsl - frontline"], ["./app/", "billing.dsl - frontline"]]) {
    expect((await page.goto(address))!.status()).toBe(200);
    await expect(page).toHaveTitle(title);
    expect((await page.reload())!.status()).toBe(200);
    await expect(page).toHaveTitle(title);
  }
});

test("the served page names frontline before any script runs", async ({ request }) => {
  const html = await (await request.get("./")).text();
  expect(html).toContain("<title>frontline</title>");
  expect(html).toContain('content="frontline turns an eventline model');
});

test("the page has a loose corner, and scrolling peels the film and lays it back", async ({ page }) => {
  await page.goto("./");
  await expect.poll(() => loose(page)).toBeCloseTo(0.075, 3);
  await page.mouse.wheel(0, 500);
  await expect.poll(() => loose(page)).toBeGreaterThan(0.3);
  await page.mouse.wheel(0, -500);
  await expect.poll(() => loose(page)).toBeCloseTo(0.075, 3);
});

test("a written message clears the gap by the engine, and opens on its own screen in the app", async ({ page }) => {
  await page.goto("./");
  await peel(page);
  await expect(page.locator(".ask__line")).toContainText("reject LOAN_LIMIT");
  await expect(mark(page)).toHaveText("LOAN_LIMIT has no message");
  const words = 'No more than "three" (or C:\\) // $& please';
  await said(page).fill(words);
  await expect(page.locator(".easel .g-error")).toHaveText(`LOAN_LIMIT ${words}`);
  await expect(mark(page)).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText(`${GAPS - 1} gaps left.`);
  await expect(page.locator(".ask__kept")).toContainText('LOAN_LIMIT="No more than \\"three\\" (or C:\\\\) // $& please"');
  await expect(page.locator(".scrap")).toHaveCount(0);

  await said(page).fill("");
  await expect(mark(page)).toHaveText("LOAN_LIMIT has no message");
  await expect(page.locator(".ask__kept")).toHaveCount(0);

  await said(page).fill(words);
  await page.getByRole("link", { name: "Open this screen in the app" }).click();
  await expect(page).toHaveURL(/\/app\/\?model=tool-library&screen=ToolPage&state=reject%3ALOAN_LIMIT$/);
  for (const again of [false, true]) {
    if (again) await page.reload();
    await expect(page.getByRole("radio", { name: "tool-library.dsl" })).toBeChecked();
    await expect(page.locator(".board .cap b")).toHaveText("ToolPage");
    await expect(page.locator(".one .g-error")).toHaveText(`LOAN_LIMIT ${words}`);
    await expect(page.locator("#cover-h")).toHaveText(`${GAPS - 1} gaps`);
  }
});

test("the question stays where it is while the answer is written", async ({ page }) => {
  await page.goto("./");
  await peel(page);
  const top = async () => (await said(page).boundingBox())!.y;
  const before = await top();
  for (const words of ["a", "A longer answer that takes the model's line over one more row, and then some more of it to be sure."]) {
    await said(page).fill(words);
    await expect(page.locator(".ask__kept")).toContainText(words);
    expect(await top()).toBeCloseTo(before, 0);
  }
});

test("the example is typed in on a press", async ({ page }) => {
  await page.goto("./");
  await peel(page);
  await page.getByRole("button", { name: "Write one for me" }).click();
  await expect(page.locator(".easel .g-error")).toContainText("Bring one back to reserve another.");
  await expect(page.getByRole("link", { name: "Open this screen in the app" })).toBeVisible();
});

test("scrolling through the page settles every gap, one after another", async ({ page }) => {
  await page.goto("./");
  const end = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < end; y += 250) {
    await page.mouse.wheel(0, 250);
    await page.waitForTimeout(60);
  }
  await expect(page.locator(".last__go")).toContainText("Every gap in the tool library has an answer");
  await expect(page.locator(".tile .film--say:not([inert])")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Peel off the rest" })).toHaveCount(0);
  await page.locator(".last__go").getByRole("link", { name: "Open the app" }).click();
  await expect(page.locator("#cover-h")).toHaveText("Everything is covered");
  await expect(page.locator(".f-film")).toHaveCount(0);
  // Each page keeps its own layout on the one document they share (spec 076 plan, Risks).
  const layout = () => page.evaluate(() => [getComputedStyle(document.body).display, document.documentElement.scrollHeight]);
  const arrived = await layout();
  expect(arrived[0]).toBe("flex");
  await page.reload();
  await expect(page.locator("#cover-h")).toHaveText("Everything is covered");
  expect(await layout()).toEqual(arrived);
  await page.locator(".top .mark").click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect((await layout())[0]).toBe("block");
  await expect(page.getByRole("status")).toBeEmpty();
});

test("with reduced motion only a press takes film off, and the keyboard reaches all of it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  const end = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < end; y += 400) await page.mouse.wheel(0, 400);
  await page.waitForTimeout(300);
  expect(await loose(page)).toBeCloseTo(0.075, 3);
  await expect(page.locator(".tile .film--say:not([inert])")).toHaveCount(GAPS - 1);
  await expect(said(page)).toHaveValue("");

  await page.getByRole("button", { name: "Peel it back" }).press("Enter");
  await expect.poll(() => loose(page)).toBe(1); // it comes off on the next frame
  await expect(page.locator("#ask-h")).toBeFocused();
  for (let left = GAPS - 1; left; left--) {
    const sheet = page.locator(".tile .film--say:not([inert])").first();
    await sheet.press("Enter");
    await expect(page.locator(".tile__under:focus")).toHaveCount(1);
    await expect(page.getByRole("status")).toHaveText(`${left} ${left === 1 ? "gap" : "gaps"} left.`);
  }
  await page.getByRole("button", { name: "Peel off the rest" }).press("Enter");
  await expect(page.getByRole("status")).toHaveText("Nothing left out.");
  await expect(page.locator(".last__go").getByRole("link", { name: "Open the app" })).toBeFocused();
});

test("on a phone nothing scrolls sideways or stays put, and a small scroll takes the film off", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await page.mouse.wheel(0, 60);
  await expect.poll(() => loose(page)).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  for (const el of [".peel", ".wall__pin"]) expect(await page.locator(el).evaluate((e) => getComputedStyle(e).position)).not.toBe("sticky");
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("without session storage the app opens the model as it ships", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "sessionStorage", { get() { throw new Error("no storage"); } }));
  await page.goto("./");
  await peel(page);
  await said(page).fill("words");
  await expect(page.locator(".easel .g-error")).toContainText("words");
  await page.locator(".head").getByRole("link", { name: "Open the app" }).click();
  await expect(page.locator("#cover-h")).toHaveText(`${GAPS} gaps`);
});

test("the page says its model is an example, and links to its text", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator(".foot")).toContainText("The tool library is an example model, written for this page.");
  await expect(page.getByRole("link", { name: "Read its text" })).toHaveAttribute("href", /products\/productline\/app\/src\/examples\/frontline\/tool-library\.dsl$/);
});

for (const [name, size] of [["desktop", { width: 1280, height: 800 }], ["phone", { width: 390, height: 844 }]] as const) {
  test(`the page has no axe violation at ${name} width, before and after its gaps are closed`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(size);
    await page.goto("./");
    await page.getByRole("heading", { level: 1 }).waitFor();
    expect(await violations(page)).toEqual([]);
    await page.getByRole("button", { name: "Peel it back" }).click();
    await page.getByRole("button", { name: "Peel off the rest" }).click();
    await expect(page.getByRole("status")).toHaveText("Nothing left out.");
    expect(await violations(page)).toEqual([]);
  });
}

// PERFORMANCE-STANDARDS.md: from a key in the message box to the drawn screen, with no pause.
test("a key in the message box shows on the screen within 100 ms", async ({ page }) => {
  await page.goto("./");
  await peel(page);
  const took: number[] = [];
  for (const key of "No more") {
    await page.evaluate(() => performance.clearMarks());
    await said(page).press(key === " " ? "Space" : key);
    await page.waitForFunction(() => performance.getEntriesByName("pl:painted").length > 0);
    took.push(await page.evaluate(() => performance.getEntriesByName("pl:painted").at(-1)!.startTime - performance.getEntriesByName("pl:key").at(-1)!.startTime));
  }
  console.log(`key to painted on the landing page: ${took.map((t) => t.toFixed(1)).join(", ")} ms`);
  expect(Math.max(...took)).toBeLessThan(100);
});

// Each build shares index.html and public/ with archline, whose icon both of the others used to show (spec 076 FR-025).
test("the linked icon is frontline's mark, and archline's is not in the build", async ({ page, baseURL }) => {
  await page.goto("./");
  const link = page.locator('link[rel="icon"]');
  await expect(link).toHaveCount(1);
  const icon = new URL((await link.getAttribute("href"))!, page.url());
  expect(icon.pathname.startsWith(new URL(baseURL!).pathname)).toBe(true);
  const served = await page.request.get(icon.href);
  expect(served.status()).toBe(200);
  expect(served.headers()["content-type"]).toContain("image/svg+xml");
  expect(await served.text()).toBe(fs.readFileSync(new URL("../src/icons/frontline.svg", import.meta.url), "utf8"));
  expect((await page.request.get("./favicon.svg")).status()).toBe(404);
});
