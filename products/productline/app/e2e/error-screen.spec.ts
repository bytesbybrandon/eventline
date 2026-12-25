import { test, expect } from "@playwright/test";

// The docs page as the dev server and the production build name it.
const DOCS_CODE = /\/pages\/Docs\.tsx|\/assets\/Docs-/;

test("a page that fails to load shows an error screen, and reloading recovers", async ({ page }) => {
  const reported: string[] = [];
  page.on("console", (m) => { if (m.text().startsWith("archline:")) reported.push(m.text()); });
  await page.goto("./");
  await page.route(DOCS_CODE, (route) => route.abort());
  await page.getByRole("link", { name: "Read the docs" }).click();
  await expect(page.getByRole("alert")).toContainText("Something went wrong.");
  expect(reported.join()).toContain("a page failed");

  // Going back leaves the error behind.
  await page.goBack();
  await expect(page.getByTestId("live-drawing")).toBeVisible();

  await page.goForward();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.unroute(DOCS_CODE);
  await page.getByRole("button", { name: "Reload the page" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Getting started");
});

test("the app says so when the browser can't save, and keeps working", async ({ page }) => {
  const reported: string[] = [];
  page.on("console", (m) => { if (m.text().startsWith("archline:")) reported.push(m.text()); });
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); };
  });
  await page.goto("./app");
  await expect(page.getByTestId("announcer")).toContainText("Couldn't save to browser storage");
  await expect(page.getByTestId("node-list").getByRole("button")).toHaveCount(3);
  expect(reported.join()).toContain("the document couldn't be saved");
});
