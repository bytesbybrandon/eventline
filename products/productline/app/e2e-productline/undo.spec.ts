import { test, expect, type Page } from "@playwright/test";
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

// Spec 078 User Story 4 scenario 7: a switch rebuilds the text box, and what follows at once is its own step.
const switchTo = (page: Page, side: string) => page.getByTestId("side-switch").getByRole("button", { name: side }).filter({ visible: true }).first().click();
const typed = `${billing}\n// typed\n`;
const typeThenSwitch = async (page: Page, side: string) => {
  await modelText(page).fill(typed);
  await switchTo(page, side);
  await modelText(page).focus();
  await page.keyboard.press("Control+End");
};
const steps = async (page: Page, texts: string[]) => {
  for (const text of texts) {
    await undoButton(page).click();
    await expect(modelText(page)).toHaveValue(text);
  }
};

for (const [from, to] of [["Architecture", "Model"], ["Model", "Architecture"]]) {
  test(`a paste right after switching from ${from} to ${to} is undone alone, then the typing before it`, async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const id = await withArchitecture(page);
    if (from === "Model") await switchTo(page, "Model");
    await page.evaluate(() => navigator.clipboard.writeText("// pasted\n"));
    await typeThenSwitch(page, to);
    await page.keyboard.press("Control+v");
    await expect(modelText(page)).toHaveValue(`${typed}// pasted\n`);
    // The editor's own undo takes back the paste, and nothing from the other side.
    await page.keyboard.press("Control+z");
    await expect(modelText(page)).toHaveValue(typed);
    await page.keyboard.press("Control+z");
    await expect(modelText(page)).toHaveValue(typed);
    await page.keyboard.press("Control+v");
    await steps(page, [typed, billing]);
    await expect.poll(async () => (await stored(page, id)).text).toBe(billing);
  });

  test(`a completion right after switching from ${from} to ${to} is undone alone, then the typing before it`, async ({ page }) => {
    await withArchitecture(page);
    if (from === "Model") await switchTo(page, "Model");
    await typeThenSwitch(page, to);
    await page.keyboard.type("rea");
    await expect(page.getByRole("listbox", { name: "Suggestions" })).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(modelText(page)).toHaveValue(new RegExp("// typed\\nreadmodel"));
    await steps(page, [typed, billing]);
  });
}
