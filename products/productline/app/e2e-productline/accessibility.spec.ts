import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";
import { board, box, modelText, withArchitecture } from "./helpers";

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
  await page.getByRole("button", { name: "Light board" }).click();
  await modelText(page).fill("User -> \n");
  await expect(page.getByTestId("board-status")).not.toBeEmpty();
  expect(await violations(page, "light and behind")).toEqual([]);
});

test("the workspace with the Model tab has no axe violation", async ({ page }) => {
  await withArchitecture(page);
  await page.waitForTimeout(800);
  expect(await violations(page, "workspace")).toEqual([]);
});
