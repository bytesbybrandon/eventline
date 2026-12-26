import fs from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";
import { runFrontline } from "../src/lib/frontline";
import { drawPage, readTokens } from "../src/lib/frontline-design";
import { menuButton, pick } from "./models";

// Spec 083: the full design in the app, and a model's own tokens file.
const read = (f: string) => fs.readFileSync(new URL(`../src/examples/frontline/${f}`, import.meta.url), "utf8");
const model = (page: Page) => page.getByTestId("model-text");
const design = (page: Page) => page.locator(".one .gen--design");
const level = (page: Page, name: string) => page.getByRole("radio", { name });
const notice = (page: Page) => page.locator(".kept");
const menu = async (page: Page, name: string) => {
  await page.getByRole("button", { name: "Tokens file" }).click();
  await page.locator("#tokens-menu").getByRole("button", { name, exact: true }).click();
};
const drop = async (page: Page, files: [string, string][]) => {
  await expect(page.locator(".board")).toBeVisible();
  await page.evaluate((files) => {
    const data = new DataTransfer();
    for (const [n, text] of files) data.items.add(new File([text], n));
    dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: data }));
  }, files);
};
const accent = (hex: string) => JSON.stringify({ color: { accent: { $value: hex } } });
const styleOf = (page: Page, name: string) => design(page).evaluate((el, name) => getComputedStyle(el).getPropertyValue(name), name);
const tokensKeys = (page: Page) => page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes(".tokens.")).length);

test("the switch draws the same screen, state, size and place as the full design, and the address keeps it", async ({ page }) => {
  await page.goto("./app/?model=tool-library&size=tablet&screen=ToolPage&state=reject%3ATOOL_TAKEN");
  const frame = page.locator(".one .sheet");
  await expect(page.locator(".one .g-error")).toBeVisible();
  const before = await frame.boundingBox();
  await level(page, "Full design").check();
  await expect(design(page).locator(".g-title")).toHaveText("Tool");
  await expect(design(page).locator(".g-error")).toBeInViewport();
  expect(await frame.boundingBox()).toEqual(before);
  await expect(page).toHaveURL(/level=design&size=tablet&screen=ToolPage&state=reject/);
  await page.reload();
  await expect(design(page).locator(".g-error")).toBeVisible();
  await page.getByRole("button", { name: "Full screen" }).click();
  await expect(design(page)).toBeVisible();
  await page.getByRole("button", { name: "Exit full screen" }).click();
  await level(page, "Wireframe").check();
  await expect(page.locator(".one .gen--wire")).toBeVisible();
  await expect(page).not.toHaveURL(/level/);
});

test("a drawn screen's links open that screen in the app, its button says what it records, and Tab stays where it was", async ({ page }) => {
  await page.goto("./app/?model=tool-library&level=design&screen=CataloguePage");
  const link = design(page).getByRole("link", { name: "Tool", exact: true });
  await expect(link).toHaveAttribute("href", /^\?model=tool-library&level=design&screen=ToolPage$/);
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/screen=ToolPage/);
  await expect(link).toBeFocused();
  await design(page).getByRole("button", { name: "Reserve tool" }).press("Enter");
  await expect(page.locator(".say")).toContainText("reserveTool would record");
  // Previous and Next page, and the like, are only drawn.
  await expect(page.locator(".thumb")).toHaveCount(0);
});

test("a line lights its part of the full design, and a part lights its lines", async ({ page }) => {
  await page.goto("./app/?model=tool-library&level=design&screen=ToolPage");
  const lines = (await model(page).inputValue()).split("\n");
  await model(page).evaluate((el: HTMLTextAreaElement, at) => { el.focus(); el.setSelectionRange(at, at); }, lines.slice(0, lines.findIndex((l) => l.includes("-> reserveTool("))).join("\n").length + 1);
  await model(page).press("ArrowRight");
  await expect(design(page).locator("[data-lit] h3")).toHaveText("Reserve tool");
  await design(page).getByText("Tool details").hover();
  await expect(design(page).locator("[data-lit] h3")).toHaveText("Tool details");
});

