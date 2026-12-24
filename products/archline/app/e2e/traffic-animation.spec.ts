import { test, expect } from "@playwright/test";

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
