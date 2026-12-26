import { test, expect, type Page } from "@playwright/test";
import { createRequire } from "node:module";
import { blank, addArchitecture, billing, modelText } from "./helpers";

// Spec 074 User Story 4, FR-050 to FR-053.
const { format } = createRequire(import.meta.url)("eventline-axi/format");
const status = (page: Page) => page.getByTestId("model-status");
const formatButton = (page: Page) => page.getByRole("button", { name: "Format" });
const sel = (page: Page) =>
  modelText(page).evaluate((t: HTMLTextAreaElement) => ({ value: t.value, start: t.selectionStart, end: t.selectionEnd }));

test("Format lays the model out as eventline's formatter does, keeps the selection, and Ctrl+Z undoes it in one step", async ({ page }) => {
  // The only misformatted line is the last one.
  const text = "system Shop {\n}\nactor User {}\n      event order-placed { id }\n";
  const expected = format(text).text;
  expect(expected).not.toBe(text);
  await page.goto("./");
  await modelText(page).fill(text);
  await modelText(page).evaluate((t: HTMLTextAreaElement) => t.setSelectionRange(7, 11));
  await formatButton(page).click();
  expect(await sel(page)).toEqual({ value: expected, start: 7, end: 11 });
  await expect(modelText(page)).toBeFocused();
  await page.keyboard.press("Control+z");
  expect((await sel(page)).value).toBe(text);
});

test("Format on text that does not parse changes nothing and shows no message; the status line names the error", async ({ page }) => {
  await page.goto("./");
  await modelText(page).fill("system Shop {\n}\nUser -> \n");
  await expect(status(page)).toHaveAttribute("data-kind", "error");
  await formatButton(page).click();
  await expect(modelText(page)).toHaveValue("system Shop {\n}\nUser -> \n");
  await expect(page.locator("[data-sonner-toast]")).toHaveCount(0);
});

// A formatter refusal: eventline's formatter refuses only on a bug of its own, so no model reaches it here;
// test/format-edit.test.ts checks that a refusal's reason is what the app shows, through planFormat.

test("the status line counts what parsed, says when there is nothing to read, and marks the error's line with a glyph", async ({ page }) => {
  await page.goto("./");
  await expect(status(page)).toHaveRole("status");
  await modelText(page).fill(billing);
  await expect(status(page)).toHaveText(/^\d+ commands?, \d+ events?, \d+ read models?, \d+ polic(y|ies)\. Parsed and drawn in your browser\.$/);
  await modelText(page).fill("");
  await expect(status(page)).toHaveText("Nothing to read yet. Add a command, an event, a read model or a policy.");
  await modelText(page).fill("system Shop {\n}\nUser -> \n");
  await expect(status(page)).toHaveText(/\(line 4\)/);
  const mark = page.getByTestId("error-mark");
  await expect(mark).toHaveText("!");
  const [line, top] = await Promise.all([
    modelText(page).evaluate((t) => parseFloat(getComputedStyle(t).lineHeight)),
    mark.evaluate((m) => (m as HTMLElement).offsetTop),
  ]);
  expect(Math.floor(top / line)).toBe(3); // the fourth line, below padding of less than a line
});

test("keywords, names, annotations, strings and comments are highlighted, block comments included", async ({ page }) => {
  await page.goto("./");
  await modelText(page).fill('system Shop {\n}\n/* a block */\nUser -> place(id) @slice("x") // done\n');
  const hl = page.locator(".me-hl");
  await expect(hl.locator(".t-kw", { hasText: "system" })).toHaveCount(1);
  await expect(hl.locator(".t-cmd", { hasText: "place" })).toHaveCount(1);
  await expect(hl.locator(".t-an", { hasText: "@slice" })).toHaveCount(1);
  await expect(hl.locator(".t-str", { hasText: '"x"' })).toHaveCount(1);
  await expect(hl.locator(".t-cm", { hasText: "/* a block */" })).toHaveCount(1);
  await expect(hl.locator(".t-cm", { hasText: "// done" })).toHaveCount(1);
  await expect(hl).toHaveAttribute("aria-hidden", "true");
});

test("with Architecture on, the status line and the canvas notice give the same first error", async ({ page }) => {
  await page.goto("./");
  await modelText(page).fill(billing);
  await addArchitecture(page).click();
  await expect(page.locator("[data-node-id]").first()).toBeVisible();
  await modelText(page).fill(`${billing}\nUser -> \n`);
  await expect(status(page)).toHaveAttribute("data-kind", "error");
  const message = await status(page).innerText();
  await expect(page.getByTestId("behind")).toContainText(message);
});

test("the line with the error stays readable under its mark", async ({ page }) => {
  await blank(page);
  const shot = async (text: string) => {
    await modelText(page).fill(text);
    await modelText(page).blur();
    await expect(page.getByTestId("error-mark")).toBeVisible();
    return (await page.getByTestId("error-mark").screenshot()).toString("base64");
  };
  expect(await shot("bogus one\n")).not.toBe(await shot("bogus two\n"));
});
