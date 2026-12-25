import { test, expect } from "@playwright/test";

test("services can share a store or be deployed together, and groupings are saved", async ({ page }) => {
  await page.goto("./app");
  const nodes = page.getByTestId("node-list");
  await page.getByRole("radio", { name: "Microservices" }).click();

  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByRole("button", { name: "Load" }).click();
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByTestId("source-name")).toHaveText("twitter-pure");

  // Two services onto one store: both services stay, their own stores go.
  await page.getByRole("tab", { name: "Services" }).click();
  await page.getByRole("checkbox", { name: "TweetFeed" }).check();
  await page.getByRole("checkbox", { name: "UserTimeline" }).check();
  await page.getByLabel("Grouping name").fill("Social");
  await page.getByRole("button", { name: "Group services" }).click();

  await expect(nodes.getByRole("button", { name: /^Social Event Store/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^UserTimeline Service/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^TweetFeed Event Store/ })).toHaveCount(0);
  await expect(nodes.getByRole("button", { name: /^UserFollows Event Store/ })).toBeVisible();

  // Ungroup, then deploy the same two together: one service with one store.
  await page.getByRole("button", { name: "Ungroup Social" }).click();
  await expect(nodes.getByRole("button", { name: /^TweetFeed Event Store/ })).toBeVisible();
  await page.getByRole("checkbox", { name: "TweetFeed" }).check();
  await page.getByRole("checkbox", { name: "UserTimeline" }).check();
  await page.getByRole("radio", { name: /^Deploy together/ }).click();
  await page.getByLabel("Grouping name").fill("Social");
  await page.getByRole("button", { name: "Group services" }).click();

  // A unit keeps each member's box and store and only groups deployment (spec 009 B3).
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^TweetFeed Event Store/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^Social Service/ })).toHaveCount(0);
  await expect(nodes.getByRole("button", { name: /^UserFollows Service/ })).toBeVisible();

  // The grouping is part of the saved document.
  await page.reload();
  await page.getByRole("tab", { name: "Services" }).click();
  await expect(page.getByRole("button", { name: "Ungroup Social" })).toBeVisible();
});