test("the last tab holds the engine's whole design, with its flows to click through", async ({ page }) => {
  await page.goto("./app/?model=tool-library&level=design");
  await page.getByRole("button", { name: "Design page" }).click();
  const whole = page.frameLocator("iframe.page");
  await expect(page.locator("iframe.page")).toHaveAttribute("sandbox", "");
  await whole.getByRole("link", { name: "Borrow tool" }).click();
  await expect(whole.getByRole("heading", { name: /Borrow tool, stop 1 of/ })).toBeVisible();
  await expect(whole.locator(".gen--design:visible")).toHaveCount(1);
  // The wireframe page's line links too.
  await level(page, "Wireframe").check();
  await whole.locator("a.cite").first().click();
  await expect(whole.locator("pre.src span:target")).toBeVisible();
});

test("nothing of the app's own styles changes the design: it is drawn as the engine's own page draws it", async ({ page, context }) => {
  const theme = readTokens(read("tool-library.tokens.json")).theme;
  const r = runFrontline(read("tool-library.dsl"));
  const own = await context.newPage();
  await own.setViewportSize({ width: 1280, height: 800 });
  await own.setContent(drawPage((r as { result: Parameters<typeof drawPage>[0] }).result, { theme }));
  const looks = (root: Element) => [root, ...root.querySelectorAll("*")].map((el) => {
    const css = getComputedStyle(el);
    return [el.className || el.tagName, ...["display", "color", "background-color", "font", "padding", "margin", "border-width", "border-radius", "gap", "letter-spacing", "text-decoration", "white-space", "vertical-align", "box-shadow", "cursor", "filter", "min-height", "accent-color"].map((p) => `${p}: ${css.getPropertyValue(p)}`)].join("; ");
  });
  for (const [name, state, id] of [["ToolPage", "normal", "s2"], ["ToolPage", "reject:LOAN_LIMIT", "s2-3"], ["CataloguePage", "normal", "s1"], ["ReportDamageScreen", "normal", "s8"]]) {
    await page.goto(`./app/?model=tool-library&level=design&screen=${name}&state=${encodeURIComponent(state)}`);
    const theirs = await own.locator(`#${id} .gen--design`).evaluate((el, id) => { location.hash = id; return el.tagName; }, id).then(() => own.locator(`#${id} .gen--design`).evaluate(looks));
    const ours = await design(page).evaluate(looks);
    // The root's own height is set by where it stands.
    expect(ours.slice(1), name).toEqual(theirs.slice(1));
  }
});

