import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

// WCAG 2.2 A and AA, as far as axe can check it. Everything it finds fails the test.
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
// axe joins the separate SVG texts of a diagram node without a space ("Clientclient"), so it can't match them to the node's
// name. The nodes are left out of this rule and their names are checked in the workspace test instead.
const NAME_RULE = "label-content-name-mismatch";

/** What axe finds, a line each, so one run shows every place to fix. */
async function violations(page: Page, where: string) {
  const all = await new AxeBuilder({ page }).withTags(TAGS).disableRules([NAME_RULE]).analyze();
  const names = await new AxeBuilder({ page }).withRules([NAME_RULE]).exclude(".al-node").analyze();
  return [...all.violations, ...names.violations].flatMap((v) => v.nodes.map((n) => `${where}: ${v.id} at ${n.target.join(" ")}: ${n.any[0]?.message ?? v.help}`));
}

/**
 * Opens a path below the archline address. /nowhere is not a listed route, so the server answers it with a 404 (spec 010
 * FR-010); it is reached by moving inside the app from a listed route instead.
 */
async function open(page: Page, path: string) {
  if (path !== "/nowhere") return page.goto(`.${path}`);
  await page.goto("./");
  await page.evaluate(() => {
    history.pushState(null, "", "nowhere");
    dispatchEvent(new PopStateEvent("popstate"));
  });
}

// Colours are measured once nothing is fading in.
test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: "reduce" }));

const PAGES = ["/", "/docs/getting-started", "/docs/reading-the-diagram", "/docs/loads", "/docs/arch-language", "/docs/rules", "/nowhere"];

for (const [size, width, height] of [["desktop", 1440, 900], ["phone", 390, 844]] as const) {
  test(`the site has no accessibility violations on a ${size}`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width, height });
    const found: string[] = [];
    for (const path of PAGES) {
      await open(page, path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      found.push(...(await violations(page, path)));
    }
    expect(found).toEqual([]);
  });
}

test("the workspace has no accessibility violations in any panel", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("./app");
  await expect(page.getByTestId("node-list")).toBeVisible();
  const found = await violations(page, "baseline");

  await page.getByRole("button", { name: "Load", exact: true }).click();
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByTestId("source-name")).toHaveText("twitter-pure");
  await page.getByRole("radio", { name: "Microservices" }).click();
  await page.getByRole("tab", { name: "Load", exact: true }).click();
  await page.getByLabel("Availability target").fill("99.99");
  await page.getByLabel("Availability target").press("Enter");

  for (const tab of ["Import model", "Arch", "Load", "Services", "Data", "Trace", "Timeline", "Metrics"]) {
    await page.getByRole("tab", { name: tab, exact: true }).click();
    found.push(...(await violations(page, tab)));
  }

  await page.getByRole("tab", { name: "Arch", exact: true }).click();
  await page.getByTestId("arch-reference-open").click();
  await expect(page.getByTestId("arch-reference")).toBeVisible();
  found.push(...(await violations(page, "Statements")));
  await page.keyboard.press("Escape");

  // Voice control finds a node by the text drawn on it, which can wrap anywhere.
  const names = await page.getByTestId("diagram").locator(".al-node").evaluateAll((nodes) =>
    nodes.map((n) => ({
      drawn: [...n.querySelectorAll(".al-node-label")].map((t) => t.textContent).join("").replace(/\s/g, ""),
      spoken: n.getAttribute("aria-label")!.replace(/\s/g, ""),
    })),
  );
  expect(names.length).toBeGreaterThan(10);
  for (const { drawn, spoken } of names) expect(spoken.startsWith(drawn), `${spoken} starts with ${drawn}`).toBe(true);

  await page.getByRole("tab", { name: "Trace" }).click();
  await page.getByTestId("node-list").getByRole("button").first().click();
  found.push(...(await violations(page, "selected node")));
  expect(found).toEqual([]);
});

// 320 px is the width WCAG 1.4.10 Reflow asks content to work at (#289).
for (const width of [320, 390]) test(`the workspace has no accessibility violations on a ${width} px phone`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 });
  await page.goto("./app");
  await expect(page.getByTestId("style-label")).toBeAttached();
  const found = await violations(page, "diagram");
  // Below 1024 px the style toggles are radio groups in the Document menu (#285).
  await page.getByRole("button", { name: "Document menu" }).click();
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("group", { name: "Topology" })).toBeVisible();
  // Colours are measured once the menu has faded in.
  await menu.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
  // An open menu hides the page behind it from assistive technology and keeps focus inside, as Radix menus do, so the
  // page's controls behind it are hidden but can't be reached.
  found.push(...(await violations(page, "document menu")).filter((v) => !v.includes(": aria-hidden-focus at ")));
  expect(found).toEqual([]);
});

for (const [path, name, target] of [
  ["/", "Skip to content", "content"],
  ["/docs/rules", "Skip to content", "content"],
  ["/nowhere", "Skip to content", "content"],
  ["/app", "Skip to diagram", "diagram-region"],
]) {
  test(`the first stop for the keyboard on ${path} skips the header`, async ({ page }) => {
    await open(page, path);
    const link = page.getByRole("link", { name });
    await expect(link).toBeAttached();
    await page.keyboard.press("Tab");
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(page.locator(`#${target}`)).toBeFocused();
  });
}

test("the page declares that it is light only", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("./app");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute("content", "light");
});
