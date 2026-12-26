import { test, expect } from "@playwright/test";
import { addArchitecture, billing, modelText, record, seed } from "./helpers";

// Spec 071 Edge Cases.
test("Architecture added on an empty model shows the baseline with no error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("./");
  await modelText(page).fill("");
  await addArchitecture(page).click();
  await expect(page.getByRole("button", { name: "Hide Architecture" })).toBeVisible();
  await expect(page.getByTestId("diagram")).toBeVisible();
  expect(errors).toEqual([]);
});

test("Architecture added on text that does not parse says it is behind, with the line", async ({ page }) => {
  await page.goto("./");
  await modelText(page).fill("system Broken {\n  actor\n");
  await addArchitecture(page).click();
  await expect(page.getByTestId("behind")).toContainText(/line \d+/);
});

test("a refused .arch text keeps the Model open and says why", async ({ page }) => {
  await seed(page, [record("a", billing, { project: { v: 1, architecture: { on: true, rev: 1, text: "arch 1\nbogus line\n" } } })], "#project=a&side=architecture");
  await expect(modelText(page)).toHaveValue(billing);
  await expect(page.getByTestId("arch-refused")).toContainText("is not an archline statement");
});
