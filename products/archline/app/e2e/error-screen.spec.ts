import { test, expect } from "@playwright/test";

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
