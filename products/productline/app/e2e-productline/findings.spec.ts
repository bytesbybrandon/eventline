import { test, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { billing, board, box, litLines, modelText, record, seed, selected } from "./helpers";

// Spec 078 User Story 7: what eventline's checks find, how to fix it, and where it is.
const large = fs.readFileSync(new URL("./fixtures/model-large.dsl", import.meta.url), "utf8");
// An error, a warning and hints: a boundary nobody declares, and a read model without events.
const faulty = `system Shop {}
actor User { auth: session }
context Sales {
  User -> order(orderId) in Order(orderId)
    --[default]--> [order-placed { orderId }]
  readmodel Nothing(id: id) = [] => { id: id }
}
context Packing {
  User -> pack(orderId)
    --[default]--> [order-packed { orderId }]
}
`;
const pages = JSON.parse(fs.readFileSync(new URL("../../../../pages.json", import.meta.url), "utf8"));
const cli = fileURLToPath(new URL("../../../eventline/bin/eventline-axi", import.meta.url));

const open = (page: Page, text: string) => seed(page, [record("a", text)], "#project=a");
const findings = (page: Page) => page.getByTestId("findings");
const summary = (page: Page) => findings(page).locator("summary");
const rows = (page: Page) => page.getByRole("list", { name: "Checks on this model" }).getByRole("listitem");
const profile = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const markOn = (page: Page, line: number) => page.locator(`[data-testid=finding-mark][data-line="${line}"]`);

/** What `eventline-axi validate` says about the text, worst first. */
function validated(text: string, name: string, dir: string): { severity: string; message: string; line: number | null }[] {
  const file = `${dir}/model.dsl`;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, text);
  const run = () => {
    try {
      return execFileSync(process.execPath, [cli, "validate", file, "--profile", name, "--format", "json"], { encoding: "utf8" });
    } catch (e) {
      return (e as { stdout: string }).stdout; // it exits with 1 when there is an error
    }
  };
  return JSON.parse(run());
}

test("scenario 1: the summary counts, and the list says what is wrong, how to fix it, where and why", async ({ page }) => {
  await open(page, faulty);
  await expect(summary(page)).toHaveText(/Checks: 1 error, 1 warning, \d+ hints?/);
  await expect(rows(page).first()).toBeHidden();
  await summary(page).click();
  const first = rows(page).first();
  await expect(first).toContainText(/error: .*Order/);
  await expect(first).toContainText("How to fix it: Add boundary Name(key), or fix the name.");
  await expect(first).toContainText("boundary");
  await expect(first.getByRole("button", { name: "Show line 4 in the editor" })).toBeVisible();
  const why = first.getByRole("link", { name: "Why unknown-boundary is checked, in a new tab" });
  await expect(why).toHaveAttribute("href", `${pages.root}docs/rules/#unknown-boundary`);
  await expect(why).toHaveAttribute("target", "_blank");
  await expect(rows(page).nth(1)).toHaveAttribute("data-severity", "warn");
});

test("scenario 1: eight at a time, and then all", async ({ page }) => {
  await open(page, large);
  await summary(page).click();
  await expect(rows(page)).toHaveCount(8);
  await page.getByRole("button", { name: "Show all 266" }).click();
  await expect(rows(page)).toHaveCount(266);
  await page.getByRole("button", { name: "Show fewer" }).click();
  await expect(rows(page)).toHaveCount(8);
});

test("scenario 2: each profile lists what the command-line tool does", async ({ page }, info) => {
  await open(page, faulty);
  await summary(page).click();
  for (const [name, id] of [["Workshop", "workshop"], ["Event Modeling", "eventmodeling"], ["Stricter", "slicerm"], ["Language", "core"]]) {
    await profile(page, name).click();
    await expect(profile(page, name)).toHaveAttribute("aria-pressed", "true");
    const want = validated(faulty, id, info.outputPath("cli"));
    const count = (s: string) => want.filter((i) => i.severity === s).length;
    const words = ([["error", "error"], ["warn", "warning"], ["info", "hint"]] as const).filter(([s]) => count(s)).map(([s, w]) => `${count(s)} ${w}${count(s) === 1 ? "" : "s"}`);
    await expect(summary(page)).toHaveText(`Checks: ${words.join(", ")}`);
    const all = page.getByRole("button", { name: /^Show all/ });
    if (await all.count()) await all.click();
    await expect(rows(page)).toHaveCount(want.length);
    const got = (await rows(page).locator("p:first-child").allInnerTexts()).map((t) => t.replace(/^\s*(error|warning|hint):\s*/, ""));
    expect([...got].sort()).toEqual(want.map((i) => i.message).sort());
  }
});

test("scenario 2: the drawing follows the profile", async ({ page }) => {
  await open(page, billing);
  await expect(box(page, "cmd:openInvoice")).toBeVisible();
  await expect(box(page, "implied:invoice-opened")).toHaveCount(0);
  await summary(page).click();
  await profile(page, "Event Modeling").click();
  await expect(box(page, "implied:invoice-opened")).toBeAttached();
  await profile(page, "Language").click();
  await expect(box(page, "implied:invoice-opened")).toHaveCount(0);
});

