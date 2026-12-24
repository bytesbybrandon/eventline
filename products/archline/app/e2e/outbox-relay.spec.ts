import { test, expect } from "@playwright/test";

test("choose how the outbox relay reads the store", async ({ page }) => {
  await page.goto("./app");
  const nodes = page.getByTestId("node-list");
  const details = page.getByTestId("node-details");

  // Only event-driven over a state store has an outbox relay.
  await page.getByRole("radio", { name: "State-stored" }).click();
  await page.getByRole("tab", { name: "Data" }).click();
  await page.getByRole("combobox", { name: "Outbox relay of Database" }).click();
  await page.getByRole("option", { name: "CDC (transaction log)" }).click();

  await nodes.getByRole("button", { name: /^Outbox Relay/ }).click();
  await expect(details).toContainText("relay · CDC on log");
  await expect(details).toContainText("tail log");

  await page.getByRole("tab", { name: "Arch" }).click();
  await expect(page.getByTestId("arch-text")).toHaveValue(/primary \{ relay: cdc \}/);

  // Without a bus the choice has no relay to shape, and the text says so.
  await page.getByRole("radio", { name: "Event-sourced" }).click();
  await expect(nodes.getByRole("button", { name: /Outbox Relay/ })).toHaveCount(0);
  await expect(page.getByTestId("arch-diagnostics")).toContainText("has no outbox relay");
});
