import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import { createRequire } from "node:module";
import { billing, board, box, example, modelText, record, seed, selected, storage } from "./helpers";

// Spec 078 User Story 3: which diagram, how large, what is drawn.
const engine = createRequire(import.meta.url)("../../node_modules/eventline-axi");
const both = billing.replace(/\}\s*$/, "}\n\nflow Refund { openInvoice, refundInvoice }\n");
const open = async (page: Page, text = both) => {
  await seed(page, [record("a", text)], "#project=a");
  await expect(board(page).locator("svg")).toBeVisible();
};
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const zoom = (page: Page) => page.getByTestId("zoom");
const size = (page: Page) => board(page).evaluate((el) => {
  const svg = el.querySelector("svg")!;
  const r = svg.getBoundingClientRect();
  return { w: r.width, h: r.height, scale: r.width / svg.viewBox.baseVal.width, pane: [el.clientWidth, el.clientHeight] };
});

test("each diagram can be chosen, and Left and Right move between the four", async ({ page }) => {
  await open(page);
  for (const [name, id] of [["Context", "sys"], ["Context map", "ctx:Billing"], ["Flows", "flow:Refund:1"], ["Event model", "cmd:openInvoice"]]) {
    await tab(page, name).click();
    await expect(box(page, id)).toBeAttached();
    await expect(tab(page, name)).toHaveAttribute("aria-selected", "true");
  }
  await tab(page, "Event model").press("ArrowLeft");
  await expect(tab(page, "Flows")).toBeFocused();
  await expect(box(page, "flow:Refund:1")).toBeAttached();
  await tab(page, "Flows").press("ArrowRight");
  await expect(box(page, "cmd:openInvoice")).toBeAttached();
});

test("a diagram the model has nothing for says what to write, and leaves when its last part goes", async ({ page }) => {
  await open(page);
  await tab(page, "Flows").click();
  await modelText(page).fill("User -> open(id)\n  --[default]--> [opened { id }]\n");
  await expect(tab(page, "Event model")).toHaveAttribute("aria-selected", "true");
  await expect(box(page, "cmd:open")).toBeVisible();
  for (const [name, reason] of [["Context map", "Wrap statements in context Name { ... } to draw this"], ["Flows", "Write flow Name { first, second } to draw this"]]) {
    await expect(tab(page, name)).toBeDisabled();
    await expect(tab(page, name)).toHaveAccessibleDescription(reason);
    await expect(tab(page, name)).toHaveCSS("pointer-events", "auto"); // so the reason shows on hover
  }
});

