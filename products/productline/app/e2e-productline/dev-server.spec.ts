import { test, expect } from "@playwright/test";
import { blank, modelText } from "./helpers";

// Spec 074 FR-003: complete.js and editing.js, which the build bundles, work the same from the dev server.
test("the dev server's editor offers a suggestion from complete.js and helps as editing.js says", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await blank(page);
  await modelText(page).focus();
  await page.keyboard.type("act");
  await expect(page.getByRole("listbox", { name: "Suggestions" }).getByRole("option").first()).toContainText("actor");
  await page.keyboard.press("Escape");
  await page.keyboard.type(" (");
  await expect(modelText(page)).toHaveValue("act ()");
  expect(errors).toEqual([]);
});
