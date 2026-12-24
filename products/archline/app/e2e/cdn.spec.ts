import { test, expect } from "@playwright/test";

test("a CDN stands in front of the design and takes its read load off it", async ({ page }) => {
  await page.goto("./app");
  const nodes = page.getByTestId("node-list");
  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByRole("button", { name: "Load" }).click();
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByTestId("source-name")).toHaveText("twitter-pure");

  await page.getByRole("tab", { name: "Load", exact: true }).click();
  const load = page.getByRole("textbox", { name: "Load of UserProfile" });
  await load.fill("50k rps");
  await load.press("Enter");
  await expect(nodes.getByRole("button", { name: /^API Server ×72/ })).toBeVisible();

  // Nine requests in ten never get past it.
  await page.getByRole("tab", { name: "Data" }).click();
  await page.getByRole("switch", { name: "Serve UserProfile from a CDN" }).click();
  await expect(nodes.getByRole("button", { name: /^API Server ×8/ })).toBeVisible();
  await nodes.getByRole("button", { name: /^CDN/ }).click();
  await expect(page.getByTestId("node-details")).toContainText("pushed by User");
  await expect(page.getByTestId("node-details")).toContainText("Load Balancer");

  // It can't promise the latest data.
  await page.getByRole("tab", { name: "Load", exact: true }).click();
  await page.getByRole("combobox", { name: "Consistency of UserProfile" }).click();
  await page.getByRole("option", { name: /PC\/EC/ }).click();
  await expect(nodes.getByRole("button", { name: /^CDN/ })).toHaveCount(0);
  await page.getByRole("tab", { name: "Arch" }).click();
  await expect(page.getByTestId("arch-text")).toHaveValue(/cdn UserProfile ttl 60s/);
  await expect(page.getByTestId("arch-diagnostic").filter({ hasText: "so its CDN isn't drawn" })).toBeVisible();
});
