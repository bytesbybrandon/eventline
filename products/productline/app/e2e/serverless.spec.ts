import { test, expect } from "@playwright/test";

test("serverless runs one function per command, with containers as an exception", async ({ page, context, baseURL }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(baseURL!).origin });
  await page.goto("./app");
  const nodes = page.getByTestId("node-list");
  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByRole("button", { name: "Load" }).click();
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByTestId("source-name")).toHaveText("twitter-pure");

  await page.getByRole("radio", { name: "Serverless" }).click();
  await expect(page.getByTestId("style-label")).toHaveText("Event-driven, event-sourced, serverless");
  for (const name of ["postTweet", "followUser", "likeTweet", "retweet", "deleteTweet", "notification-worker"]) {
    await expect(nodes.getByRole("button", { name: `${name} function`, exact: true })).toBeVisible();
  }
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service/ })).toHaveCount(0);
  await expect(nodes.getByRole("button", { name: /^TweetFeed Event Store/ })).toBeVisible();

  // One service moves to containers: it is a service again and its functions go.
  await page.getByRole("tab", { name: "Services" }).click();
  await page.getByRole("radio", { name: "Run TweetFeed on containers" }).click();
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^likeTweet/ })).toHaveCount(0);
  await expect(nodes.getByRole("button", { name: /^postTweet/ })).toBeVisible();

  // Zones add instances to the container only; there is no load balancer or gateway replica.
  await page.getByRole("tab", { name: "Load", exact: true }).click();
  await page.getByLabel("Zones").fill("3");
  await page.getByLabel("Zones").press("Enter");
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service ×3/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^API Gateway/ })).toHaveCount(1);
  await expect(nodes.getByRole("button", { name: /^Load Balancer/ })).toHaveCount(0);

  await page.getByRole("tab", { name: "Arch" }).click();
  await expect(page.getByTestId("arch-text")).toHaveValue(/run TweetFeed on containers/);

  // The whole design, model included, fits in a share link.
  await page.getByRole("button", { name: "Share link" }).click();
  await expect(page.getByText("Share link copied", { exact: true })).toBeVisible();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  await page.evaluate(() => localStorage.clear());
  await page.goto("about:blank");
  await page.goto(url);
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service ×3/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^postTweet/ })).toBeVisible();
});
