import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import { billing, board, box, litLines, marks, modelText, record, seed, selected } from "./helpers";

// Spec 078 User Story 5: a large model one context at a time, a name wherever it is, and what the model says about it.
const large = fs.readFileSync(new URL("./fixtures/model-large.dsl", import.meta.url), "utf8");
const lineOf = (words: string, text = large) => text.split("\n").findIndex((l) => l.includes(words)) + 1;

const overview = (page: Page) => page.getByTestId("overview");
const card = (page: Page, name: string) => overview(page).getByRole("button", { name: new RegExp(`^${name}\\b`) });
const contextList = (page: Page) => page.getByTestId("context");
const finder = (page: Page) => page.getByRole("combobox", { name: "Find a name" });
const names = (page: Page) => page.getByRole("listbox", { name: "Names" }).getByRole("option");
const told = (page: Page) => page.getByTestId("board-status");
const open = (page: Page, text: string) => seed(page, [record("a", text)], "#project=a");
const caretAt = (page: Page, at: number) =>
  modelText(page).evaluate((t: HTMLTextAreaElement, n) => {
    t.focus();
    t.setSelectionRange(n, n);
  }, at);
/** The line is among those the text shows. */
const inView = (page: Page, line: number) =>
  modelText(page).evaluate((t: HTMLTextAreaElement, n) => {
    const top = (n - 1) * parseFloat(getComputedStyle(t).lineHeight);
    return top >= t.scrollTop && top < t.scrollTop + t.clientHeight;
  }, line);

test("scenarios 1 and 2: a large model opens on a card for each context, and a card opens its context", async ({ page }) => {
  await open(page, large);
  await expect(overview(page).getByRole("button")).toHaveCount(20);
  await expect(board(page)).toHaveCount(0);
  await expect(card(page, "Stock")).toHaveText(/How many there are, and where\s*12 commands, 12 events, 3 read models\s*Uses events from Catalog, Orders/);
  await expect(contextList(page)).toHaveValue("overview");

  await card(page, "Stock").click();
  await expect(box(page, "cmd:addStockItem")).toBeVisible();
  await expect(box(page, "cmd:addProduct")).toHaveCount(0);
  await expect(contextList(page)).toHaveValue("in:Stock");
  await expect(contextList(page)).toBeFocused();
  expect(await inView(page, lineOf("context Stock"))).toBe(true);

  const near = (words: string) => page.getByRole("group", { name: words }).getByRole("button");
  await expect(near("Uses events from")).toHaveText(["Catalog", "Orders"]);
  await expect(near("Used by")).toHaveText(["Suppliers"]);
  await near("Used by").click();
  await expect(box(page, "cmd:addSupplier")).toBeVisible();
  await expect(contextList(page)).toBeFocused();
  expect(await inView(page, lineOf("context Suppliers"))).toBe(true);
});

