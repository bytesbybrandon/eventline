import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";
import { pick } from "./models";

// Spec 081: the corrective actions, their Undo and Ctrl+Z, on the examples and on a model typed from nothing.
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const model = (page: Page) => page.getByTestId("model-text");
const count = (page: Page) => page.locator("#cover-h");
const said = (page: Page) => page.locator(".did").getByRole("status");
const press = (page: Page, name: string | RegExp) => page.locator(".cover").getByRole("button", { name, exact: typeof name === "string" }).first().click();
const gap = (page: Page, title: string) => page.locator("li.gap").filter({ hasText: title });
const open = async (page: Page, example: string, gaps: string) => {
  await page.goto(`./app/?model=${example}`);
  await expect(count(page)).toHaveText(gaps);
};

test("the tool library's five gaps close from the panel, and Undo and Ctrl+Z take each back", async ({ page }) => {
  await open(page, "tool-library", "5 gaps");
  const texts = [await model(page).inputValue()];
  const step = async (act: () => Promise<void>) => {
    await act();
    await expect(page.locator(".did").getByRole("button", { name: "Undo" })).toBeVisible();
    await expect(said(page)).toContainText(/ now\./);
    await expect.poll(() => model(page).inputValue()).not.toBe(texts.at(-1));
    texts.push(await model(page).inputValue());
    await expect(page.locator(".cover [aria-disabled=true]")).toHaveCount(0);
  };
  await step(() => press(page, /^Put it on ReportDamageScreen/));
  await expect(page.locator(".board .cap b")).toHaveText("ReportDamageScreen");
  await expect(page.locator(".board .cap em")).toHaveCount(0);
  await step(() => press(page, "No one reads it"));
  await step(async () => {
    await gap(page, "LOAN_LIMIT has no message").getByLabel("Message people see").fill("Bring one back first.");
    await gap(page, "LOAN_LIMIT has no message").getByRole("button", { name: "Save" }).click();
  });
  await expect(page.locator(".one")).toContainText("Bring one back first.");
  await expect(page.getByRole("button", { name: "LOAN_LIMIT", pressed: true })).toBeVisible();
  await step(async () => {
    await page.getByLabel("What the empty list says").fill('Nothing is "waiting".');
    await page.keyboard.press("Enter");
  });
  await expect(page.locator(".one")).toContainText('Nothing is "waiting".');
  await step(() => press(page, "Remove the message"));
  // The screen that now offers reportDamage may ask for messages of its own; none of the five is left.
  for (const was of ["No screen offers reportDamage", "No screen shows MemberStanding", "LOAN_LIMIT has no message", "RepairQueue is blank", "TOOL_BOOKED"]) await expect(gap(page, was)).toHaveCount(0);

  for (let i = 4; i >= 2; i--) {
    await page.locator(".did").getByRole("button", { name: "Undo" }).click();
    await expect(model(page)).toHaveValue(texts[i]);
  }
  // The rest with the keyboard, first back through the Undo presses, as any change to the text.
  await model(page).focus();
  for (let i = 0; i < 20 && (await model(page).inputValue()) !== texts[0]; i++) await page.keyboard.press("Control+z");
  await expect(model(page)).toHaveValue(texts[0]);
  await expect(page.locator(".did").getByRole("button", { name: "Undo" })).toHaveCount(0);
  await expect(count(page)).toHaveText("5 gaps");
});

test("a suggested screen goes in whole, and the page says what it uncovered", async ({ page }) => {
  await open(page, "billing", "7 gaps");
  await press(page, "Put it on InvoiceStatusScreen, 2 parts");
  await expect(said(page)).toHaveText("Wrote 2 lines. 7 gaps before, 5 now. 1 new gap: ALREADY_REFUNDED on InvoiceStatusScreen has no message.");
  await expect(count(page)).toHaveText("5 gaps");
  await expect(page.locator(".tabs").getByRole("button", { name: /^InvoiceStatusScreen/ })).toHaveCount(1);
  await expect(page.locator(".cover li.gap :focus")).toHaveCount(1);
  await press(page, "Undo");
  await expect(count(page)).toHaveText("7 gaps");
});

test("the select puts one element on a stated screen", async ({ page }) => {
  await open(page, "billing", "7 gaps");
  const refund = gap(page, "No screen offers refundInvoice");
  await expect(refund.getByLabel("Or on a screen you have").getByRole("option")).toHaveText(["InvoicesPage"]);
  await refund.getByRole("button", { name: "Put it there" }).click();
  await expect(model(page)).toHaveValue(/@trigger\(type=ui, name="InvoicesPage", part="refundInvoice"\)/);
  await expect(page.locator(".board .cap b")).toHaveText("InvoicesPage");
});

const TYPED = `system Shop { event-naming: kebab }
actor Buyer { auth: session }
context Orders {
  boundary Order(orderId)
  Buyer -> placeOrder(orderId: id) in Order(orderId)
    --[cart empty]--> reject CART_EMPTY
    --[default]--> [order-placed { orderId }]
}
`;

