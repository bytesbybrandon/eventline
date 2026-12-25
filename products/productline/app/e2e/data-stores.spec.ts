import { test, expect } from "@playwright/test";

test("caches come from the model, and read models can be placed on a store of their own", async ({ page }) => {
  await page.goto("./app");
  const nodes = page.getByTestId("node-list");
  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByRole("button", { name: "Load" }).click();
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByTestId("source-name")).toHaveText("twitter-pure");

  // twitter-pure annotates its read models with @arch.cache(bergcache, ...).
  await expect(nodes.getByRole("button", { name: /^Bergcache/ })).toBeVisible();

  // Place two read models on one sharded key-value store.
  await page.getByRole("tab", { name: "Data" }).click();
  const form = page.getByTestId("store-form");
  await form.getByRole("checkbox", { name: "UserTimeline" }).check();
  await form.getByRole("checkbox", { name: "UserProfile" }).check();
  await form.getByLabel("Store name").fill("Timelines");
  await form.getByRole("combobox", { name: "Kind of the new store" }).click();
  await page.getByRole("option", { name: "Key-value" }).click();
  await form.getByRole("combobox", { name: "Shard key of the new store" }).click();
  await page.getByRole("option", { name: "userId" }).click();
  await form.getByRole("button", { name: "Create store" }).click();
  await expect(nodes.getByRole("button", { name: /^Timelines database/ })).toBeVisible();

  await page.getByRole("button", { name: "Add a replica of Timelines" }).click();
  await expect(nodes.getByRole("button", { name: /^Timelines Replica(?! ×)/ })).toBeVisible();

  // Give one read model a different cache.
  await page.getByRole("combobox", { name: "Cache for UserProfile" }).click();
  await page.getByRole("option", { name: "Redis" }).click();
  await expect(nodes.getByRole("button", { name: /^Redis/ })).toBeVisible();

  // It is all in the architecture text, and it survives a reload.
  await page.reload();
  await page.getByRole("tab", { name: "Arch" }).click();
  const text = page.getByTestId("arch-text");
  await expect(text).toHaveValue(/store Timelines \{ readmodels: UserTimeline, UserProfile; kind: key-value; shard: userId; replicas: 1 \}/);
  await expect(text).toHaveValue(/cache UserProfile redis ttl 24h/);

  await page.getByRole("tab", { name: "Data" }).click();
  await page.getByRole("button", { name: "Remove store Timelines" }).click();
  await expect(nodes.getByRole("button", { name: /^Timelines/ })).toHaveCount(0);
});

const ORDERS = [
  "actor Customer",
  "boundary Orders(orderId) @arch.shard(orderId)",
  "customer -> placeOrder(orderId) in Orders(orderId)",
  "  --[default]--> [order-placed { orderId }]",
  "readmodel OrderStatus(orderId) = [order-placed(orderId)] => { orderId } @arch.cache(redis, ttl=5m)",
  "readmodel OrderHistory(orderId) = [order-placed(orderId)] => { orderId } @arch.cache(memcache)",
];

test("@arch annotations in the model set caches and shard keys, and .arch lines win over them", async ({ page }) => {
  await page.goto("./app");
  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByTestId("eventline-text").fill(ORDERS.join("\n"));
  await page.getByRole("button", { name: "Import model" }).click();
  const nodes = page.getByTestId("node-list");
  await expect(nodes.getByRole("button", { name: /^Redis/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^Memcache/ })).toBeVisible();
  await page.getByRole("tab", { name: "Data" }).click();
  const shard = page.getByRole("combobox", { name: "Shard key of Event Store" });
  await expect(shard).toHaveText("orderId (model)");

  // The text wins: another engine for one read model, and no shard key.
  await page.getByRole("tab", { name: "Arch" }).click();
  const text = page.getByTestId("arch-text");
  await text.fill(`${await text.inputValue()}\ncache OrderStatus memcache\nprimary { shard: none }\n`);
  await page.getByTestId("arch-apply").click();
  await expect(nodes.getByRole("button", { name: /^Redis/ })).toHaveCount(0);
  await expect(nodes.getByRole("button", { name: /^Memcache/ })).toBeVisible();
  await page.getByRole("tab", { name: "Data" }).click();
  await expect(shard).toHaveText("Not sharded");
});

test("an @arch annotation archline can't read stops the import with its line", async ({ page }) => {
  await page.goto("./app");
  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByTestId("eventline-text").fill(ORDERS.join("\n").replace("@arch.shard(orderId)", "@arch.shard(customerId)"));
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByRole("alert")).toContainText("Write @arch.shard(field), with one of the boundary's parameters (orderId) (line 2)");
});
