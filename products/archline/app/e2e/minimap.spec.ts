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

  // Nothing to navigate while everything is on screen.
  await fit.click();
  await expect(minimap).toBeHidden();

  await expect(async () => {
    await page.getByRole("button", { name: "Zoom in" }).click();
    expect(await fit.textContent()).toContain("200%");
  }).toPass();
  await expect(minimap).toBeVisible();

  // The frame follows the canvas.
  await canvas.evaluate((el) => el.scrollTo({ left: 0 }));
  await expect.poll(scrollLeft).toBe(0);
  const leftmost = await frameX();
  await canvas.evaluate((el) => el.scrollTo({ left: 200 }));
  await expect.poll(frameX).toBeGreaterThan(leftmost + 5);

  // Clicking the map goes there.
  const map = (await page.getByTestId("minimap-drawing").boundingBox())!;
  const y = map.y + map.height / 2;
  await page.mouse.click(map.x + map.width - 3, y);
  await expect.poll(async () => (await maxScroll()) - (await scrollLeft())).toBeLessThan(2);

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
