import { test, expect } from "@playwright/test";

test("what happens on failure is chosen per operation and marked on the diagram", async ({ page }) => {
  await page.goto("./app");
  const nodes = page.getByTestId("node-list");
  await page.getByRole("radio", { name: "Microservices" }).click();
  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByRole("button", { name: "Load" }).click();
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByTestId("source-name")).toHaveText("twitter-pure");
  const problem = (t: string) => page.getByTestId("arch-diagnostic").filter({ hasText: t });

  await page.getByRole("tab", { name: "Load", exact: true }).click();
  await page.getByRole("button", { name: "When UserTimeline fails" }).click();
  await page.getByRole("combobox", { name: "What UserTimeline does when it fails" }).click();
  await page.getByRole("option", { name: "Fail open: carry on" }).click();
  await page.getByRole("tab", { name: "Arch" }).click();
  await expect(problem("not when waiting counts as failing")).toContainText("UserTimeline");

  await page.getByRole("tab", { name: "Load", exact: true }).click();
  await page.getByRole("button", { name: "When UserTimeline fails" }).click();
  const timeout = page.getByRole("textbox", { name: "Timeout of UserTimeline" });
  await timeout.fill("soon");
  await timeout.press("Enter");
  await expect(page.getByTestId("load-UserTimeline").getByRole("alert")).toContainText("Write a timeout like");
  await timeout.fill("200ms");
  await timeout.press("Enter");
  await nodes.getByRole("button", { name: /^API Gateway/ }).click();
  await expect(page.getByTestId("node-details")).toContainText("breaker 200ms");
  await expect(page.getByTestId("node-details")).toContainText("UserTimeline fails open after 200ms");

  // A rate limit needs counters every gateway instance shares.
  await page.getByRole("button", { name: "When postTweet fails" }).click();
  const limit = page.getByRole("textbox", { name: "Rate limit of postTweet" });
  await limit.fill("10 rps per userId");
  await limit.press("Enter");
  await expect(nodes.getByRole("button", { name: /^Rate Limits/ })).toBeVisible();

  // Workers hand on what keeps failing.
  const tries = page.getByLabel("Dead-letter queue after");
  await tries.fill("5");
  await tries.press("Enter");
  await expect(nodes.getByRole("button", { name: /^Dead Letter Queue/ })).toBeVisible();

  // None of this is a load, so nothing is sized.
  await expect(page.getByLabel("Default load")).toHaveValue("");
  await page.getByRole("tab", { name: "Arch" }).click();
  const text = page.getByTestId("arch-text");
  await expect(text).toHaveValue(/Q: UserTimeline \(\) timeout\(200ms\) fail-open/);
  await expect(text).toHaveValue(/C: postTweet \(\) limit\(10 rps per userId\)/);
  await expect(text).toHaveValue(/dead-letter after 5/);
  await expect(problem("waiting counts")).toHaveCount(0);

  // A query that must be right can't carry on without its answer.
  await text.fill((await text.inputValue()).replace("UserTimeline () timeout", "UserTimeline (1k rps) -> <100ms p95 | PC/EC timeout"));
  await expect(problem("lets it go on without the real answer")).toBeVisible();
  await expect(problem("longer than its response time allows")).toBeVisible();
});
