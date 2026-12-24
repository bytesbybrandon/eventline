import { test, expect, type Page } from "@playwright/test";

/** Where the dots of a site drawing are on screen, now and a moment later. */
const dotsOverTime = (page: Page) =>
  page.evaluate(async () => {
    const places = () =>
      [...document.querySelectorAll('[data-testid="flow-dot"]')].map((dot) => {
        const { x, y } = dot.getBoundingClientRect();
        return `${Math.round(x + window.scrollX)},${Math.round(y + window.scrollY)}`;
      });
    const before = places();
    await new Promise((done) => setTimeout(done, 400));
    return { before, after: places() };
  });

async function expectStill(page: Page) {
  await expect(page.getByTestId("flow-dot").first()).toBeAttached();
  const { before, after } = await dotsOverTime(page);
  expect(after).toEqual(before);
  // They wait along their lines, not piled up in a corner.
  expect(new Set(before).size).toBeGreaterThan(before.length / 2);
}

async function expectMoving(page: Page) {
  await expect(page.getByTestId("flow-dot").first()).toBeAttached();
  const { before, after } = await dotsOverTime(page);
  expect(after).not.toEqual(before);
}

test("the site's moving dots can be paused, and the choice is remembered", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("./");
  // Let the opening finish, so the drawing itself no longer changes.
  await expect(page.getByTestId("live-drawing")).toHaveAccessibleName(/Queue/);
  await expectMoving(page);
  await page.getByRole("button", { name: "Pause traffic" }).click();
  await expectStill(page);

  // Another system is a new drawing, and stays paused.
  await page.getByText("Payroll", { exact: true }).first().click();
  await expect(page.getByTestId("live-drawing")).toHaveAccessibleName(/Balance/);
  await expectStill(page);
  // So do the dots of parts added while it is paused.
  const dots = await page.getByTestId("flow-dot").count();
  await page.getByRole("slider", { name: "Requests a second" }).fill("3");
  await expect.poll(() => page.getByTestId("flow-dot").count()).toBeGreaterThan(dots);
  await expectStill(page);

  await page.goto("./docs/reading-the-diagram");
  await expectStill(page);
  await page.getByRole("button", { name: "Play traffic" }).click();
  await expectMoving(page);
  await page.getByRole("button", { name: "Pause traffic" }).click();
  await expectStill(page);
});

test("the site's dots start still when the system asks for reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await expectStill(page);
  await page.getByRole("button", { name: "Play traffic" }).click();
  await expectMoving(page);
});


test("the diagram's traffic can be switched off, and the choice is remembered", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("./app");
  const dots = page.getByTestId("traffic-dot");
  const animate = page.getByRole("switch", { name: "Animate" });

  // One dot on each of the baseline's three lines: the API Server also draws its write to the store (spec 009 B6, spec 002 Q13).
  await expect(animate).toBeChecked();
  await expect(dots).toHaveCount(3);

  // An imported model without loads is as quiet, and busier once it has them.
  await page.getByRole("button", { name: "Load" }).click();
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByTestId("source-name")).toHaveText("twitter-pure");
  const quiet = await dots.count();
  await page.getByRole("tab", { name: "Load", exact: true }).click();
  await page.getByLabel("Default load").fill("1k rps");
  await page.getByLabel("Default load").press("Enter");
  await expect.poll(() => dots.count()).toBeGreaterThan(quiet + 5);

  await animate.click();
  await expect(dots).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("node-list").getByRole("button", { name: /^Load Balancer/ })).toBeVisible();
  await expect(animate).not.toBeChecked();
  await expect(dots).toHaveCount(0);
});

test("the diagram starts still when the system asks for reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./app");
  const animate = page.getByRole("switch", { name: "Animate" });
  await expect(animate).not.toBeChecked();
  await expect(page.getByTestId("traffic-dot")).toHaveCount(0);

  // It can still be switched on by choice.
  await animate.click();
  await expect(page.getByTestId("traffic-dot")).toHaveCount(3);
});
