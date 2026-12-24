import { test, expect } from "@playwright/test";

test("switching style after an import keeps the imported model in place of the baseline", async ({ page }) => {
  await page.goto("./app");
  const nodes = page.getByTestId("node-list");
  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByRole("button", { name: "Load" }).click();
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByTestId("source-name")).toHaveText("twitter-pure");
  // A diagram too wide to fit scrolls instead of cutting off its left side, where the actors are.
  await expect(page.getByTestId("diagram-node-el:actor:user")).toBeInViewport();

  const styles = ["Request-response", "State-stored", "Microservices", "Event-driven", "Event-sourced", "Monolith"];
  for (const style of styles) {
    await page.getByRole("radio", { name: style }).click();
    await expect(nodes.getByRole("button", { name: /^User client/ })).toBeVisible();
    await expect(nodes.getByRole("button", { name: /^Client/ })).toHaveCount(0);
    // Split topologies give the command no service owns (sendLikeNotification) to a Core Service (spec 009 B6, spec 002 F7).
    const split = ["Microservices", "Event-driven", "Event-sourced"].includes(style);
    await expect(nodes.getByRole("button", { name: /^Core Service/ })).toHaveCount(split ? 1 : 0);
  }
});
