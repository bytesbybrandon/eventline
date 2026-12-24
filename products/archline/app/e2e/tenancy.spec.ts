import { test, expect } from "@playwright/test";

test("tenancy decides how stores are split, and warns when tenants would mix", async ({ page }) => {
  await page.goto("./app");
  const nodes = page.getByTestId("node-list");
  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByRole("button", { name: "Load" }).click();
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByTestId("source-name")).toHaveText("twitter-pure");
  const problem = (t: string) => page.getByTestId("arch-diagnostic").filter({ hasText: t });
  const choose = async (name: string) => {
    await page.getByRole("tab", { name: "Data" }).click();
    await page.getByRole("combobox", { name: "Tenancy", exact: true }).click();
    await page.getByRole("option", { name }).click();
  };

  // twitter-pure shards by tweet and user, and its read models never name a tenant.
  await choose("Shared stores");
  await page.getByRole("tab", { name: "Arch" }).click();
  await expect(page.getByTestId("arch-text")).toHaveValue(/tenancy shared by tenantId/);
  await expect(problem("The model shards the store")).toBeVisible();
  await expect(problem("can be read without a tenantId")).toContainText("UserTimeline");

  // Sharding the store by tenant settles the first one.
  await page.getByRole("tab", { name: "Data" }).click();
  await page.getByLabel("Tenant key").fill("userId");
  await page.getByLabel("Tenant key").press("Enter");
  await page.getByRole("combobox", { name: "Shard key of Event Store" }).click();
  await page.getByRole("option", { name: "userId", exact: true }).click();
  await page.getByRole("tab", { name: "Arch" }).click();
  await expect(problem("is spread over every shard")).toHaveCount(0);

  // A store per tenant needs a catalog that says which one.
  await choose("A store per tenant");
  await expect(nodes.getByRole("button", { name: /^Tenant Catalog/ })).toBeVisible();
  await nodes.getByRole("button", { name: /^Event Store/ }).click();
  await expect(page.getByTestId("node-details")).toContainText("per tenant");

  // Some tenants get their own copy of the store, and of its replicas.
  await choose("Shared, some dedicated");
  await page.getByLabel("Tenants with their own stores").fill("Acme, Globex Corp");
  await page.getByLabel("Tenants with their own stores").press("Enter");
  await page.getByRole("button", { name: "Add a replica of Event Store" }).click();
  await expect(nodes.getByRole("button", { name: /^Dedicated Event Store/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^Dedicated Store Replicas/ })).toBeVisible();

  await page.reload();
  await page.getByRole("tab", { name: "Arch" }).click();
  await expect(page.getByTestId("arch-text")).toHaveValue(/tenancy hybrid by userId \{ dedicated: Acme, "Globex Corp" \}/);
  await choose("One tenant");
  await expect(nodes.getByRole("button", { name: /^(Dedicated|Tenant)/ })).toHaveCount(0);
});
