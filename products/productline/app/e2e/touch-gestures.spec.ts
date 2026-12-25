import { test, expect, type CDPSession, type Page } from "@playwright/test";

test.use({ hasTouch: true, viewport: { width: 1000, height: 760 } });

type Finger = [x: number, y: number];

const touch = (cdp: CDPSession, type: "touchStart" | "touchMove" | "touchEnd", fingers: Finger[]) =>
  cdp.send("Input.dispatchTouchEvent", { type, touchPoints: fingers.map(([x, y], id) => ({ x, y, id })) });

async function openLargeDiagram(page: Page) {
  await page.goto("./app");
  await page.getByRole("button", { name: "Show design panel" }).click();
  const importTab = page.getByRole("tab", { name: "Import model" });
  await importTab.click();
  await page.getByRole("button", { name: "Load" }).click();
  // On a narrow screen the panel closes itself after an import, leaving the diagram.
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByTestId("source-name")).toHaveText("twitter-pure");
  await expect(importTab).toBeHidden();
}

const scrollOf = (page: Page) => page.getByTestId("diagram-scroll").evaluate((el) => ({ x: el.scrollLeft, y: el.scrollTop }));
const widthOf = async (page: Page) => (await page.getByTestId("diagram").boundingBox())!.width;

test("fingers pan, pinch, select and move nodes", async ({ page }) => {
  await openLargeDiagram(page);
  const cdp = await page.context().newCDPSession(page);
  const node = page.getByTestId("diagram-node-el:actor:user");
  const canvas = (await page.getByTestId("diagram-scroll").boundingBox())!;
  const cx = canvas.x + canvas.width / 2, cy = canvas.y + canvas.height / 2;

  // Pinching out zooms in.
  const before = await widthOf(page);
  await touch(cdp, "touchStart", [[cx - 50, cy], [cx + 50, cy]]);
  await touch(cdp, "touchMove", [[cx - 75, cy], [cx + 75, cy]]);
  await touch(cdp, "touchMove", [[cx - 100, cy], [cx + 100, cy]]);
  await touch(cdp, "touchEnd", []);
  await expect.poll(async () => (await widthOf(page)) / before).toBeGreaterThan(1.5);

  // One finger pans, wherever it lands.
  const start = await scrollOf(page);
  await touch(cdp, "touchStart", [[cx, cy]]);
  await touch(cdp, "touchMove", [[cx - 40, cy]]);
  await touch(cdp, "touchMove", [[cx - 140, cy]]);
  await touch(cdp, "touchEnd", []);
  await expect.poll(async () => (await scrollOf(page)).x - start.x).toBeGreaterThan(80);

  // Fit shows the whole diagram, however large.
  await page.getByRole("button", { name: "Fit diagram to screen" }).click();
  await expect
    .poll(() => page.getByTestId("diagram-scroll").evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight))
    .toBe(true);

  // Press and hold picks a node up.
  const from = (await node.boundingBox())!;
  const nx = from.x + from.width / 2, ny = from.y + from.height / 2;
  await touch(cdp, "touchStart", [[nx, ny]]);
  await expect(node).toHaveClass(/is-dragging/);
  await touch(cdp, "touchMove", [[nx + 30, ny - 60]]);
  await touch(cdp, "touchEnd", []);
  await expect(node).not.toHaveClass(/is-dragging/);
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();
  await expect
    .poll(() => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("archline.document")!).positions)))
    .toEqual(["el:actor:user"]);

  // A tap selects.
  await node.tap();
  await expect(node).toHaveAttribute("aria-pressed", "true");
});