test("a tokens file opens by its button, changes only the drawn screens, and is there after a reload", async ({ page }) => {
  await page.goto("./app/?model=twitter-ui&level=design");
  await expect(page.locator(".bar")).toContainText("This is frontline's plain theme.");
  const app = () => page.evaluate(() => [document.documentElement, document.body, ...document.querySelectorAll(".top, .top .btn, .stage, .tabs button, .cover, .cover .btn, .model, .bar")].map((el) => { const s = getComputedStyle(el); return [s.color, s.backgroundColor, s.fontFamily, s.fontSize, s.borderColor, s.getPropertyValue("--t-accent")].join(); }));
  const before = await app();
  const loud = JSON.stringify({ color: { canvas: { $value: "#000000" }, text: { $value: "#ff00ff" }, accent: { $value: "#ffff00" } }, font: { body: { $value: "Papyrus" }, "body-size": { $value: "32px" } }, brand: { ink: { $value: "#123456" } } });
  await page.getByRole("button", { name: "Tokens file" }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.locator("#tokens-menu").getByRole("button", { name: "Open a tokens file" }).click();
  await (await chooser).setFiles([{ name: "loud.json", mimeType: "application/json", buffer: Buffer.from(loud) }]);
  await expect(page.locator(".say")).toHaveText(/^tokens\.json sets 5 of 29 names, 1 not used, \d colors changed for contrast\.$/);
  await expect(menuButton(page)).toContainText("twitter-ui copy");
  expect((await app()).join("\n")).toBe(before.join("\n"));
  await page.locator(".thumb .open").first().click();
  expect(await styleOf(page, "--t-accent")).toBe("#ffff00");
  await page.reload();
  expect(await styleOf(page, "--t-accent")).toBe("#ffff00");
  await page.getByRole("button", { name: "Tokens file" }).click();
  await expect(page.locator("#tokens-menu")).toContainText("A font shows only where it is installed.");
  await expect(page.locator("#tokens-menu")).toContainText("under the 4.5 that text needs");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Tokens file" })).toBeFocused();
});

test("a dropped file switches to the full design, downloads as it was given, and goes away with Undo", async ({ page }) => {
  await page.goto("./app/?model=billing&screen=InvoicesPage");
  const text = `${accent("#123456")}\r\n`;
  await drop(page, [["brand.json", text]]);
  await expect(design(page)).toBeVisible();
  expect(await styleOf(page, "--t-accent")).toBe("#123456");
  const saved = page.waitForEvent("download");
  await menu(page, "Download");
  expect((await saved).suggestedFilename()).toBe("billing copy.tokens.json");
  expect(fs.readFileSync(await (await saved).path(), "utf8")).toBe(text);
  await page.keyboard.press("Escape");
  // The plain theme over it, and back.
  await page.getByLabel("Identity").selectOption("Plain default");
  await expect.poll(() => styleOf(page, "--t-accent")).toBe("#1c1c1c");
  await page.getByLabel("Identity").selectOption("tokens.json");
  await expect.poll(() => styleOf(page, "--t-accent")).toBe("#123456");
  await menu(page, "Remove");
  await expect.poll(() => styleOf(page, "--t-accent")).toBe("#1c1c1c");
  expect(await tokensKeys(page)).toBe(0);
  await expect(page.locator("#undo-tokens")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect.poll(() => styleOf(page, "--t-accent")).toBe("#123456");
  await expect(page.getByRole("button", { name: "Tokens file" })).toBeFocused();
});

test("the starter file opens as it is, and a wrong file names every problem and changes nothing", async ({ page }) => {
  await page.goto("./app/?model=twitter-ui&level=design");
  const saved = page.waitForEvent("download");
  await menu(page, "Download a starter");
  const starter = fs.readFileSync(await (await saved).path(), "utf8");
  await page.keyboard.press("Escape");
  await drop(page, [["wrong.json", '{ "color": { "accent": { "$value": "red" }, "text": { "$value": 3 } } }']]);
  await expect(notice(page).filter({ hasText: "wrong.json was not opened, and nothing has changed." }).locator("li")).toHaveCount(2);
  await expect(menuButton(page)).not.toContainText("copy");
  await page.getByRole("button", { name: "Close" }).click();
  await expect(notice(page).locator("li")).toHaveCount(0);
  await drop(page, [["a.json", starter], ["b.json", starter]]);
  await expect(notice(page).first()).toContainText("Drop one of them");
  await drop(page, [["tokens.json", starter]]);
  await expect(page.locator(".say")).toHaveText("tokens.json sets 29 of 29 names.");
});

test("two tabs: the other one takes the new tokens at once", async ({ page, context }) => {
  await page.goto("./app/?model=billing");
  await drop(page, [["a.json", accent("#111111")], ["mine.dsl", read("billing.dsl")]]);
  await expect(menuButton(page)).toContainText("mine");
  await page.locator(".thumb .open").first().click();
  const other = await context.newPage();
  await other.goto(page.url());
  expect(await styleOf(other, "--t-accent")).toBe("#111111");
  await drop(page, [["b.json", accent("#222222")]]);
  await expect.poll(() => styleOf(other, "--t-accent")).toBe("#222222");
});

test("with storage full the design is drawn, and the page says the file is not kept", async ({ page }) => {
  await page.goto("./app/?model=billing&screen=InvoicesPage");
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error("full"); }; });
  await drop(page, [["a.json", accent("#111111")]]);
  await expect.poll(() => styleOf(page, "--t-accent")).toBe("#111111");
  await expect(page.locator(".says")).toContainText("could not keep the tokens file");
});

test("a text that does not parse keeps the last design, faded", async ({ page }) => {
  await page.goto("./app/?model=billing&level=design&screen=InvoicesPage");
  await expect(design(page)).toBeVisible();
  await model(page).fill("system {");
  await expect(page.locator(".is-stale .gen--design")).toBeVisible();
});