test("scenario 3: a line has its worst mark, and a box the number of its errors and warnings", async ({ page }) => {
  await open(page, faulty);
  await expect(markOn(page, 4)).toHaveText("●");
  await expect(markOn(page, 6)).toHaveText("▲");
  await expect(markOn(page, 9)).toHaveText("·");
  const badge = box(page, "cmd:order").locator(".found-badge");
  await expect(badge.locator("text")).toHaveText("1");
  await expect(badge.locator("title")).toHaveText(/Order/);
  await expect(box(page, "cmd:order")).toHaveAttribute("aria-label", /state change 1 finding\. Press Enter/);
  await expect(box(page, "cmd:pack").locator(".found-badge")).toHaveCount(0);
  // A new line above moves the mark with its line, before the next parse too.
  await modelText(page).fill(`// first\n${faulty}`);
  await expect(markOn(page, 5)).toHaveText("●");
});

test("scenario 4: a finding's line marks its lines and selects its box, in its own context", async ({ page }) => {
  await open(page, faulty);
  await summary(page).click();
  await rows(page).first().getByRole("button").click();
  await expect.poll(() => selected(page)).toEqual(["cmd:order"]);
  expect(await litLines(page)).toEqual([4, 5]);
  await page.getByTestId("context").selectOption("Packing");
  await expect(box(page, "cmd:order")).toHaveCount(0);
  await rows(page).first().getByRole("button").click();
  await expect(page.getByTestId("context")).toHaveValue("in:Sales");
  await expect.poll(() => selected(page)).toEqual(["cmd:order"]);
  expect(await litLines(page)).toEqual([4, 5]);
  // Pressing another box marks that box's lines instead.
  await box(page, "evt:order-placed").click();
  await expect.poll(() => litLines(page)).toEqual([5]);
});

test("scenario 4: a finding outside the drawn context marks its lines and says it is not drawn", async ({ page }) => {
  await open(page, `${faulty}User -> loose(id)\n  --[default]--> [loose-done { id }]\n`);
  await page.getByTestId("context").selectOption("Packing");
  await summary(page).click();
  await page.getByRole("button", { name: "Show line 12 in the editor" }).click();
  await expect(page.getByTestId("board-status")).toHaveText(/^Line 12 is not in this drawing/);
  expect(await litLines(page)).toEqual([12, 13]);
  await expect(page.getByTestId("context")).toHaveValue("in:Packing");
});

test("an empty text and another project start without findings of the last one", async ({ page }) => {
  await open(page, faulty);
  await expect(markOn(page, 4)).toBeAttached();
  await modelText(page).fill("");
  await expect(page.getByTestId("finding-mark")).toHaveCount(0);
  await expect(summary(page)).toHaveText("Checks: No findings.");
});

test("scenario 4: from the overview, a finding opens its context", async ({ page }) => {
  await open(page, large);
  await expect(page.getByTestId("overview")).toBeVisible();
  await summary(page).click();
  await rows(page).first().getByRole("button").click();
  await expect(page.getByTestId("context")).toHaveValue("in:Catalog");
  await expect.poll(() => selected(page)).toContain("cmd:addProduct");
});

test("scenario 4: on a phone a finding's line brings the text back into view", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, faulty);
  await summary(page).click();
  await page.getByRole("button", { name: "Show line 9 in the editor" }).click();
  await expect(page.getByTestId("lit-line").first()).toBeInViewport();
  const [lit, drawing] = [await page.getByTestId("lit-line").first().boundingBox(), await page.locator(".mp-drawing").boundingBox()];
  expect(lit!.y).toBeGreaterThanOrEqual(drawing!.y + drawing!.height);
  await expect(box(page, "cmd:pack")).toBeInViewport();
});

test("scenario 5: a text that does not parse has only the parser's mark, and the checks wait", async ({ page }) => {
  await open(page, faulty);
  await expect(markOn(page, 4)).toBeAttached();
  await summary(page).click();
  await modelText(page).fill(`${faulty}User -> \n`);
  await expect(page.getByTestId("error-mark")).toBeAttached();
  await expect(page.getByTestId("finding-mark")).toHaveCount(0);
  await expect(page.locator(".found-badge")).toHaveCount(0);
  await expect(summary(page)).toHaveText("Checks: waiting for a model that parses.");
  await expect(findings(page)).toContainText("The checks run once the text parses.");
  await expect(rows(page)).toHaveCount(0);
});

test("scenario 6: the list covers the whole model while one context is drawn", async ({ page }) => {
  await open(page, faulty);
  await expect(summary(page)).toHaveText(/1 error/);
  const words = await summary(page).textContent();
  await page.getByTestId("context").selectOption("Packing");
  await expect(box(page, "cmd:pack")).toBeVisible();
  await expect(summary(page)).toHaveText(words!);
});

test("a large model pasted over one that shares a context name opens on its overview", async ({ page }) => {
  await open(page, billing);
  await expect(board(page)).toBeVisible();
  await page.getByTestId("context").selectOption("Billing");
  await modelText(page).fill(large);
  await expect(page.getByTestId("overview")).toBeVisible();
});
