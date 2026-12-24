import { test, expect } from "@playwright/test";

const SHOP = `actor Customer { auth: session }
service OrderService { team: orders }
service StockService { team: stock }
service PaymentService { team: payments }

OrderService -> placeOrder(orderId)
  -[default]-> [order-placed { orderId }]

policy ReserveOnOrder = order-placed { orderId }
  -> StockService -> reserveStock(orderId)

StockService -> reserveStock(orderId)
  -[default]-> [stock-reserved { orderId }]

policy ChargeOnStock = stock-reserved { orderId }
  -> PaymentService -> chargeCard(orderId)

PaymentService -> chargeCard(orderId)
  -[default]-> [card-charged { orderId }]

StockService -> releaseStock(orderId)
  -[default]-> [stock-released { orderId }]
`;

test("a chain of commands across services is a workflow that can be highlighted, orchestrated and undone", async ({ page }) => {
  await page.goto("./app");
  const nodes = page.getByTestId("node-list");
  await page.getByRole("radio", { name: "Microservices" }).click();
  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByTestId("eventline-text").fill(SHOP);
  await page.getByRole("button", { name: "Import model" }).click();

  await page.getByRole("tab", { name: "Services" }).click();
  const flow = page.getByTestId("workflow-placeOrder");
  await expect(flow.getByRole("listitem")).toHaveCount(3);
  await expect(flow.getByRole("listitem").nth(2)).toContainText("stock-reserved");
  await page.getByRole("button", { name: "Highlight placeOrder in the diagram" }).click();
  await expect(page.getByTestId("highlight-banner")).toContainText("Workflow placeOrder");
  await page.getByRole("button", { name: "Clear highlight" }).click();

  // Every step but the last needs something that takes it back, or a word that it stands.
  const undo = (name: string) => page.getByRole("combobox", { name: `What undoes ${name}` });
  await expect(undo("chargeCard")).toHaveCount(0);
  await page.getByRole("tab", { name: "Arch" }).click();
  const missing = page.getByTestId("arch-diagnostic").filter({ hasText: "nothing takes back" });
  await expect(missing).toContainText("placeOrder or reserveStock");
  await page.getByRole("tab", { name: "Services" }).click();
  await undo("placeOrder").click();
  await page.getByRole("option", { name: "Meant to stand" }).click();
  await undo("reserveStock").click();
  await page.getByRole("option", { name: "Undone by releaseStock" }).click();

  await page.getByRole("combobox", { name: "How placeOrder runs" }).click();
  await page.getByRole("option", { name: "Orchestrated" }).click();
  await nodes.getByRole("button", { name: /^placeOrder Orchestrator/ }).click();
  const details = page.getByTestId("node-details");
  // Event-driven split topologies always have a bus, and the event store publishes to it (spec 009 B1, B2).
  await expect(details).toContainText("Event Busorder-placed");
  await expect(details).toContainText("PaymentServicechargeCard");
  await expect(details).toContainText("undo: releaseStock");

  await page.reload();
  await page.getByRole("tab", { name: "Arch" }).click();
  const text = page.getByTestId("arch-text");
  await expect(text).toHaveValue(/workflow placeOrder orchestrated/);
  await expect(text).toHaveValue(/undo reserveStock with releaseStock/);
  await expect(missing).toHaveCount(0);

  // As functions, the orchestrator reaches the command itself. One API with one store needs no workflow.
  await page.getByRole("radio", { name: "Serverless" }).click();
  await nodes.getByRole("button", { name: /^releaseStock/ }).click();
  await expect(details).toContainText("undo: releaseStock");
  await page.getByRole("radio", { name: "Monolith" }).click();
  await expect(nodes.getByRole("button", { name: /Orchestrator/ })).toHaveCount(0);
  await expect(page.getByTestId("arch-diagnostic").filter({ hasText: "doesn't start a chain" })).toBeVisible();
});