test("a hostile model and tokens file put nothing of theirs on the page and send no request", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => { errors.push(d.message()); void d.dismiss(); });
  const bad = `<img src=//evil.example/x onerror=alert(1)></style><script>alert(2)</script>`;
  const text = `system Bad { }
actor Person { auth: session }
context Work {
  boundary Item(id)
  Person -> addItem(id: id, name: text) in Item(id)
    @trigger(type=ui, name="javascript:alert(3)", part="${bad}")
    @front.message(NAME_EMPTY="${bad}' onmouseover='alert(4)")
    --[name is empty]--> reject NAME_EMPTY
    --[default]--> [item-added { id, name }]
  readmodel Items(id: id) = [item-added*(id)] => { name: text }
    @query(returns=list)
    @trigger(type=ui, name="${bad}", part="list")
    @front.empty("${bad}")
}
`;
  await page.goto("./app/?model=billing&level=design");
  await expect(page.locator(".thumb")).not.toHaveCount(0);
  await page.waitForLoadState("networkidle");
  const sent: string[] = [];
  page.on("request", (r) => { if (!/^(data|blob|about):/.test(r.url())) sent.push(r.url()); });
  // Values with a closing tag, a url( or a declaration of their own are refused by name, and shown as text.
  const wrong = { color: { accent: { $value: "#fff;background:url(//evil.example/a)" }, text: { $value: "url(javascript:alert(5))" } }, font: { body: { $value: ["</style><script>alert(6)</script>"] } }, shadow: { card: { $value: "0 0 url(//evil.example/b)" } } };
  await drop(page, [["bad.dsl", text], [`${bad.replaceAll("/", ":")}.json`, JSON.stringify(wrong)]]);
  await expect(notice(page).locator("li")).toHaveCount(4);
  const clean = async () => {
    expect(await page.locator(".board :is(script, img, style, iframe), .says :is(script, img), .menu :is(script, img)").count()).toBe(0);
    expect(await page.locator(".board, .says, .cover").evaluateAll((all) => all.flatMap((el) => [...el.querySelectorAll("*")]).flatMap((el) => [...el.attributes]).filter((a) => /^on/i.test(a.name) || (["href", "src", "action"].includes(a.name) && !a.value.startsWith("?"))).map((a) => `${a.name}=${a.value}`))).toEqual([]);
  };
  await clean();
  // One that is accepted: its unknown names are markup, and its font is named like an address.
  await drop(page, [["ok.json", JSON.stringify({ color: { accent: { $value: "#00ff00" }, [bad]: { $value: "#000000" } }, font: { body: { $value: "url(evil.example)" } } })]]);
  await expect(page.locator(".say")).toContainText("sets 2 of 29 names, 1 not used");
  await expect(page.locator(".thumb")).toHaveCount(2);
  await clean();
  await page.locator(".thumb .open").first().click();
  for (const state of await page.locator(".bar .state").all()) { await state.click(); await clean(); }
  await design(page).locator(".g-links a").first().click();
  await clean();
  await expect(page).toHaveURL(/\/app\/\?model=/);
  await page.getByRole("button", { name: "Tokens file" }).click();
  await expect(page.locator("#tokens-menu")).toContainText("<img src=");
  await clean();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Design page" }).click();
  const whole = page.frameLocator("iframe.page");
  await expect(whole.locator("#top")).toBeVisible();
  expect(await whole.locator("script, img, iframe").count()).toBe(0);
  expect(await whole.locator("a").evaluateAll((all) => all.map((a) => a.getAttribute("href")!).filter((h) => !h.startsWith("#")))).toEqual([]);
  expect(errors).toEqual([]);
  expect(sent).toEqual([]);
});

test("after a move in the browser's history the address names the model that is open", async ({ page }) => {
  await page.goto("./app/?model=billing");
  await page.locator(".skip").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#stage")).toBeFocused();
  await pick(page, "tool-library");
  await expect(page).toHaveURL(/model=tool-library/);
  await page.goBack();
  await expect(page).toHaveURL(/model=tool-library/);
  await page.reload();
  await expect(menuButton(page)).toContainText("tool-library");
});

for (const at of ["billing", "tool-library", "twitter-ui"]) {
  test(`axe finds nothing serious in ${at}'s full design`, async ({ page }) => {
    await page.goto(`./app/?model=${at}&level=design`);
    for (const open of [false, true]) {
      if (open) await page.locator(".thumb .open").first().click();
      else await page.getByRole("button", { name: "Tokens file" }).click();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
      if (!open) await page.keyboard.press("Escape");
    }
  });
}
