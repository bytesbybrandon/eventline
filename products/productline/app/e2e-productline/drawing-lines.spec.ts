import { test, expect, type Page } from "@playwright/test";
import { billing, board, box, example, litLines, modelText, record, seed, selected } from "./helpers";

// Spec 078 User Story 2: from a box to its lines and back.
const open = async (page: Page, text = billing) => {
  await seed(page, [record("a", text)], "#project=a");
  await expect(board(page).locator(".nd").first()).toBeVisible();
};
const lineOf = (part: string, text = billing) => text.slice(0, text.indexOf(part)).split("\n").length;
const caretTo = async (page: Page, at: number) => {
  await modelText(page).evaluate((t: HTMLTextAreaElement, n) => {
    t.focus();
    t.setSelectionRange(n, n);
  }, at);
  await modelText(page).press("ArrowRight");
};

test("a pressed box marks its lines, its name in them, and brings them into view", async ({ page }) => {
  await open(page, `${"// a note\n".repeat(80)}${billing}`);
  await box(page, "cmd:refundInvoice").click();
  expect(await selected(page)).toEqual(["cmd:refundInvoice"]);
  const from = 80 + lineOf("Admin -> refundInvoice");
  expect(await litLines(page)).toEqual([from, from + 1, from + 2, from + 3]);
  await expect(page.getByTestId("lit-line").locator("mark")).toHaveText(["refundInvoice"]);
  // The mark lies on the text itself, line for line.
  const [mark, word, pane] = await Promise.all([
    page.getByTestId("lit-line").first().boundingBox(),
    page.locator(".me-hl .t-cmd", { hasText: "refundInvoice" }).boundingBox(),
    modelText(page).boundingBox(),
  ]);
  expect(Math.abs(mark!.y + mark!.height / 2 - (word!.y + word!.height / 2))).toBeLessThan(3);
  expect(mark!.y).toBeGreaterThan(pane!.y);
  expect(mark!.y).toBeLessThan(pane!.y + pane!.height);
  // By more than colour: a bar beside each line.
  expect(await page.getByTestId("lit-line").first().evaluate((el) => getComputedStyle(el, "::before").borderLeftWidth)).toBe("4px");
});

test("a pressed event marks every line of code that writes it, and no comment", async ({ page }) => {
  await open(page, `${billing}\n// invoice-refunded in a note\n`);
  await box(page, "evt:invoice-refunded").click();
  const lines = billing.split("\n").flatMap((l, i) => (/invoice-refunded/.test(l.replace(/\/\/.*/, "")) ? [i + 1] : []));
  expect(lines.length).toBeGreaterThan(1);
  expect(await litLines(page)).toEqual(lines);
});

test("pressing the selected box, or the background, selects nothing", async ({ page }) => {
  await open(page);
  const refund = box(page, "cmd:refundInvoice");
  await refund.click();
  await expect(refund).toHaveAttribute("aria-pressed", "true");
  await refund.click();
  expect(await selected(page)).toEqual([]);
  await refund.click();
  await board(page).click({ position: { x: 5, y: 5 } });
  expect(await selected(page)).toEqual([]);
  await expect(page.getByTestId("lit-line")).toHaveCount(0);
});

test("the caret selects an event on its name, else the statement around it, and brings the box into view", async ({ page }) => {
  await open(page);
  await caretTo(page, billing.indexOf("invoice-opened {") + 3);
  expect(await selected(page)).toEqual(["evt:invoice-opened"]);
  await caretTo(page, billing.indexOf("readmodel InvoiceStatus") + 12);
  expect(await selected(page)).toEqual(["view:InvoiceStatus"]);
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Zoom in" }).click();
  await caretTo(page, billing.indexOf("-> mailer") + 4);
  expect(await selected(page)).toEqual(["pol:mailer"]);
  const [b, pane] = [(await box(page, "pol:mailer").boundingBox())!, (await board(page).boundingBox())!];
  expect(b.x).toBeGreaterThanOrEqual(pane.x);
  expect(b.x + b.width).toBeLessThanOrEqual(pane.x + pane.width);
});

test("a click in the text selects too", async ({ page }) => {
  await open(page);
  await modelText(page).click({ position: { x: 200, y: 12 + 20 * (lineOf("Customer -> openInvoice") - 1) + 10 } });
  expect(await selected(page)).toEqual(["cmd:openInvoice"]);
});

test("pointing at a box or focusing it lights what leads to and from it, and says so", async ({ page }) => {
  await open(page);
  const trace = page.getByTestId("trace");
  await expect(trace).toContainText("Point at a box");
  await box(page, "cmd:refundInvoice").hover();
  await expect(trace).toHaveText("refundInvoice(invoiceId, amount) is a command. Fed by Admin, invoice-opened. Read by invoice-refunded.");
  await expect(box(page, "evt:invoice-refunded")).toHaveClass(/is-on/);
  await expect(box(page, "cmd:sendInvoiceEmail")).not.toHaveClass(/is-on/);
  await expect(box(page, "cmd:sendInvoiceEmail")).toHaveCSS("opacity", "0.14");
  await page.getByRole("heading", { name: "Model", exact: true }).hover();
  await expect(trace).toContainText("Point at a box");
  await box(page, "evt:invoice-refunded").focus();
  await expect(trace).toContainText("invoice-refunded is an event.");
});

test("a box drawn twice acts as one", async ({ page }) => {
  await open(page, example("rate-limiter.dsl"));
  const repeat = board(page).locator(".nd[data-of]").first();
  await expect(repeat).toHaveAttribute("aria-label", /^repeat of /);
  const of = await repeat.getAttribute("data-of");
  await repeat.hover();
  await expect(page.getByTestId("trace")).toContainText("(repeat)");
  await repeat.click();
  const copies = await board(page).locator(`.nd[data-of="${of}"]`).count();
  expect(await selected(page)).toHaveLength(copies + 1);
});

test("the keyboard reaches each box, which says its kind and name, and Enter and Space find its lines", async ({ page }) => {
  await open(page);
  await board(page).focus();
  await page.keyboard.press("Tab");
  const first = page.locator(".nd:focus");
  await expect(first).toHaveRole("button");
  await expect(first).toHaveAccessibleName(/^actor Customer.*Press Enter to find its lines in the editor\.$/);
  await page.keyboard.press("Enter");
  expect((await selected(page)).length).toBe(1);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  expect(await litLines(page)).not.toEqual([]);
  await expect(page.locator(".nd:focus")).toHaveCount(1);
});

test("while the text cannot be read, its lines stay marked as they move, and the caret selects nothing", async ({ page }) => {
  await open(page);
  await box(page, "cmd:refundInvoice").click();
  const before = await litLines(page);
  await modelText(page).fill(`User -> \n${billing}`);
  await expect(page.getByTestId("board-status")).toContainText("Behind");
  expect(await litLines(page)).toEqual(before.map((n) => n + 1));
  await caretTo(page, 9 + billing.indexOf("readmodel InvoiceStatus") + 12);
  expect(await selected(page)).toEqual(["cmd:refundInvoice"]);
});

test("a retyped name stays selected", async ({ page }) => {
  await open(page);
  await box(page, "cmd:refundInvoice").click();
  await modelText(page).evaluate((t: HTMLTextAreaElement) => t.blur());
  await modelText(page).fill(billing.replaceAll("refundInvoice", "payBack"));
  await modelText(page).blur();
  await expect(box(page, "cmd:payBack")).toBeAttached();
  await expect.poll(() => selected(page)).toEqual(["cmd:payBack"]);
});
