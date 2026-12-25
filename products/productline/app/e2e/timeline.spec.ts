import { test, expect } from "@playwright/test";

const LIBRARY = `actor Author
worker SearchIndexer

author -> addArticle(articleId)
  --[default]--> [article-added { articleId }]

article-added { articleId } -> SearchIndexer -> indexArticle(articleId)

author -> indexArticle(articleId)
  --[default]--> [article-indexed { articleId }]
`;

test("the timeline lists what each change wrote and did, and follows undo", async ({ page }) => {
  await page.goto("./app");
  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByTestId("eventline-text").fill(LIBRARY);
  await page.getByRole("button", { name: "Import model" }).click();

  // A declared worker is drawn, and an import starts an empty timeline.
  await expect(page.getByTestId("node-list").getByRole("button", { name: /^SearchIndexer/ })).toBeVisible();
  await page.getByRole("tab", { name: "Timeline" }).click();
  await expect(page.getByText("No changes yet.")).toBeVisible();

  // What a change added is highlighted right away.
  await page.getByRole("tab", { name: "Load", exact: true }).click();
  const target = page.getByTestId("system-goals").getByLabel("Availability target");
  await target.fill("99.99");
  await target.press("Enter");
  const first = page.getByTestId("timeline-entry-0");
  await expect(first).toContainText("Availability target changed");
  await expect(first).toContainText("target 99.99%");
  await expect(first).toContainText("+ Load Balancer");
  const banner = page.getByTestId("highlight-banner");
  await expect(banner).toContainText("Changed by: Availability target changed");
  await expect(page.getByTestId("diagram-node-r:lb")).toHaveClass(/is-added/);

  // Text edits are listed too, but one that only adds a comment leaves the diagram and its highlight alone.
  await page.getByRole("tab", { name: "Arch" }).click();
  const text = page.getByTestId("arch-text");
  await text.fill(`${await text.inputValue()}// agreed with the team\n`);
  await page.getByTestId("arch-apply").click();
  const second = page.getByTestId("timeline-entry-1");
  await expect(second).toContainText("// agreed with the team");
  await expect(second).toContainText("diagram unchanged");
  await expect(banner).toHaveCount(0);

  // An earlier entry can be highlighted again, and entries survive a reload.
  await page.reload();
  await page.getByRole("tab", { name: "Timeline" }).click();
  await first.click();
  await expect(banner).toContainText("Availability target changed");

  await page.getByRole("tab", { name: "Import model" }).click();
  const model = page.getByTestId("eventline-text");
  await model.fill(`${await model.inputValue()}\nactor Editor\n`);
  await page.getByRole("button", { name: "Update model" }).click();
  const third = page.getByTestId("timeline-entry-2");
  await expect(third).toContainText("Model text: 1 line added, 0 lines removed.");
  await expect(third).toContainText("+ Editor");

  await page.getByRole("button", { name: "Undo (Ctrl+Z)" }).click();
  await expect(third).toHaveCount(0);
  await expect(second).toBeVisible();
});
