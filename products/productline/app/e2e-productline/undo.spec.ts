import { test, expect } from "@playwright/test";
import { billing, burstWritten, modelText, stored, undoButton, withArchitecture } from "./helpers";

// Spec 071 US2 scenario 6 and FR-040: one undo list for the project; a burst is one step.
test("a burst of typing is undone in one step from the header, model and timeline together", async ({ page }) => {
  const id = await withArchitecture(page);
  const before = await stored(page, id);
  await modelText(page).focus();
  await page.keyboard.press("End");
  await page.keyboard.press("Control+End");
  await page.keyboard.type("\n// one\n// two\n");
  await burstWritten(page, id, `${billing}\n// one\n// two\n`);

  await undoButton(page).click();
  await expect(modelText(page)).toHaveValue(billing);
  await expect.poll(async () => (await stored(page, id)).text).toBe(billing);
  expect((await stored(page, id)).project.architecture.timeline ?? []).toEqual(before.project.architecture.timeline ?? []);
});

test("Ctrl+Z inside the text box is the browser's undo; outside it is the project's", async ({ page }) => {
  const id = await withArchitecture(page);
  await page.getByRole("radio", { name: "Microservices" }).click();
  await expect.poll(async () => (await stored(page, id)).project.architecture.text).toMatch(/microservices/);

  const box = modelText(page);
  await box.focus();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("x");
  await expect(box).toHaveValue(`${billing}x`);
  await page.keyboard.press("Control+z");
  // The browser undid the key in the box; the style choice is untouched.
  await expect(box).toHaveValue(billing);
  await expect(page.getByTestId("style-label")).toContainText("microservices");

  // Leaving the box ends that burst; its text is back where it started, so it records no step.
  // Outside a text field Ctrl+Z is the project's undo, and its one press takes back the style choice.
  await page.getByTestId("diagram").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("Control+z");
  await expect(page.getByTestId("style-label")).toContainText("monolith");
});

test("typing and deleting back to the same text records no step: one undo takes back Add Architecture", async ({ page }) => {
  const id = await withArchitecture(page);
  const box = modelText(page);
  await box.focus();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("xy");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await expect(box).toHaveValue(billing);
  await page.getByTestId("diagram").click({ position: { x: 5, y: 5 } });
  expect((await stored(page, id)).text).toBe(billing);
  await undoButton(page).click();
  await expect(page.getByRole("button", { name: "Add Architecture" })).toBeVisible();
});
