import { test, expect } from "@playwright/test";

test("a line that names an element by #id keeps working when eventline renames it", async ({ page }) => {
  await page.goto("./app");
  const nodes = page.getByTestId("node-list");
  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByRole("button", { name: "Load" }).click();
  const model = page.getByTestId("eventline-text");
  await expect(model).toHaveValue(/system TwitterAPI/);
  await model.fill((await model.inputValue()).replace("@arch.cache(bergcache, ttl=24h)", "@arch.cache(bergcache, ttl=24h) @id(user-profile)"));
  await page.getByRole("button", { name: "Import model" }).click();
  // Edited text is named after its system.
  await expect(page.getByTestId("source-name")).toHaveText("TwitterAPI");

  // The Data tab writes the read model's id, not its name.
  await page.getByRole("tab", { name: "Data" }).click();
  await page.getByRole("switch", { name: "Serve UserProfile from a CDN" }).click();
  await expect(nodes.getByRole("button", { name: /^CDN/ })).toBeVisible();
  await page.getByRole("tab", { name: "Arch" }).click();
  const text = page.getByTestId("arch-text");
  await expect(text).toHaveValue(/cdn #user-profile ttl 60s/);

  // Rename the read model in eventline: the line still applies.
  await page.getByRole("tab", { name: "Import model" }).click();
  await model.fill((await model.inputValue()).replace("readmodel UserProfile(userId)", "readmodel AccountProfile(userId)"));
  await page.getByRole("button", { name: "Update model" }).click();
  await expect(nodes.getByRole("button", { name: /^AccountProfile/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^CDN/ })).toBeVisible();
  await page.getByRole("tab", { name: "Data" }).click();
  await expect(page.getByRole("switch", { name: "Serve AccountProfile from a CDN" })).toHaveAttribute("aria-checked", "true");

  // An id the model doesn't have is a warning, like an unknown name.
  await page.getByRole("tab", { name: "Arch" }).click();
  await expect(text).toHaveValue(/cdn #user-profile ttl 60s/);
  await text.fill(`${await text.inputValue()}cache #no-such-view redis\n`);
  await expect(page.locator('[data-testid="arch-diagnostic"][data-severity="warn"]').filter({ hasText: "#no-such-view is not a read model" })).toHaveCount(1);
  await expect(page.locator('[data-testid="arch-diagnostic"][data-severity="error"]')).toHaveCount(0);
});
