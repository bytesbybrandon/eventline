import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "@playwright/test";

// frontline's docs page in the production build (spec 077): direct loads, anchors, the way in and out, phone widths and axe.
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const CHECKS = ["unoffered-command", "unshown-read-model", "unmessaged-refusal", "list-without-empty", "stale-front-fact"];

test("the page loads directly, after a reload, and at a check's anchor", async ({ page }) => {
  for (const address of ["./docs", "./docs/"]) {
    expect((await page.goto(address))!.status()).toBe(200);
    await expect(page).toHaveTitle("frontline docs");
    expect((await page.reload())!.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("frontline docs");
  }
  await page.goto("about:blank");
  await page.goto("./docs/#list-without-empty");
  await expect(page.locator("#list-without-empty")).toBeInViewport();
  expect(await page.locator("#list-without-empty").evaluate((el) => el.getBoundingClientRect().top)).toBeLessThan(60);
});

test("every link inside the page has its target, and every check has its example", async ({ page }) => {
  await page.goto("./docs/");
  await expect(page.locator("h3")).toHaveCount(CHECKS.length);
  expect(await page.locator("h3").evaluateAll((all) => all.map((el) => el.id))).toEqual(CHECKS);
  for (const kind of [".is-gap", ".is-ok"]) await expect(page.locator(`.ex ${kind}`)).toHaveCount(CHECKS.length);
  const missing = await page.locator('.docs a[href^="#"]').evaluateAll((all) => all.map((a) => a.getAttribute("href")!).filter((h) => !document.getElementById(h.slice(1))));
  expect(missing).toEqual([]);
  await expect(page.getByRole("group", { name: "What frontline-axi help prints" })).toContainText("frontline-axi check <model>");
});

test("Docs on the landing page and in the app opens it, and its header leads back", async ({ page }) => {
  for (const [from, place] of [["./", ".head"], ["./", ".foot"], ["./app/", ".top"]]) {
    await page.goto(from);
    await page.locator(place).getByRole("link", { name: "Docs" }).click();
    await expect(page).toHaveURL(/\/frontline\/docs\/$/);
    await expect(page).toHaveTitle("frontline docs");
    expect(await page.evaluate(() => scrollY)).toBe(0);
  }
  await page.locator(".head").getByRole("link", { name: "Open the app" }).click();
  await expect(page).toHaveURL(/\/frontline\/app\//);
  await page.goBack();
  await page.locator(".head").getByRole("link", { name: "frontline" }).click();
  await expect(page).toHaveTitle("frontline: what did you forget to draw?");
});

for (const width of [1280, 390, 320]) {
  test(`at ${width} px the page does not scroll sideways and has no axe violation`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("./docs/");
    await expect(page.locator("h1")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    // The footer comes after the text, so nothing spills over it.
    const [main, foot] = await Promise.all(["#content", ".foot"].map((s) => page.locator(s).evaluate((el) => { const r = el.getBoundingClientRect(); return [r.top, r.bottom]; })));
    expect(foot[0]).toBeGreaterThanOrEqual(main[1]);
    const [side] = await page.locator(".side").evaluateAll((all) => all.map((el) => el.getBoundingClientRect()));
    if (width < 960) expect(main[0]).toBeGreaterThanOrEqual(side.bottom);
    const wide = await page.locator(".docs *:not(.shell, .shell *, .sr, .skip)").evaluateAll((all, w) => all.filter((el) => el.getBoundingClientRect().right > w + 0.5).map((el) => el.outerHTML.slice(0, 80)), width);
    expect(wide).toEqual([]);
    const found = (await new AxeBuilder({ page }).withTags(TAGS).analyze()).violations;
    expect(found.flatMap((v) => v.nodes.map((n) => `${v.id} at ${n.target.join(" ")}`))).toEqual([]);
  });
}
