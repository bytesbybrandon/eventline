import { test, expect } from "@playwright/test";

test("the landing page leads to the app and the docs", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tickets go on sale at noon.");

  await page.getByRole("link", { name: "Read the docs" }).click();
  await expect(page).toHaveURL(/\/docs\/getting-started$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Getting started");

  // The docs navigate between pages, and the rules page lists the engine's rules.
  await page.getByRole("navigation", { name: "Previous and next" }).getByRole("link", { name: /Reading the diagram/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reading the diagram");
  await page.goto("./docs/rules");
  await expect(page.getByTestId("doc-article")).toContainText("relay-unused");

  await page.goto("./");
  await page.getByRole("link", { name: "Open archline" }).first().click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByTestId("node-list")).toBeAttached();
});

test("the docs are a numbered set of sheets whose drawings open in the app", async ({ page }) => {
  await page.goto("./docs/getting-started");
  await expect(page.getByTestId("doc-title-block")).toContainText("1 of 5");
  const drawings = page.getByTestId("doc-drawing");
  await expect(drawings.first()).toHaveAccessibleName(/Customer.*OrderStatus/);
  await expect(drawings.last()).toHaveAccessibleName(/API Server ×2.*Load Balancer/);

  // Each load and promise is drawn from the lines shown with it.
  await page.getByRole("navigation", { name: "Docs", exact: true }).getByRole("link", { name: "Loads and promises" }).click();
  await expect(page.getByTestId("doc-title-block")).toContainText("3 of 5");
  await expect(drawings).toHaveCount(5);
  const added = [/API Server ×4,.*Load Balancer/, /API Server ×1–8,.*Queue/, /Read Cache/, /DB Replica, SeatMap Replica/, /Health Checks/];
  for (const part of added) await expect(page.getByRole("img", { name: part }).first()).toBeAttached();

  await page.getByRole("link", { name: "Open this design" }).first().click();
  await expect(page).toHaveURL(/\/app$/);
  await page.getByRole("tab", { name: "Timeline" }).click();
  await expect(page.getByTestId("timeline-entry-0")).toContainText("C: reserveSeat (500 rps)");
});

test("no docs sheet is wider than a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const slug of ["getting-started", "reading-the-diagram", "loads", "arch-language", "rules"]) {
    await page.goto(`./docs/${slug}`);
    await expect(page.getByTestId("doc-title-block")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), slug).toBeLessThanOrEqual(0);
  }
});

