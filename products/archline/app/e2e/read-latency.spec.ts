import { test, expect, type Page } from "@playwright/test";

const SHOP = `actor Customer

customer -> placeOrder(orderId)
  --[default]--> [order-placed { orderId }]

readmodel OrderStatus(orderId) = [order-placed(orderId)] => { orderId }`;

async function importShop(page: Page) {
  await page.goto("./app");
  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByTestId("eventline-text").fill(SHOP);
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByTestId("node-list").getByRole("button", { name: /^OrderStatus/ })).toBeVisible();
}

async function applyLines(page: Page, lines: string) {
  await page.getByRole("tab", { name: "Arch" }).click();
  await page.getByTestId("arch-text").fill(`arch 1\nstyle eda event-sourced monolith\n${lines}\n`);
  await page.getByTestId("arch-apply").click();
  await expect(page.getByTestId("arch-status")).toHaveText("Applied");
}

test("a cache answers the reads of a read model, and zones copy the read model", async ({ page }) => {
  await importShop(page);
  const nodes = page.getByTestId("node-list");
  const details = page.getByTestId("node-details");

  await applyLines(page, "Q: OrderStatus (100 rps) | PA/EL cache");
  await nodes.getByRole("button", { name: /^Read Cache/ }).click();
  await expect(details).toContainText(/pushed by API Server[^]*query/);
  await expect(nodes.getByRole("button", { name: /Replica/ })).toHaveCount(0);

  await applyLines(page, "Q: OrderStatus (100 rps) | PA/EL cache\nzones 2");
  await expect(nodes.getByRole("button", { name: /^DB Replica/ })).toBeVisible();
  await nodes.getByRole("button", { name: /^OrderStatus Replica/ }).click();
  await expect(details).toContainText(/pushed by OrderStatus[^]*replicate/);
});

test("replicas added for the load also cover the loss of a zone", async ({ page }) => {
  await importShop(page);
  await applyLines(page, "Q: OrderStatus (30k rps) | PA/EL\nzones 2");
  const nodes = page.getByTestId("node-list");
  await expect(nodes.getByRole("button", { name: /^DB Replica/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^OrderStatus Replica/ })).toHaveCount(1);
  await expect(nodes.getByRole("button", { name: /^OrderStatus Replicas ×2/ })).toBeVisible();
});
