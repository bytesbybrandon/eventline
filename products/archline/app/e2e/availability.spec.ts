import { test, expect, type Page } from "@playwright/test";

async function importTwitter(page: Page) {
  await page.goto("./app");
  await page.getByRole("radio", { name: "Microservices" }).click();
  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByRole("button", { name: "Load" }).click();
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByTestId("source-name")).toHaveText("twitter-pure");
}

async function applyText(page: Page, text: string) {
  await page.getByRole("tab", { name: "Arch" }).click();
  await page.getByTestId("arch-text").fill(text);
  await page.getByTestId("arch-apply").click();
  await expect(page.getByTestId("arch-status")).toHaveText("Applied");
}

test("a target and zones shape the whole design, even without a model", async ({ page }) => {
  await page.goto("./app");
  const nodes = page.getByTestId("node-list");
  await page.getByRole("tab", { name: "Load", exact: true }).click();
  const goals = page.getByTestId("system-goals");
  const set = async (name: string, value: string) => {
    await goals.getByLabel(name).fill(value);
    await goals.getByLabel(name).press("Enter");
  };

  // A target that can't be read is explained and changes nothing.
  await set("Availability target", "always");
  await expect(goals.getByRole("alert")).toContainText("Write an availability target");
  await expect(nodes.getByRole("button")).toHaveCount(3);

  await set("Availability target", "99.99");
  await expect(goals.getByLabel("Availability target")).toHaveValue("99.99%");
  await expect(nodes.getByRole("button", { name: /^Health Checks/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^Load Balancer/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^API Server ×2/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^API Server ×3/ })).toHaveCount(0);

  await set("Zones", "3");
  await expect(nodes.getByRole("button", { name: /^API Server ×3/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^DB Replica/ })).toBeVisible();
  await set("Response time", "100ms p99");
  await expect(goals.getByLabel("Response time")).toHaveValue("<100ms p99");

  await page.getByRole("tab", { name: "Metrics" }).click();
  const metrics = page.getByTestId("metrics-panel");
  await expect(metrics).toContainText("Availability99.99%");
  await expect(metrics).toContainText("Zones3");
  await expect(metrics).toContainText("Response time<100ms p99");

  await page.reload();
  await expect(nodes.getByRole("button", { name: /^API Server ×3/ })).toBeVisible();

  // Emptying a field removes its line.
  await page.getByRole("tab", { name: "Load", exact: true }).click();
  await set("Zones", "");
  await expect(nodes.getByRole("button", { name: /^DB Replica/ })).toHaveCount(0);
  await page.getByRole("tab", { name: "Arch" }).click();
  await expect(page.getByTestId("arch-text")).toHaveValue(/target 99\.99%\ndefault \(\) -> <100ms p99/);
  await expect(page.getByTestId("arch-text")).not.toHaveValue(/zones/);
});

test("fixed counts, replicas and timeouts are held against the target, zones and response time", async ({ page }) => {
  await importTwitter(page);
  const nodes = page.getByTestId("node-list");
  const problem = (t: string) => page.getByTestId("arch-diagnostic").filter({ hasText: t });
  const lines = ["arch 1", "style eda event-sourced microservices", "zones 3", "scale TweetFeed fixed 2", "primary TweetFeed { replicas: 2 }"];
  await applyText(page, lines.join("\n"));

  await expect(problem("TweetFeed is fixed at 2, but zones 3 needs at least 3, one in each zone")).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service ×2/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^UserFollows Service ×3/ })).toBeVisible();
  // A store that already has replicas gets no extra one: its copies are one DB Replica node (spec 012).
  await expect(nodes.getByRole("button", { name: /^TweetFeed DB Replica ×2/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^TweetFeed DB Replica/ })).toHaveCount(1);
  await expect(nodes.getByRole("button", { name: /^UserFollows DB Replica/ })).toBeVisible();

  // Sizes from loads keep one instance per zone, and the default response time counts for every operation.
  await applyText(page, [...lines, "default (20 rps) -> <100ms p99", "Q: UserTimeline () timeout(200ms) fail-open"].join("\n"));
  await expect(nodes.getByRole("button", { name: /^UserFollows Service ×3/ })).toBeVisible();
  await expect(problem("longer than its response time allows (<100ms p99)")).toBeVisible();
  await page.getByRole("tab", { name: "Load", exact: true }).click();
  await expect(page.getByTestId("load-postTweet")).toContainText("<100ms p99 (default)");

  // Changing the default load keeps the response time.
  await page.getByLabel("Default load").fill("50 rps");
  await page.getByLabel("Default load").press("Enter");
  await page.getByRole("tab", { name: "Arch" }).click();
  await expect(page.getByTestId("arch-text")).toHaveValue(/default \(50 rps\) -> <100ms p99/);
});

test("a design whose text leaves out the deploy module still opens after a count or unit is added", async ({ page }) => {
  await importTwitter(page);
  const nodes = page.getByTestId("node-list");
  const styleOnly = "arch 1\nuses style\n\nstyle eda event-sourced microservices\n";

  await applyText(page, styleOnly);
  await page.getByRole("tab", { name: "Services" }).click();
  await page.getByRole("button", { name: "Add an instance of TweetFeed" }).click();
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service ×2/ })).toBeVisible();
  await page.reload();
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service ×2/ })).toBeVisible();

  await applyText(page, styleOnly);
  await page.getByRole("tab", { name: "Services" }).click();
  await page.getByRole("checkbox", { name: "TweetFeed" }).check();
  await page.getByRole("checkbox", { name: "UserTimeline" }).check();
  await page.getByRole("radio", { name: /^Deploy together/ }).click();
  await page.getByLabel("Grouping name").fill("Social");
  await page.getByRole("button", { name: "Group services" }).click();
  // A unit keeps each member's box and store (spec 009 B3), so the unit shows in the text, not as one service.
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service/ })).toBeVisible();
  await page.reload();
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service/ })).toBeVisible();
  await page.getByRole("tab", { name: "Arch" }).click();
  await expect(page.getByTestId("arch-text")).toHaveValue(/unit Social/);
});
