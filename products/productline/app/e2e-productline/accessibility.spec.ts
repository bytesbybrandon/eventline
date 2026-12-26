import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import { billing, board, box, modelText, record, seed, withArchitecture } from "./helpers";

// WCAG 2.2 A and AA as far as axe checks it, on the Model alone and on the workspace (spec 071 SC-005), with the
// rule archline's suite leaves out for diagram nodes, whose separate SVG texts axe joins without a space.
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const NAME_RULE = "label-content-name-mismatch";

async function violations(page: Page, where: string) {
  const all = await new AxeBuilder({ page }).withTags(TAGS).disableRules([NAME_RULE]).analyze();
  const names = await new AxeBuilder({ page }).withRules([NAME_RULE]).exclude(".al-node").analyze();
  return [...all.violations, ...names.violations].flatMap((v) => v.nodes.map((n) => `${where}: ${v.id} at ${n.target.join(" ")}: ${n.any[0]?.message ?? v.help}`));
}

test("the Model alone has no axe violation", async ({ page }) => {
  await page.goto("./");
  await expect(board(page)).toBeVisible();
  expect(await violations(page, "Model alone")).toEqual([]);
  // With a box selected, so its lines are marked and the rest is dimmed, on the light board too, and while the text is behind.
  await box(page, "cmd:addItem").click();
  await expect(page.getByTestId("lit-line").first()).toBeVisible();
  await page.waitForTimeout(300);
  expect(await violations(page, "selected")).toEqual([]);
  await page.getByRole("button", { name: "Light drawing" }).click();
  await modelText(page).fill("User -> \n");
  await expect(page.getByTestId("board-status")).not.toBeEmpty();
  expect(await violations(page, "light and behind")).toEqual([]);
});

test("the overview, one context, a name's facts and the links have no axe violation", async ({ page }) => {
  await seed(page, [record("a", fs.readFileSync(new URL("./fixtures/model-large.dsl", import.meta.url), "utf8")), record("b", billing)], "#project=a");
  await expect(page.getByTestId("overview")).toBeVisible();
  expect(await violations(page, "overview")).toEqual([]);
  await page.getByRole("combobox", { name: "Find a name" }).fill("ship");
  expect(await violations(page, "names")).toEqual([]);
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: /^What the model says/ }).click();
  await expect(box(page, "cmd:addShipment").or(board(page)).first()).toBeVisible();
  await page.waitForTimeout(300);
  expect(await violations(page, "one context")).toEqual([]);
  await seed(page, [record("b", billing)], "#project=b");
  await page.getByRole("button", { name: "Links", exact: true }).click();
  await expect(page.getByRole("link", { name: /^Open system context/ }).first()).toBeVisible();
  await page.waitForTimeout(300); // the button changes colour
  expect(await violations(page, "links")).toEqual([]);
});

test("the findings have no axe violation", async ({ page }) => {
  const faulty = billing.replace("in Invoice(invoiceId)", "in Nowhere(invoiceId)");
  await seed(page, [record("a", faulty)], "#project=a");
  await page.getByTestId("findings").locator("summary").click();
  await page.getByRole("button", { name: "Stricter" }).click();
  await expect(page.locator(".found-badge").first()).toBeAttached();
  await page.waitForTimeout(300); // the button changes colour
  expect(await violations(page, "findings")).toEqual([]);
});

test("the saved state is heard once, at each width", async ({ page }) => {
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("./");
    await expect(board(page)).toBeVisible();
    expect((await page.getByRole("banner").ariaSnapshot()).match(/Draft/g)).toHaveLength(1);
  }
});

test("the workspace with the Model tab has no axe violation", async ({ page }) => {
  await withArchitecture(page);
  await page.waitForTimeout(800);
  expect(await violations(page, "workspace")).toEqual([]);
});
