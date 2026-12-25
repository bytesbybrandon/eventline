import { test, expect, type Page } from "@playwright/test";

// Short enough that the baseline diagram at 200% overflows both ways.
test.use({ viewport: { width: 1280, height: 480 } });

const scrollOf = (page: Page) => page.getByTestId("diagram-scroll").evaluate((el) => ({ x: el.scrollLeft, y: el.scrollTop }));

/** A visible point on the canvas that is on a node, or clear of them all. */
const findPoint = (page: Page, onNode: boolean) =>
  page.getByTestId("diagram-scroll").evaluate((el, onNode) => {
    const r = el.getBoundingClientRect();
    for (let y = r.top + 120; y < r.bottom - 100; y += 10) {
      for (let x = r.left + 120; x < r.right - 100; x += 10) {
        const hit = document.elementFromPoint(x, y);
        if (hit && el.contains(hit) && Boolean(hit.closest("[data-node-id]")) === onNode) return { x, y };
      }
    }
    throw new Error("No such point on the canvas");
  }, onNode);

async function expectPan(page: Page, from: { x: number; y: number }, button: "left" | "middle") {
  const before = await scrollOf(page);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down({ button });
  await page.mouse.move(from.x - 60, from.y - 40, { steps: 4 });
  await page.mouse.up({ button });
  await expect.poll(async () => {
    const now = await scrollOf(page);
    return { x: Math.round(now.x - before.x), y: Math.round(now.y - before.y) };
  }).toEqual({ x: 60, y: 40 });
}

test("a mouse pans the canvas without moving nodes", async ({ page }) => {
  await page.goto("./app");
  const canvas = page.getByTestId("diagram-scroll");
  const zoomIn = page.getByRole("button", { name: "Zoom in" });
  await expect(async () => {
    await zoomIn.click();
    expect(await page.getByRole("button", { name: "Fit diagram to screen" }).textContent()).toContain("200%");
  }).toPass();
  const home = { left: 100, top: 20 };
  const recenter = () => canvas.evaluate((el, to) => el.scrollTo(to), home);

  await recenter();
  await expectPan(page, await findPoint(page, false), "left");

  await recenter();
  await expectPan(page, await findPoint(page, true), "middle");

  await recenter();
  const node = await findPoint(page, true);
  await page.mouse.move(node.x, node.y);
  await page.keyboard.down("Space");
  await expect(canvas).toHaveAttribute("data-pan", "ready");
  await expectPan(page, node, "left");
  await page.keyboard.up("Space");
  await expect(canvas).toHaveAttribute("data-pan", "none");

  // Nothing was moved or selected along the way.
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await expect(canvas.locator("[data-node-id][aria-pressed=true]")).toHaveCount(0);

  // Space still selects a node reached with Tab, even with the pointer over the canvas.
  await page.keyboard.press("Tab");
  const client = page.getByTestId("diagram").getByRole("button", { name: "Client, client" });
  await client.focus();
  await page.keyboard.press("Space");
  await expect(client).toHaveAttribute("aria-pressed", "true");

  // Without Space, dragging a node still moves it.
  const from = await findPoint(page, true);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 80, from.y + 80, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();
});
