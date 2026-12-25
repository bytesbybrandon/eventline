import { test, expect } from "@playwright/test";

test("switch style, undo and reset", async ({ page }) => {
  await page.goto("./app");

  const nodes = page.getByTestId("node-list");
  await expect(nodes.getByRole("button", { name: /Event Store/ })).toBeVisible();
  await expect(nodes.getByRole("button")).toHaveCount(3);

  // A new document starts event-driven, event-sourced, monolith, and those choices show as selected.
  for (const name of ["Event-driven", "Event-sourced", "Monolith"]) {
    await expect(page.getByRole("radio", { name })).toHaveAttribute("data-selected", "true");
  }
  await expect(page.getByRole("radio", { name: "Request-response" })).toHaveAttribute("data-selected", "false");

  await page.getByRole("tab", { name: "Load", exact: true }).click();
  await page.getByLabel("Availability target").fill("99.99");
  await page.getByLabel("Availability target").press("Enter");
  await expect(nodes.getByRole("button", { name: /API Server ×2/ })).toBeVisible();

  // Communication and persistence are separate. Request-response keeps the event store, and the API Server keeps its name (spec 009 B6, spec 002 Q13).
  await page.getByRole("radio", { name: "Request-response" }).click();
  await expect(nodes.getByRole("button", { name: /API Server ×2/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /Event Store/ })).toBeVisible();

  // Switching persistence to state re-projects the store as a Database.
  await page.getByRole("radio", { name: "State-stored" }).click();
  await expect(page.getByRole("radio", { name: "State-stored" })).toHaveAttribute("data-selected", "true");
  await expect(nodes.getByRole("button", { name: /^Database/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /Event Bus/ })).toHaveCount(0);

  // Event-driven over a state store publishes to an Event Bus through an outbox relay, not directly.
  await page.getByRole("radio", { name: "Event-driven" }).click();
  await expect(nodes.getByRole("button", { name: /Event Bus/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^Outbox Relay/ })).toBeVisible();
  await expect(page.getByTestId("style-label")).toHaveText("Event-driven, state-stored, monolith");

  // Undo steps back through the style changes.
  await page.getByRole("button", { name: "Undo (Ctrl+Z)" }).click();
  await page.getByRole("button", { name: "Undo (Ctrl+Z)" }).click();
  await page.getByRole("button", { name: "Undo (Ctrl+Z)" }).click();
  await expect(nodes.getByRole("button", { name: /Event Store/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /API Server ×2/ })).toBeVisible();

  // Reset asks first, then returns to the baseline.
  await page.getByRole("button", { name: "Document menu" }).click();
  await page.getByRole("menuitem", { name: /Reset to baseline/ }).click();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(nodes.getByRole("button")).toHaveCount(3);
  await page.getByRole("tab", { name: "Timeline" }).click();
  await expect(page.getByText("No changes yet.")).toBeVisible();
  await expect(page.getByTestId("style-label")).toHaveText("Event-driven, event-sourced, monolith");
});
