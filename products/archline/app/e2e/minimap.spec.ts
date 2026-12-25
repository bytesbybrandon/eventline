import { test, expect } from "@playwright/test";

test("the minimap appears for a large diagram and moves the canvas", async ({ page }) => {
  await page.goto("./app");
  const canvas = page.getByTestId("diagram-scroll");
  const minimap = page.getByTestId("minimap");
  const frame = page.getByTestId("minimap-frame");
  const fit = page.getByRole("button", { name: "Fit diagram to screen" });
  const scrollLeft = () => canvas.evaluate((el) => el.scrollLeft);
  const maxScroll = () => canvas.evaluate((el) => el.scrollWidth - el.clientWidth);
  const frameX = async () => (await frame.boundingBox())!.x;
  const frameRight = async () => { const f = (await frame.boundingBox())!; return f.x + f.width; };

  // Nothing to navigate while everything is on screen.
  await fit.click();
  await expect(minimap).toBeHidden();

  await expect(async () => {
    await page.getByRole("button", { name: "Zoom in" }).click();
    expect(await fit.textContent()).toContain("200%");
  }).toPass();
  await expect(minimap).toBeVisible();

  // The frame follows the canvas. It moves on the scroll and resize events, a rendering step after the scroll,
  // so wait for it to reach the edge of the map instead of reading it straight after scrolling.
  const map = (await page.getByTestId("minimap-drawing").boundingBox())!;
  await canvas.evaluate((el) => el.scrollTo({ left: 0 }));
  await expect.poll(frameX).toBeLessThan(map.x + 1);
  await canvas.evaluate((el) => el.scrollTo({ left: 200 }));
  await expect.poll(frameX).toBeGreaterThan(map.x + 5);

  // Clicking the map goes there.
  const y = map.y + map.height / 2;
  await page.mouse.click(map.x + map.width - 3, y);
  await expect.poll(async () => (await maxScroll()) - (await scrollLeft())).toBeLessThan(2);
  await expect.poll(frameRight).toBeGreaterThan(map.x + map.width - 1);

  // Dragging the frame moves the canvas with it.
  const held = (await frame.boundingBox())!;
  const x = held.x + held.width / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 20, y, { steps: 4 });
  await expect.poll(frameX).toBeLessThan(held.x - 15);
  await page.mouse.move(map.x - 100, y, { steps: 4 });
  await page.mouse.up();
  await expect.poll(scrollLeft).toBe(0);

  await page.getByRole("button", { name: "Hide minimap" }).click();
  await expect(minimap).toBeHidden();
  await page.getByRole("button", { name: "Show minimap" }).click();
  await expect(minimap).toBeVisible();
});