test("a model typed from nothing gets the same help, and a broken one turns the buttons off", async ({ page }) => {
  await open(page, "billing", "7 gaps");
  const text = `${await model(page).inputValue()}\nsystem {`;
  await model(page).fill(text);
  await expect(page.locator(".off")).toContainText("The buttons are off until the model parses again. See line ");
  await gap(page, "No screen offers refundInvoice").getByRole("button", { name: /^Put it on/ }).click({ force: true });
  await expect(model(page)).toHaveValue(text);
  // As a person types it: the editor indents and closes brackets, and Escape closes its list of suggestions.
  await model(page).fill("");
  for (const line of TYPED.trimEnd().split("\n").slice(0, -1)) {
    await page.keyboard.type(line.trim());
    await page.keyboard.press("Escape");
    await page.keyboard.press("Enter");
  }
  const typed = await model(page).inputValue();
  await expect(page.locator(".off")).toHaveCount(0);
  await press(page, "Put it on PlaceOrderScreen");
  await expect(gap(page, "CART_EMPTY has no message")).toBeVisible();
  await page.getByLabel("Message people see").fill("Add something first.");
  await press(page, "Save");
  await expect(page.locator(".one")).toContainText("Add something first.");
  await expect(page.locator("li.gap")).toHaveCount(0);
  await expect(count(page)).toBeFocused();
  // Typing ends the buttons' Undo; the browser's still goes back through everything.
  await model(page).press("Control+End");
  await model(page).pressSequentially("// mine");
  await expect(page.locator(".did").getByRole("button", { name: "Undo" })).toHaveCount(0);
  for (let i = 0; i < 20 && (await model(page).inputValue()) !== typed; i++) await page.keyboard.press("Control+z");
  await expect(model(page)).toHaveValue(typed);
});

test("with no safe place the text stays and the line to copy is shown", async ({ page }) => {
  await open(page, "billing", "7 gaps");
  const text = TYPED.replace("in Order(orderId)\n    --[cart", "in Order(orderId) @trigger(type=ui, name=\"Cart\") --[cart").replace("CART_EMPTY\n   ", "CART_EMPTY");
  await model(page).fill(text);
  await expect(page.locator("li.gap")).toHaveCount(1);
  await page.getByLabel("Message people see").fill("Add one.");
  await press(page, "Save");
  await expect(said(page)).toContainText("Nothing was written");
  await expect(page.locator("li.gap .copy")).toHaveText('Add under placeOrder:@front.message(CART_EMPTY="Add one.")');
  await expect(model(page)).toHaveValue(text);
});

test("another example and back keeps the text, and one example's undo never reaches another's", async ({ page }) => {
  await open(page, "billing", "7 gaps");
  await press(page, "Put it on InvoiceStatusScreen, 2 parts");
  await expect(count(page)).toHaveText("5 gaps");
  const mine = await model(page).inputValue();
  await pick(page, "tool-library");
  await expect(count(page)).toHaveText("5 gaps");
  await expect(page.locator("li.gap").filter({ hasText: "reportDamage" })).toHaveCount(1);
  const other = await model(page).inputValue();
  await model(page).focus();
  await page.keyboard.press("Control+z");
  await expect(model(page)).toHaveValue(other);
  await page.locator(".models__button").click();
  await page.locator("#models-menu").getByRole("button", { name: /^billing copy/ }).click();
  await expect(model(page)).toHaveValue(mine);
});

for (const width of [1150, 390]) {
  test(`at ${width} px an action leaves the page where it was, and the panel has no axe violation`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await open(page, "tool-library", "5 gaps");
    const button = page.locator(".cover").getByRole("button", { name: "No one reads it" }).first();
    await button.scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => scrollY);
    await button.click();
    await expect(said(page)).toContainText("Wrote 1 line.");
    await expect(count(page)).not.toHaveText("5 gaps");
    expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(500);
    await expect(page.locator(".cover :focus")).toBeInViewport();
    await expect(said(page)).toBeInViewport();
    // The message sticks to the top of the panel and never covers the control that took the focus.
    const [message, focused] = await Promise.all([page.locator(".did").boundingBox(), page.locator(".cover :focus").boundingBox()]);
    expect(focused!.y).toBeGreaterThanOrEqual(message!.y + message!.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const { violations } = await new AxeBuilder({ page }).withTags(TAGS).exclude("iframe").analyze();
    expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id} at ${n.target.join(" ")}`))).toEqual([]);
  });
}

test("the editor offers the model's own names, under the caret", async ({ page }) => {
  await open(page, "billing", "7 gaps");
  await model(page).press("Control+End");
  await page.keyboard.type("// Invoice\nfrom [Overdue");
  const list = page.getByRole("listbox");
  await expect(list.getByRole("option", { name: /OverdueInvoices/ })).toBeVisible();
  const [box, pane] = await Promise.all([list.boundingBox(), model(page).boundingBox()]);
  expect(box!.y).toBeGreaterThan(pane!.y);
  expect(box!.y + box!.height).toBeLessThanOrEqual(pane!.y + pane!.height + 1);
  await page.keyboard.press("Enter");
  await expect(model(page)).toHaveValue(/from \[OverdueInvoices\]$/);
});