test("scenario 2: a phone has no room for the contexts beside it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, large);
  await contextList(page).selectOption("Stock");
  await expect(box(page, "cmd:addStockItem")).toBeAttached();
  await expect(page.getByRole("group", { name: "Used by" })).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("scenario 3: two contexts bring the list, and a smaller model opens on everything", async ({ page }) => {
  await open(page, billing);
  await expect(contextList(page)).toHaveValue("in:");
  await expect(contextList(page).locator("option")).toHaveText(["Overview", "Billing", "Notifications", "Everything"]);
  await contextList(page).selectOption("Overview");
  await expect(overview(page).getByRole("button")).toHaveCount(2);
  // From the overview each diagram opens of everything.
  await page.getByRole("tab", { name: "Context map" }).click();
  await expect(box(page, "ctx:Billing")).toBeVisible();
  await expect(contextList(page)).toHaveValue("in:");
  await modelText(page).fill("User -> open(id)\n  --[default]--> [opened { id }]\n");
  await expect(box(page, "cmd:open")).toBeVisible();
  await expect(contextList(page)).toHaveCount(0);
  await expect(finder(page)).toBeVisible();
});

test("scenario 4: one context narrows every diagram, and nothing else", async ({ page }) => {
  const text = `${billing}\nflow Pay { openInvoice, invoice-opened }\nflow Mail { invoice-opened, sendInvoiceEmail }\n`;
  await open(page, text);
  await contextList(page).selectOption("Notifications");
  await expect(box(page, "pol:mailer")).toBeVisible();
  await expect(box(page, "cmd:openInvoice")).toHaveCount(0);
  await expect(page.getByTestId("model-status")).toContainText("2 commands, 2 events, 2 read models, 2 policies.");
  await page.getByRole("tab", { name: "Flows" }).click();
  await expect(box(page, "flow:Mail:2")).toBeVisible();
  await page.getByRole("tab", { name: "Context map" }).click();
  await expect(box(page, "ctx:Notifications")).toBeVisible();
  await page.getByRole("tab", { name: "Context", exact: true }).click();
  await expect(box(page, "sys")).toBeVisible();
  // Completion still knows the other context's names.
  await caretAt(page, text.length);
  await page.keyboard.type("Admin -> x(id) on [invoice-re");
  await expect(page.getByRole("option", { name: /invoice-refunded/ })).toBeVisible();
});

test("a context without a flow says so, and every diagram stays to press", async ({ page }) => {
  await open(page, `${billing}\ncontext Archive {\n  Admin -> store(id)\n    --[default]--> [stored { id }]\n}\nflow Pay { openInvoice, invoice-opened }\n`);
  await contextList(page).selectOption("Archive");
  await page.getByRole("tab", { name: "Flows" }).click();
  await expect(page.getByText("No flow has a step in Archive.")).toBeVisible();
  await page.getByRole("tab", { name: "Event model" }).click();
  await expect(box(page, "cmd:store")).toBeVisible();
});

test("scenario 5: a name is found by its letters, with the keyboard and the pointer", async ({ page }) => {
  await open(page, large);
  await finder(page).fill("ship");
  await expect(names(page)).toHaveCount(8);
  expect(await names(page).evaluateAll((els) => els.map((e) => e.textContent!.toLowerCase().startsWith("ship")).join())).toMatch(/^true(,true)*(,false)*$/);
  await finder(page).press("ArrowUp");
  await expect(names(page).last()).toHaveAttribute("aria-selected", "true");
  await finder(page).press("ArrowDown");
  await finder(page).press("ArrowDown");
  await expect(names(page).nth(1)).toHaveAttribute("aria-selected", "true");
  await finder(page).press("Escape");
  await expect(names(page)).toHaveCount(0);

  await finder(page).fill("addship");
  await finder(page).press("Enter");
  await expect(box(page, "cmd:addShipment")).toBeInViewport();
  expect(await selected(page)).toContain("cmd:addShipment");
  await expect(contextList(page)).toHaveValue("in:Shipping");
  await expect(finder(page)).toHaveValue("addShipment");
  expect(await litLines(page)).toContain(lineOf("-> addShipment("));
  expect(await inView(page, lineOf("-> addShipment("))).toBe(true);

  // An event is found in the context that records it.
  expect(await finder(page).evaluate((i: HTMLInputElement) => [i.selectionStart, i.selectionEnd])).toEqual([0, "addShipment".length]);
  await finder(page).fill("refund-checked");
  await names(page).first().click();
  await expect(contextList(page)).toHaveValue("in:Payments");
  await expect.poll(() => selected(page)).toEqual(["evt:refund-checked"]);

  await finder(page).fill("zzz");
  await finder(page).press("Enter");
  await expect(told(page)).toHaveText("No name has “zzz” in it.");
  await finder(page).fill("");
  await expect(told(page)).toBeEmpty();
});

test("scenario 5: a boundary flashes, a worker is a name, and one that is not drawn says so", async ({ page }) => {
  await open(page, `${billing.replace("context Billing {", "context Billing {\n  event unused { id }")}`);
  await finder(page).fill("Invoice");
  await names(page).getByText("Invoice", { exact: true }).click();
  await expect(board(page).locator('.gp[data-id="bnd:Invoice"]')).toHaveClass(/is-flash/);
  await finder(page).fill("reminder-sender");
  await finder(page).press("Enter");
  await expect.poll(() => selected(page)).toEqual(["pol:reminder-sender"]);
  await finder(page).fill("unused");
  await finder(page).press("Enter");
  await expect(told(page)).toHaveText("unused is in the text, but not in this drawing.");
});

test("scenario 6: the caret goes to another context's drawing, and typing does not", async ({ page }) => {
  const text = `${billing}\ncontext Archive {\n  Admin -> store(id)\n    --[default]--> [stored { id }]\n}\n`;
  await open(page, text);
  await contextList(page).selectOption("Notifications");
  await expect(box(page, "pol:mailer")).toBeVisible();
  await caretAt(page, text.indexOf("store(id)") + 2);
  await page.keyboard.press("ArrowRight");
  await expect(contextList(page)).toHaveValue("in:Archive");
  await expect.poll(() => selected(page)).toEqual(["cmd:store"]);

  // In another context without a click or a key that moves the caret: only the text changes.
  await caretAt(page, text.indexOf("refundInvoice(") + 3);
  await page.keyboard.type("x");
  await expect(page.getByTestId("saved-state")).toHaveAttribute("data-state", "Saved");
  await expect(contextList(page)).toHaveValue("in:Archive");
  await page.keyboard.press("ArrowLeft");
  await expect(contextList(page)).toHaveValue("in:Billing");
  await expect.poll(() => selected(page)).toEqual(["cmd:refxundInvoice"]);
});

test("the caret opens a context from the overview, and a selected event stays selected where it is drawn too", async ({ page }) => {
  await open(page, large);
  await expect(overview(page)).toBeVisible();
  await caretAt(page, large.indexOf("-> addShipment(") + 5);
  await page.keyboard.press("ArrowRight");
  await expect(contextList(page)).toHaveValue("in:Shipping");
  await expect.poll(() => selected(page)).toContain("cmd:addShipment");
  await box(page, "evt:shipment-added").click();
  await page.getByRole("group", { name: "Used by" }).getByRole("button", { name: "Support" }).click();
  await expect(contextList(page)).toHaveValue("in:Support");
  await expect.poll(() => selected(page)).toEqual(["evt:shipment-added"]);
});

test("the overview is reached and used by key alone", async ({ page }) => {
  await open(page, large);
  await finder(page).focus();
  await page.keyboard.press("Tab"); // the diagrams
  await expect(overview(page)).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(card(page, "Catalog")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(contextList(page)).toHaveValue("in:Catalog");
});

test("scenario 7: what is in no context opens everything and says why", async ({ page }) => {
  await open(page, `${billing}\nAdmin -> looseEnd(id)\n  --[default]--> [loosened { id }]\n`);
  await contextList(page).selectOption("Overview");
  await overview(page).getByRole("button", { name: /^Outside any context/ }).click();
  await expect(contextList(page)).toHaveValue("in:");
  await expect(box(page, "cmd:looseEnd")).toBeVisible();
  await expect(box(page, "cmd:openInvoice")).toBeVisible();
  await expect(told(page)).toContainText("eventline has no drawing of it alone");
});

test("scenario 8: a renamed context stays drawn, and a removed one gives way", async ({ page }) => {
  await open(page, billing);
  await contextList(page).selectOption("Notifications");
  await expect(box(page, "pol:mailer")).toBeVisible();
  await modelText(page).fill(billing.replace("context Notifications", "context Mail"));
  await expect(contextList(page)).toHaveValue("in:Mail");
  await expect(box(page, "cmd:openInvoice")).toHaveCount(0);
  await modelText(page).fill(`${billing.slice(0, billing.indexOf("context Notifications"))}\ncontext Archive {\n  Admin -> store(id)\n    --[default]--> [stored { id }]\n}\ncontext Third {\n}\n`);
  await expect(contextList(page)).toHaveValue("in:");
  await expect(box(page, "cmd:openInvoice")).toBeVisible();
  // Another model pasted over it opens as a new one does.
  await modelText(page).fill("context Other {\n  A -> open(id)\n    --[default]--> [opened { id }]\n}\n");
  await expect(box(page, "cmd:open")).toBeVisible();
  await modelText(page).fill(large);
  await expect(overview(page)).toBeVisible();
});

test("scenario 9: the panel under the drawing starts folded and says what the model says", async ({ page }) => {
  await open(page, billing);
  const fold = page.getByRole("button", { name: /^What the model says/ });
  await expect(fold).toHaveAttribute("aria-expanded", "false");
  await box(page, "cmd:refundInvoice").click();
  await expect(fold).toHaveText("What the model says about refundInvoice");
  await expect(page.getByTestId("facts")).toBeHidden();
  await fold.click();
  await expect(page.getByTestId("facts")).toHaveText("Line 24. Built from invoice-opened. Records invoice-refunded. Refuses with ALREADY_REFUNDED. Followed by InvoiceStatus. ");
  await box(page, "view:OverdueInvoices").click();
  await expect(page.getByTestId("facts")).toHaveText(/^Line 31\. Built from invoice-opened.*Followed by reminder-sender\. $/);
  await box(page, "view:OverdueInvoices").click();
  await expect(page.getByTestId("facts")).toHaveText("Press a box or find a name.");
});

// SC-003, with the page's own marks and a listener for the press.
test("a context of the large model is drawn within 100 ms of the press", async ({ page }) => {
  await open(page, large);
  await page.evaluate(() => addEventListener("click", () => performance.mark("test:press"), true));
  const runs: number[] = [];
  for (const name of ["Catalog", "Stock", "Orders", "Billing"]) {
    await contextList(page).selectOption("Overview");
    const before = (await marks(page)).length;
    await card(page, name).click();
    await expect.poll(async () => (await marks(page)).slice(before).some((m) => m.name === "pl:board")).toBe(true);
    const all = (await marks(page)).slice(before);
    runs.push(all.find((m) => m.name === "pl:board")!.at - all.find((m) => m.name === "test:press")!.at);
  }
  console.log(`a context of model-large.dsl: ${runs.map((r) => r.toFixed(1))} ms`);
  expect(runs.slice(1).sort((a, b) => a - b)[1]).toBeLessThanOrEqual(100); // the first warms up
});