test("the design made on the landing page opens in the app", async ({ page }) => {
  await page.goto("./");
  const drawing = page.getByTestId("live-drawing");
  const parts = page.getByTestId("parts-list");

  // The opening adds the first two demands by itself.
  await expect(drawing).toHaveAccessibleName(/800 requests a second: API Server ×2–4,.*Queue/);

  // The sentence is written as .arch lines.
  const lines = page.getByTestId("demand-lines");
  await expect(lines).toContainText("C: reserveSeat (160 rps, burst x10) | PA/EL idempotent(seatId)");

  await page.getByRole("button", { name: "survive losing a zone" }).click();
  await expect(parts).toContainText("DB Replica");
  await expect(lines).toContainText("zones 2");
  await page.getByRole("button", { name: "absorb 10× the reservations" }).click();
  await expect(parts).not.toContainText("Queue");
  await page.getByRole("slider", { name: "Requests a second" }).fill("3");
  await expect(parts).toContainText("API Server ×10");

  await page.getByRole("link", { name: "Open this design" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await page.getByRole("tab", { name: "Timeline" }).click();
  await expect(page.getByTestId("timeline-entry-1")).toContainText("Q: SeatMap (4900 rps)");
  await expect(page.getByTestId("timeline-entry-2")).toContainText("zones 2");

  // Work done in the app is still there after a visit to the landing page.
  await page.getByRole("tab", { name: "Load", exact: true }).click();
  await page.getByLabel("Availability target").fill("99.99");
  await page.getByLabel("Availability target").press("Enter");
  await expect(page.getByTestId("timeline-entry-3")).toBeVisible();
  await page.getByRole("link", { name: "archline home" }).click();
  await page.getByRole("link", { name: "Open archline" }).first().click();
  await page.getByRole("tab", { name: "Timeline" }).click();
  await expect(page.getByTestId("timeline-entry-3")).toBeVisible();
});

for (const [width, height] of [[1440, 900], [390, 844]]) {
  test(`the landing page fits a ${width}px screen and no line runs behind a part`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("./");
    await expect(page.getByTestId("live-drawing")).toHaveAccessibleName(/Queue/);
    // Lines to and from the seat map have to go around the parts beside it.
    const crossings = (part: string) => page.getByTestId("live-drawing").evaluate((svg, name) => {
      const at = (g: Element) => /translate\(([-\d.]+) ([-\d.]+)\)/.exec(g.getAttribute("transform")!)!.slice(1).map(Number);
      const [x, y] = at(svg.querySelector(`[data-part="${name}"]`)!);
      return [...svg.querySelectorAll<SVGPathElement>(".al-wire")].filter((p) => {
        const inside = (l: number) => {
          const q = p.getPointAtLength(l);
          return q.x > x + 1 && q.x < x + 183 && q.y > y + 1 && q.y < y + 63;
        };
        return Array.from({ length: 200 }, (_, i) => (i / 199) * p.getTotalLength()).some(inside);
      }).length;
    }, part);
    await page.getByRole("button", { name: "survive losing a zone" }).click();
    await expect(page.getByTestId("live-drawing")).toHaveAccessibleName(/DB Replica, SeatMap Replica/);
    expect(await crossings("SeatMap Replica")).toBe(0);
    await page.getByRole("button", { name: "keep the seat map fast" }).click();
    await expect(page.getByTestId("live-drawing")).toHaveAccessibleName(/Read Cache.*DB Replica, SeatMap Replica/);
    expect(await crossings("SeatMap Replica")).toBe(0);
    expect(await crossings("Read Cache")).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

test("changing the architecture file settles its warnings", async ({ page }) => {
  await page.goto("./");
  const status = page.getByTestId("arch-status");
  await expect(status).toHaveText("4 warnings to settle");
  await page.getByRole("button", { name: /^What Seats runs on/ }).click();
  await expect(status).toHaveText("3 warnings to settle");
  await page.getByRole("button", { name: /^Telling repeated reservations apart/ }).click();
  await page.getByRole("button", { name: /^How current the seat map is/ }).click();
  await expect(status).toHaveText("Nothing left to settle.");

  await page.getByRole("link", { name: "Open this file" }).click();
  await page.getByRole("tab", { name: "Arch" }).click();
  await expect(page.getByTestId("arch-text")).toHaveValue(/run Seats on containers/);
});

test("picking another example system redraws the page and keeps the demands", async ({ page }) => {
  await page.goto("./");
  const drawing = page.getByTestId("live-drawing");
  // A click during the opening stops it, so let it finish first.
  await expect(drawing).toHaveAccessibleName(/Queue/);
  await page.getByRole("button", { name: "survive losing a zone" }).click();

  await page.getByText("Payroll", { exact: true }).first().click();
  await expect(page.getByRole("radio", { name: "Payroll" })).toBeChecked();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Payday lands at midnight.");
  await expect(page.getByRole("button", { name: "survive losing a zone" })).toHaveAttribute("aria-pressed", "true");
  await expect(drawing).toHaveAccessibleName(/Employer, Staff, Balance, bank-transfer.*DB Replica/);
  await expect(page.getByTestId("title-block")).toContainText("800 rps");

  await page.getByRole("radio", { name: "Payroll" }).press("ArrowRight");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Voting closes at nine.");
  await expect(drawing).toHaveAccessibleName(/Viewer, Tally.*DB Replica/);
  await expect(page.getByTestId("title-block")).toContainText("800 rps");

  await page.getByRole("link", { name: "Open this design" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByTestId("node-list")).toContainText("Tally");
});

for (const [name, values] of [
  ["Payroll", [/^What Salaries runs on/, /^Telling repeated payments apart/, /^How current a balance is/]],
  ["Live vote", [/^How many instances/, /^What the tally is sharded by/, /^Telling repeated votes apart/, /^How current the tally is/]],
] as const) {
  test(`every warning in the ${name} file can be settled`, async ({ page }) => {
    await page.goto("./");
    await page.getByText(name, { exact: true }).first().click();
    const status = page.getByTestId("arch-status");
    await expect(status).toHaveText("4 warnings to settle");
    for (const value of values) await page.getByRole("button", { name: value }).click();
    await expect(status).toHaveText("Nothing left to settle.");
  });
}
