import { test, expect } from "@playwright/test";

test("microservices split an imported model into a gateway and services that own their stores", async ({ page }) => {
  await page.goto("./app");
  const nodes = page.getByTestId("node-list");

  // Baseline microservices: gateway in front of a single core service with its own store.
  await page.getByRole("radio", { name: "Microservices" }).click();
  await expect(page.getByTestId("style-label")).toHaveText("Event-driven, event-sourced, microservices");
  await expect(nodes.getByRole("button", { name: /^API Gateway/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^Core Service/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^Core Event Store/ })).toBeVisible();

  // twitter-pure has no contexts, so it splits by boundary. Each service has its own event store.
  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByRole("button", { name: "Load" }).click();
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByTestId("source-name")).toHaveText("twitter-pure");
  for (const name of ["TweetFeed", "UserTimeline", "UserFollows"]) {
    await expect(nodes.getByRole("button", { name: new RegExp(`^${name} Service`) })).toBeVisible();
    await expect(nodes.getByRole("button", { name: new RegExp(`^${name} Event Store`) })).toBeVisible();
  }
  await expect(nodes.getByRole("button", { name: /^Event Store/ })).toHaveCount(0);
  await expect(nodes.getByRole("button", { name: /^API Server/ })).toHaveCount(0);
  await expect(nodes.getByRole("button", { name: /^Client/ })).toHaveCount(0);

  // Three zones replicate the gateway and run each service on three instances.
  await page.getByRole("tab", { name: "Load", exact: true }).click();
  await page.getByLabel("Zones").fill("3");
  await page.getByLabel("Zones").press("Enter");
  await expect(nodes.getByRole("button", { name: /^API Gateway ×3/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service ×3/ })).toBeVisible();

  // Back to a monolith: one API and one shared store again.
  await page.getByRole("radio", { name: "Monolith" }).click();
  await expect(nodes.getByRole("button", { name: /^API Server ×3/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^Event Store/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /TweetFeed Service/ })).toHaveCount(0);
});

test("event-driven state-stored microservices get one outbox relay per store", async ({ page }) => {
  await page.goto("./app");
  const nodes = page.getByTestId("node-list");
  await page.getByRole("radio", { name: "Microservices" }).click();
  await page.getByRole("radio", { name: "State-stored" }).click();

  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByRole("button", { name: "Load" }).click();
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByTestId("source-name")).toHaveText("twitter-pure");

  for (const name of ["TweetFeed", "UserTimeline", "UserFollows"]) {
    await expect(nodes.getByRole("button", { name: new RegExp(`^${name} Outbox Relay`) })).toBeVisible();
  }
  // The Core Service takes the call no service owns (sendLikeNotification) but writes nothing, so its store gets no relay (spec 009 B16, #273).
  await expect(nodes.getByRole("button", { name: /^Core Database/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /Outbox Relay/ })).toHaveCount(3);
  await expect(nodes.getByRole("button", { name: /^Core Outbox Relay/ })).toHaveCount(0);
});

test("microservices follow eventline contexts before boundaries", async ({ page }) => {
  await page.goto("./app");
  const nodes = page.getByTestId("node-list");
  await page.getByRole("radio", { name: "Microservices" }).click();

  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByTestId("eventline-text").fill(
    [
      "actor Customer",
      "context Ordering {",
      "  boundary Order(orderId)",
      "  customer -> placeOrder(orderId) in Order(orderId)",
      "    --[default]--> [order-placed { orderId }]",
      "  customer -> cancelOrder(orderId) in Order(orderId)",
      "    --[default]--> [order-cancelled { orderId }]",
      "}",
      "context Billing {",
      "  customer -> payInvoice(invoiceId)",
      "    --[default]--> [invoice-paid { invoiceId }]",
      "}",
    ].join("\n"),
  );
  await page.getByRole("button", { name: "Import model" }).click();

  // One service per context (the Order boundary stays inside Ordering), each with its own store.
  await expect(nodes.getByRole("button", { name: /^Ordering Service/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^Billing Service/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^Ordering Event Store/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^Billing Event Store/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^Order Service/ })).toHaveCount(0);
  await expect(nodes.getByRole("button", { name: /^Core Service/ })).toHaveCount(0);
});
