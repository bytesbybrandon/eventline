import { test, expect } from "@playwright/test";

test("arrows follow the data, and pulled ones say so", async ({ page }) => {
  await page.goto("./app");
  const nodes = page.getByTestId("node-list");
  const details = page.getByTestId("node-details");

  await expect(page.getByTestId("edge-legend")).toContainText("pulled by the receiver");

  // Event-driven over a state store: the relay pulls the outbox events, then publishes to the bus.
  await page.getByRole("radio", { name: "State-stored" }).click();
  await nodes.getByRole("button", { name: /^Outbox Relay/ }).click();
  await expect(details).toContainText("pulls from Database");
  await expect(details).toContainText("outbox events");
  await expect(details).toContainText("pushes to Event Bus");
  await expect(page.locator('[data-pull="true"]').first()).toBeAttached();

  // The API starts a query, so a cached read model is queried from the API to the cache.
  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByRole("button", { name: "Load" }).click();
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByTestId("source-name")).toHaveText("twitter-pure");
  await nodes.getByRole("button", { name: /^Bergcache/ }).click();
  await expect(details).toContainText(/pushed by API[^]*query/);
});
