import { test, expect, type Page } from "@playwright/test";
import { billing, board, box, record, seed, selected } from "./helpers";

// Spec 078 User Story 6: from a box to the same thing in another diagram.
const linked = billing
  .replace(/( {2}Admin -> refundInvoice.*\n)/, '$1    @link(url="https://example.com/refunds", label="Refund rules")\n')
  .replace(/( {2}Customer -> openInvoice.*\n)/, '$1    @link(url="javascript:alert(1)")\n');
const links = (page: Page) => page.getByRole("button", { name: "Links", exact: true });
const badges = (page: Page) => board(page).locator(".lnk-badge");
const open = async (page: Page, text = billing) => {
  await seed(page, [record("a", text)], "#project=a");
  await expect(badges(page)).toHaveCount(0);
  await links(page).click();
  await expect(badges(page).first()).toBeAttached();
};

test("scenario 1: a link opens the other diagram on its target, by pointer and by key", async ({ page }) => {
  await open(page);
  await box(page, "actor:refundInvoice").click();
  await expect(page.getByRole("tab", { name: "Context", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect.poll(() => selected(page)).toEqual(["actor:admin"]);
  expect(page.url()).toContain("#project=a");

  await page.getByRole("tab", { name: "Context map" }).click();
  const link = board(page).getByRole("link", { name: "Open event model: openInvoice(accountId, amount)" });
  await link.focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => selected(page)).toEqual(["cmd:openInvoice"]);
  // A box without a link is still selected.
  await box(page, "cmd:refundInvoice").click();
  await expect.poll(() => selected(page)).toEqual(["cmd:refundInvoice"]);
});

test("scenario 1: a target that is a group flashes", async ({ page }) => {
  await open(page, billing.replace(/( {2}Admin -> refundInvoice.*\n)/, '$1    @link(to=flow, node="flow:Pay")\n') + "\nflow Pay { openInvoice, invoice-opened }\n");
  await box(page, "cmd:refundInvoice").click();
  await expect(page.getByRole("tab", { name: "Flows" })).toHaveAttribute("aria-selected", "true");
  await expect(board(page).locator('.gp[data-id="flow:Pay"]')).toHaveClass(/is-flash/);
  expect(await selected(page)).toEqual([]);
  await expect(board(page).locator(".gp.is-flash")).toHaveCount(0);
});

test("scenario 2: a web address opens in a new tab, and a script's is no link", async ({ page, context }) => {
  await context.route("https://example.com/**", (r) => r.fulfill({ body: "rules" }));
  await open(page, linked);
  const web = board(page).locator('.lnk-badge[href="https://example.com/refunds"]');
  await expect(web).toHaveAttribute("target", "_blank");
  await expect(web).toHaveAttribute("rel", "noopener");
  const [tab] = await Promise.all([context.waitForEvent("page"), box(page, "cmd:refundInvoice").click()]);
  await expect(tab).toHaveURL("https://example.com/refunds");
  const [again] = await Promise.all([context.waitForEvent("page"), web.click()]);
  await expect(again).toHaveURL("https://example.com/refunds");
  expect(page.url()).toContain("#project=a");

  await expect(board(page).locator('a[href^="javascript"]')).toHaveCount(0);
  await box(page, "cmd:openInvoice").click();
  await expect.poll(() => selected(page)).toEqual(["cmd:openInvoice"]);
});

test("scenario 3: links and one context exclude each other", async ({ page }) => {
  await open(page);
  await page.getByTestId("context").selectOption("Billing");
  await expect(box(page, "cmd:openInvoice")).toBeVisible();
  await expect(badges(page)).toHaveCount(0);
  await expect(links(page)).toHaveAttribute("aria-disabled", "true");
  await links(page).click({ force: true });
  await expect(page.getByTestId("board-status")).toContainText("only when everything is drawn");
  await expect(badges(page)).toHaveCount(0);
  await page.getByTestId("context").selectOption("Everything");
  await expect(links(page)).toHaveAttribute("aria-pressed", "false");
  await links(page).click();
  await expect(badges(page).first()).toBeAttached();
});
