import { test, expect } from "@playwright/test";

test("a service with a fixed instance count keeps it when its load grows", async ({ page }) => {
  await page.goto("./app");
  const nodes = page.getByTestId("node-list");
  await page.getByRole("radio", { name: "Microservices" }).click();

  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByRole("button", { name: "Load" }).click();
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByTestId("source-name")).toHaveText("twitter-pure");

  // Fix TweetFeed at two instances.
  await page.getByRole("tab", { name: "Services" }).click();
  await page.getByRole("button", { name: "Add an instance of TweetFeed" }).click();
  const tweetFeed = page.getByTestId("scale-TweetFeed");
  await expect(tweetFeed.getByTestId("scale-count")).toHaveText("×2");
  await expect(tweetFeed.getByTestId("scale-mode")).toHaveText("Fixed");
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service ×2/ })).toBeVisible();

  // 1,400 rps per command takes two instances. UserFollows gets them; TweetFeed has three commands, but keeps two.
  await page.getByRole("tab", { name: "Load", exact: true }).click();
  await page.getByLabel("Default load").fill("1400 rps");
  await page.getByLabel("Default load").press("Enter");
  await expect(nodes.getByRole("button", { name: /^UserFollows Service ×2/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service ×2/ })).toBeVisible();

  // The count is saved with the document.
  await page.reload();
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service ×2/ })).toBeVisible();

  // Following its load again gives it what its commands need.
  await page.getByRole("tab", { name: "Services" }).click();
  await page.getByRole("button", { name: "Let TweetFeed follow its load" }).click();
  await expect(page.getByTestId("scale-TweetFeed").getByTestId("scale-mode")).toHaveText("Sized for 4.2k rps");
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service ×6/ })).toBeVisible();
});