test("the drawing opens at full size, and each control and key changes it", async ({ page }) => {
  await open(page);
  await expect(zoom(page)).toHaveText("100%");
  await button(page, "Fit").click();
  await expect(zoom(page)).toHaveText(/^Fit \d+%$/);
  let s = await size(page);
  expect(s.w).toBeLessThanOrEqual(s.pane[0]);
  expect(s.h).toBeLessThanOrEqual(s.pane[1]);
  await expect(button(page, "Fit")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Fit").click();
  await expect(zoom(page)).toHaveText("100%");
  await button(page, "Fit width").click();
  s = await size(page);
  expect(s.scale).toBeCloseTo(0.55, 2); // as wide as the pane would be too small to read
  await button(page, "Fit height").click();
  s = await size(page);
  expect(Math.abs(s.h - (s.pane[1] - 24))).toBeLessThan(2);
  await board(page).focus();
  await page.keyboard.press("0");
  await expect(zoom(page)).toHaveText(/^Fit width/);
  await page.keyboard.press("9");
  await expect(zoom(page)).toHaveText(/^Fit height/);
  const before = (await size(page)).scale;
  await page.keyboard.press("+");
  expect((await size(page)).scale / before).toBeCloseTo(1.25, 2);
  await page.keyboard.press("-");
  expect((await size(page)).scale).toBeCloseTo(before, 2);
  for (let i = 0; i < 12; i++) await button(page, "Zoom in").click();
  await expect(zoom(page)).toHaveText("300%");
  for (let i = 0; i < 16; i++) await button(page, "Zoom out").click();
  await expect(zoom(page)).toHaveText("20%");
});

// The engine puts a command's events under each other, and commands beside each other.
const tall = `context Big {\n  User -> go(id)\n${Array.from({ length: 25 }, (_, i) => `    --[default]--> [happened${i} { id }]`).join("\n")}\n}\n`;
const wide = `context Big {\n${Array.from({ length: 25 }, (_, i) => `  User -> go${i}(id)\n    --[default]--> [went${i} { id }]`).join("\n")}\n}\n`;
const place = (page: Page) => board(page).evaluate((el) => ({ left: el.scrollLeft, top: el.scrollTop, across: el.scrollWidth > el.clientWidth + 1, down: el.scrollHeight > el.clientHeight + 1, page: document.documentElement.scrollWidth - innerWidth }));

for (const width of [1280, 390]) {
  test(`Fit width and Fit height never draw smaller than 55%, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    for (const [name, text, least] of [["wide", wide, "Fit width"], ["tall", tall, "Fit height"]] as const) {
      await open(page, text);
      for (const mode of ["Fit width", "Fit height"]) {
        await board(page).evaluate((el) => el.scrollTo(200, 200));
        await button(page, mode).click();
        const s = await size(page);
        await expect(zoom(page)).toHaveText(`${mode} ${Math.round(s.scale * 100)}%`); // the number is the drawn size
        expect(s.scale, `${name}, ${mode}`).toBeGreaterThanOrEqual(0.549);
        const at = await place(page);
        expect([at.left, at.top, at.page]).toEqual([0, 0, 0]);
        if (mode === least) {
          expect(s.scale).toBeCloseTo(0.55, 2);
          expect(mode === "Fit width" ? at.across : at.down).toBe(true);
        } else if (name === "tall") {
          if (width === 390) expect(s.scale).toBeCloseTo(0.55, 2); // too wide for a phone
          else expect(Math.abs(s.w - (s.pane[0] - 24))).toBeLessThan(2); // a tall drawing fills the width
        }
      }
      await button(page, "Fit width").click();
      const from = (await size(page)).scale;
      await button(page, "Zoom out").click();
      expect((await size(page)).scale).toBeCloseTo(from / 1.25, 2); // minus still goes smaller
      await button(page, "Fit").click();
      const whole = await size(page);
      expect(whole.w).toBeLessThanOrEqual(whole.pane[0]);
      expect(whole.h).toBeLessThanOrEqual(whole.pane[1]);
    }
  });
}

test("typing keeps the place in a drawing at Fit width", async ({ page }) => {
  await open(page, wide);
  await button(page, "Fit width").click();
  await board(page).evaluate((el) => el.scrollTo(300, 0));
  await modelText(page).fill(wide.replace("go3(id)", "go3(id, more)"));
  await expect(board(page)).toContainText("more");
  expect((await place(page)).left).toBe(300);
});

test("the selected box is in view after Fit is pressed again", async ({ page }) => {
  await open(page);
  await button(page, "Fit").click();
  await box(page, "pol:mailer").click();
  await button(page, "Fit").click();
  const [b, pane] = [(await box(page, "pol:mailer").boundingBox())!, (await board(page).boundingBox())!];
  expect(b.x).toBeGreaterThanOrEqual(pane.x);
  expect(b.x + b.width).toBeLessThanOrEqual(pane.x + pane.width);
});

test("the drawing's keys do nothing while the focus is in the text", async ({ page }) => {
  await open(page);
  await modelText(page).focus();
  await page.keyboard.press("End");
  await page.keyboard.type("0");
  await expect(zoom(page)).toHaveText("100%");
});

test("Ctrl with the wheel keeps the point under the pointer still", async ({ page }) => {
  await open(page);
  await board(page).evaluate((el) => el.scrollTo(250, 60));
  const b = (await box(page, "evt:invoice-opened").boundingBox())!;
  const at = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  await page.mouse.move(at.x, at.y);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -200);
  await page.keyboard.up("Control");
  await expect(zoom(page)).toHaveText("155%");
  const after = (await box(page, "evt:invoice-opened").boundingBox())!;
  expect(Math.abs(after.x + after.width / 2 - at.x)).toBeLessThan(3);
  expect(Math.abs(after.y + after.height / 2 - at.y)).toBeLessThan(3);
});

test("a small drawing is not fitted beyond 125%", async ({ page }) => {
  await open(page, "User -> open(id)\n  --[default]--> [opened { id }]\n");
  await tab(page, "Context").click();
  await button(page, "Fit").click();
  await expect(zoom(page)).toHaveText("Fit 125%");
});

test("a mouse drags the drawing, and letting go selects nothing", async ({ page }) => {
  await open(page);
  await box(page, "cmd:refundInvoice").click();
  await board(page).evaluate((el) => el.scrollTo(400, 0));
  const pane = (await board(page).boundingBox())!;
  await page.mouse.move(pane.x + 300, pane.y + 20);
  await page.mouse.down();
  await page.mouse.move(pane.x + 200, pane.y + 20, { steps: 4 });
  await page.mouse.up();
  expect(await board(page).evaluate((el) => el.scrollLeft)).toBe(500);
  expect(await selected(page)).toEqual(["cmd:refundInvoice"]);
});

test("loose ends and the light board are drawn, and kept in this browser under productline's own keys", async ({ page }) => {
  await open(page, example("twitter-pure.dsl"));
  const now = () => board(page).locator(".nd").count();
  const few = await now();
  await button(page, "Show loose ends").click();
  await expect.poll(now).toBeGreaterThan(few);
  await expect(button(page, "Show loose ends")).toHaveAttribute("aria-pressed", "true");
  const paper = () => board(page).locator("svg > rect").first().getAttribute("fill");
  await expect.poll(paper).toBe("#0a0e1a");
  await button(page, "Light drawing").click();
  await expect.poll(paper).toBe("#ffffff");
  await page.reload();
  await expect.poll(now).toBeGreaterThan(few);
  await expect.poll(paper).toBe("#ffffff");
  const keys = Object.keys(await storage(page));
  expect(keys).toEqual(expect.arrayContaining(["productline.v1.ui.looseEnds", "productline.v1.ui.lightBoard"]));
  expect(keys.filter((k) => /^(eventline|archline)\.(?!app\.v1\.(model\.|index))/.test(k) && !/meta/.test(k))).toEqual([]);
});

test("the choices last until the page closes when the browser stores nothing", async ({ page }) => {
  await open(page);
  await page.evaluate(() => (Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }));
  await button(page, "Light drawing").click();
  await expect(button(page, "Light drawing")).toHaveAttribute("aria-pressed", "true");
});

test("Download SVG saves what the engine draws with the current choices, without selection or tracing", async ({ page }) => {
  await open(page);
  await box(page, "cmd:refundInvoice").click();
  await button(page, "Light drawing").click();
  for (const [name, kind, file] of [["Event model", "eventmodel", "event-model.svg"], ["Context map", "contextmap", "context-map.svg"]]) {
    await tab(page, name).click();
    const [download] = await Promise.all([page.waitForEvent("download"), button(page, "Download SVG").click()]);
    expect(download.suggestedFilename()).toBe(file);
    expect(fs.readFileSync(await download.path(), "utf8")).toBe(engine.render(engine.parse(both), kind, "svg", "light", { showUnused: false, profile: "core" }));
  }
});
