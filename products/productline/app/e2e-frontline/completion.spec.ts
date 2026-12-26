import { test, expect } from "@playwright/test";

// Spec 079 in frontline's editor, which shares productline's: names of the last parse, and annotations after "@".
test("a new name is offered as soon as the model parses, and @ offers what a command takes", async ({ page }) => {
  await page.goto("./app/?model=tool-library");
  const text = page.getByTestId("model-text");
  const options = page.getByRole("listbox", { name: "Suggestions" }).getByRole("option");
  await expect(text).not.toHaveValue("");
  await text.fill("");
  await text.focus();
  await page.keyboard.insertText("actor Member\nboundary Shelf(toolId)\n");
  await page.keyboard.type("Member -> take(toolId) in S");
  await expect(options).toHaveText([/^Shelf\(toolId\)/]);
  await page.keyboard.press("Tab");
  await page.keyboard.type(" @po");
  await expect(options).toHaveText([/^position/]);
  await page.keyboard.press("Tab");
  await expect(text).toHaveValue("actor Member\nboundary Shelf(toolId)\nMember -> take(toolId) in Shelf(toolId) @position");
  // A closing character typed while the list is open is there once.
  await page.keyboard.type(" @split(");
  await expect(options).toHaveText([/^refuse/, /^accept/]);
  await page.keyboard.type(")");
  await expect(text).toHaveValue(/@position @split\(\)$/);
});
