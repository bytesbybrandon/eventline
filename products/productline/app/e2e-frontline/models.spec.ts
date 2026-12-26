import fs from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";
import { menuButton, pick } from "./models";

// Spec 082: new, open, drop, name, download, keep and delete, with two tabs and with storage that is blocked or full.
const model = (page: Page) => page.getByTestId("model-text");
const name = (page: Page) => page.getByLabel("Name", { exact: true });
const notice = (page: Page) => page.locator(".kept");
const thumbs = (page: Page) => page.locator(".thumb");
const LIBRARY = fs.readFileSync(new URL("../src/examples/frontline/tool-library.dsl", import.meta.url), "utf8");
const file = (f: string, text: string | Buffer) => ({ name: f, mimeType: "text/plain", buffer: Buffer.from(text) });
const openFiles = async (page: Page, files: ReturnType<typeof file>[]) => {
  await menuButton(page).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Open a .dsl file" }).click();
  await (await chooser).setFiles(files);
};
/** The kept models' names, as the menu lists them. */
const kept = async (page: Page) => {
  await menuButton(page).click();
  const names = await page.locator("#models-menu .menu__delete").evaluateAll((all) => all.map((b) => b.getAttribute("aria-label")!.replace("Delete ", "")));
  await menuButton(page).click();
  return names;
};
const drop = (page: Page, on: string, files: [string, string][], type = "drop") =>
  page.locator(on).evaluate((el, [files, type]) => {
    const data = new DataTransfer();
    for (const [n, text] of files) data.items.add(new File([text], n));
    el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data }));
  }, [files, type] as const);
const fill = (page: Page) => page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error("full"); }; });

test("a new model starts from the starter, takes a name, and is there after a reload", async ({ page }) => {
  await page.goto("./app/");
  await expect(menuButton(page)).toContainText("tool-library");
  await pick(page, "New model");
  await expect(thumbs(page)).toHaveCount(1);
  await expect(page.locator("#cover-h")).toHaveText("2 gaps");
  await expect(name(page)).toBeFocused();
  await page.keyboard.type("Diary");
  await page.keyboard.press("Enter");
  await expect(menuButton(page)).toContainText("Diary");
  await model(page).press("Control+End");
  await page.keyboard.type("// mine");
  await page.locator(".thumb .open").first().click();
  await page.reload();
  await expect(page).toHaveTitle("Diary.dsl - frontline");
  await expect(model(page)).toHaveValue(/\/\/ mine$/);
  await expect(page).toHaveURL(/screen=NotesPage/);
  await page.goto("./app/");
  await expect(menuButton(page)).toContainText("Diary");
  await model(page).fill("");
  await expect(page.locator(".blank")).toContainText("This model is empty.");
  await expect(page.locator(".say")).toBeEmpty();
});

test("a file opens by the button or a drop anywhere, and downloads with the same text", async ({ page }) => {
  await page.goto("./app/");
  await openFiles(page, [file("rentals.dsl", LIBRARY)]);
  await expect(name(page)).toHaveValue("rentals");
  await expect(thumbs(page)).toHaveCount(8);
  await drop(page, ".stage", [["x.dsl", ""]], "dragover");
  await expect(page.locator(".dropping")).toBeVisible();
  await drop(page, "[data-testid=model-text]", [["broken.dsl", "nonsense here"], ["other.dsl", "system Other { }"]]);
  await expect(page.locator(".dropping")).toHaveCount(0);
  await expect(name(page)).toHaveValue("broken");
  await expect(model(page)).toHaveValue("nonsense here");
  await expect(page.locator(".say")).toContainText("parse failed");
  await expect(notice(page)).toHaveText("2 models were added.");
  expect((await kept(page)).sort()).toEqual(["broken", "other", "rentals"]);
  await openFiles(page, [file("bad.dsl", Buffer.from([0, 1, 2]))]);
  await expect(notice(page)).toHaveText("bad.dsl was not opened, because it is not text.");
  await expect(name(page)).toHaveValue("broken");
  await menuButton(page).click();
  await page.locator("#models-menu").getByRole("button", { name: /^rentals/ }).click();
  const saved = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  expect((await saved).suggestedFilename()).toBe("rentals.dsl");
  expect(fs.readFileSync(await (await saved).path(), "utf8")).toBe(LIBRARY);
});

test("dragged text is left to the editor", async ({ page }) => {
  await page.goto("./app/");
  const taken = await model(page).evaluate((el) => {
    const data = new DataTransfer();
    data.setData("text/plain", "words");
    return !el.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: data }));
  });
  expect(taken).toBe(false);
  await expect(page.locator(".dropping")).toHaveCount(0);
});

test("changing an example makes a copy, keeps the caret, and undoing it leaves nothing", async ({ page }) => {
  await page.goto("./app/?model=billing");
  await expect(name(page)).toHaveAttribute("readonly");
  const ships = await model(page).inputValue();
  await model(page).evaluate((t: HTMLTextAreaElement) => { t.focus(); t.setSelectionRange(3, 3); });
  await page.keyboard.type("ab");
  await expect(menuButton(page)).toContainText("billing copy");
  await expect(page).toHaveURL(/model=[0-9a-f-]{36}/);
  expect(await model(page).evaluate((t: HTMLTextAreaElement) => [document.activeElement === t, t.selectionStart])).toEqual([true, 5]);
  while ((await model(page).inputValue()) !== ships) await page.keyboard.press("Control+z");
  await expect(page).toHaveURL(/model=billing$/);
  await expect(name(page)).toHaveValue("billing");
  expect(await kept(page)).toEqual([]);

  await page.locator(".cover").getByRole("button", { name: /^Put it on InvoiceStatusScreen/ }).first().click();
  await expect(menuButton(page)).toContainText("billing copy");
  await page.locator(".did").getByRole("button", { name: "Undo" }).click();
  await expect(name(page)).toHaveValue("billing");
  await expect(model(page)).toHaveValue(ships);
  expect(await kept(page)).toEqual([]);
});

test("Delete is undone after another model opens, and the menu works by keyboard with no axe violation", async ({ page }) => {
  await page.goto("./app/?model=billing");
  await model(page).press("End");
  await page.keyboard.type(" ");
  await pick(page, "twitter-ui");
  await menuButton(page).focus();
  await page.keyboard.press("Enter");
  const { violations } = await new AxeBuilder({ page }).exclude("iframe").analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.locator("#models-menu")).toHaveCount(0);
  await expect(menuButton(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Delete billing copy" }).press("Enter");
  await expect(notice(page)).toContainText("Deleted billing copy.");
  await expect(notice(page).getByRole("button", { name: "Undo" })).toBeFocused();
  await pick(page, "tool-library");
  await notice(page).getByRole("button", { name: "Undo" }).click();
  await expect(notice(page)).toBeEmpty();
  await expect(menuButton(page)).toBeFocused();
  expect(await kept(page)).toEqual(["billing copy"]);
});

test("two tabs: one follows the other, and a clash keeps both texts", async ({ page, context }) => {
  await page.goto("./app/?model=billing");
  await model(page).fill("system A { }");
  const two = await context.newPage();
  await two.goto(page.url());
  await model(page).fill("system B { }");
  await expect(model(two)).toHaveValue("system B { }");
  // Both change it before either is saved.
  await Promise.all([model(page).fill("system Mine { }"), model(two).fill("system Theirs { }")]);
  const loser = (await expect(notice(page)).toContainText("Another tab changed").then(() => page, () => two));
  const text = await model(loser).inputValue();
  await notice(loser).getByRole("button", { name: "Keep mine" }).click();
  await expect(notice(loser)).toBeEmpty();
  await expect(model(loser)).toHaveValue(text);
  expect((await kept(loser)).sort()).toEqual(["billing copy", "billing copy (other tab)"]);

  const other = loser === page ? two : page;
  await expect(model(other)).toHaveValue(text);
  await other.locator(".models__button").click();
  await other.getByRole("button", { name: "Delete billing copy", exact: true }).click();
  await expect(notice(loser)).toContainText("Another tab deleted this model.");
  await notice(loser).getByRole("button", { name: "Save as a new model" }).click();
  await expect(notice(loser)).toBeEmpty();
  await expect(model(loser)).toHaveValue(text);
});

test("two tabs that save in the same instant: the overwritten text is still there and the page asks", async ({ page, context }) => {
  await page.goto("./app/?model=billing");
  await model(page).fill("system Mine { }");
  const id = new URL(page.url()).searchParams.get("model");
  const two = await context.newPage();
  await two.goto("./docs/");
  // What the other tab writes when it read the model before this tab saved: the same revision with another text.
  const clash = (text: string) => two.evaluate(([key, text]) => localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), text })), [`frontline.app.v1.model.${id}`, text]);
  await clash("system Theirs { }");
  await expect(notice(page)).toContainText("Another tab changed this model too.");
  // Typing goes on, and a reload is refused: the text stays until the person chooses, and the other one stays in storage.
  await model(page).press("End");
  await page.keyboard.type(" // more");
  const asked = page.waitForEvent("dialog");
  await page.evaluate(() => { setTimeout(() => location.reload()); });
  await (await asked).dismiss();
  await expect(model(page)).toHaveValue("system Mine { } // more");
  expect(await two.evaluate((key) => JSON.parse(localStorage.getItem(key)!).text, `frontline.app.v1.model.${id}`)).toBe("system Theirs { }");
  await notice(page).getByRole("button", { name: "Keep mine" }).click();
  await expect(notice(page)).toBeEmpty();
  expect((await kept(page)).sort()).toEqual(["billing copy", "billing copy (other tab)"]);
  await clash("system Again { }");
  await notice(page).getByRole("button", { name: "Load the other" }).click();
  await expect(model(page)).toHaveValue("system Again { }");
});

test("a text the browser can't keep says so, downloads, and asks before it is left", async ({ page }) => {
  await page.goto("./app/?model=billing");
  await fill(page);
  await model(page).fill("system Precious { }");
  await expect(notice(page)).toContainText("This browser could not keep this model.");
  const saved = page.waitForEvent("download");
  await notice(page).getByRole("button", { name: "Download" }).click();
  expect(fs.readFileSync(await (await saved).path(), "utf8")).toBe("system Precious { }");
  const asked: string[] = [];
  page.once("dialog", (d) => { asked.push(d.type()); void d.dismiss(); });
  await pick(page, "twitter-ui");
  await expect(model(page)).toHaveValue("system Precious { }");
  // The page's own links leave it without a beforeunload.
  for (const link of ["Docs", "frontline"]) {
    page.once("dialog", (d) => { asked.push(d.type()); void d.dismiss(); });
    await page.locator(".top").getByRole("link", { name: link, exact: true }).click();
    await expect(model(page)).toHaveValue("system Precious { }");
  }
  page.once("dialog", (d) => { asked.push(d.type()); void d.accept(); });
  await page.reload();
  expect(asked).toEqual(["confirm", "confirm", "confirm", "beforeunload"]);
});

test("with storage blocked the page works and says the model is not kept", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }));
  await page.goto("./app/?model=billing");
  await expect(thumbs(page)).toHaveCount(3);
  await model(page).press("End");
  await page.keyboard.type(" ");
  await expect(notice(page)).toContainText("could not keep this model");
});

test("an address of a model from another browser opens an example and says why", async ({ page }) => {
  await page.goto("./app/?model=01a2b064-ba7c-7e7f-9c71-c71a25dfa4f3");
  await expect(menuButton(page)).toContainText("tool-library");
  await expect(notice(page)).toContainText("This browser does not have that model.");
});

test("a change is kept when the visitor leaves at once", async ({ page }) => {
  await page.goto("./app/?model=billing");
  await model(page).fill("system One { }");
  await model(page).fill("system Two { }");
  await page.getByRole("link", { name: "Docs" }).click();
  await expect(page).toHaveTitle("frontline docs");
  await page.goto("./app/");
  await expect(model(page)).toHaveValue("system Two { }");
});

test("New and Delete move the focus in the same turn, so nothing typed next lands in the wrong box", async ({ page }) => {
  await page.goto("./app/?model=billing");
  const inTurn = (selector: string) => page.locator(selector).evaluate((b: HTMLElement) => {
    b.click();
    return document.activeElement!.id;
  });
  await menuButton(page).click();
  expect(await inTurn("#models-menu .btn--ink")).toBe("model-name");
  expect(await name(page).evaluate((i: HTMLInputElement) => i.value.slice(i.selectionStart!, i.selectionEnd!))).toBe("Notes");
  await page.keyboard.type("Diary");
  // The text is pressed right after New, before a frame is drawn.
  await menuButton(page).click();
  await page.evaluate(() => {
    document.querySelector<HTMLElement>("#models-menu .btn--ink")!.click();
    const text = document.querySelector<HTMLTextAreaElement>("[data-testid=model-text]")!;
    text.focus();
    text.setSelectionRange(text.value.length, text.value.length);
  });
  await page.keyboard.type("// first words");
  await expect(model(page)).toHaveValue(/\/\/ first words$/);
  await expect(name(page)).toHaveValue("Notes");
  await menuButton(page).click();
  expect(await inTurn("[aria-label=\"Delete Notes\"]")).toBe("undo-delete");
});

test("the Back button asks before it leaves a text that is not kept", async ({ page }) => {
  await page.goto("./docs/");
  await page.locator('a[href$="/app/"]').first().click();
  await expect(model(page)).toBeVisible();
  await fill(page);
  await model(page).fill("system Precious { }");
  const asked: string[] = [];
  // At once: the save that fails has not run yet. Each No stays on the page, more than once.
  for (let i = 0; i < 2; i++) {
    page.once("dialog", (d) => { asked.push(d.type()); void d.dismiss(); });
    await page.evaluate(() => history.back());
    await expect.poll(() => asked.length).toBe(i + 1);
    await expect(page).toHaveURL(/\/app\//);
    await expect(model(page)).toHaveValue("system Precious { }");
  }
  page.once("dialog", (d) => { asked.push(d.type()); void d.accept(); });
  await page.evaluate(() => history.back());
  await expect(page).toHaveTitle("frontline docs");
  expect(asked).toEqual(["confirm", "confirm", "confirm"]);
});

test("a kept text goes Back without a question", async ({ page }) => {
  await page.goto("./docs/");
  await page.locator('a[href$="/app/"]').first().click();
  await model(page).fill("system Kept { }");
  await page.evaluate(() => history.back());
  await expect(page).toHaveTitle("frontline docs");
  await page.goto("./app/");
  await expect(model(page)).toHaveValue("system Kept { }");
});

test("a paste over 400 kB is kept and not drawn", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("./app/?model=billing");
  await expect(thumbs(page)).toHaveCount(3);
  const big = `${LIBRARY}\n`.repeat(Math.ceil(988_000 / LIBRARY.length));
  await page.evaluate((t) => navigator.clipboard.writeText(t), big);
  await model(page).press("Control+a");
  const from = Date.now();
  await page.keyboard.press("Control+v");
  await expect(notice(page)).toContainText("larger than 400 kB");
  await expect(page.locator(".say")).toHaveText("The screens are from the last version that was drawn.");
  await page.keyboard.type("x");
  await expect(name(page)).not.toHaveAttribute("readonly");
  // Half a minute and more before; the browser's own insertion is most of what is left.
  expect(Date.now() - from).toBeLessThan(15_000);
  const saved = page.waitForEvent("download");
  await notice(page).getByRole("button", { name: "Download" }).click();
  expect(fs.readFileSync(await (await saved).path(), "utf8")).toBe(`${big}x`);
  await page.reload();
  await expect(notice(page)).toContainText("larger than 400 kB");
  await expect(page.locator(".bar")).toHaveText("No screens to show.");
  await expect(page.locator(".say")).toBeEmpty();
});

test("undoing a paste over 400 kB draws the model again", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("./app/?model=billing");
  await expect(thumbs(page)).toHaveCount(3);
  const ships = await model(page).inputValue();
  await page.evaluate((t) => navigator.clipboard.writeText(t), "x".repeat(400_001));
  await model(page).press("Control+a");
  await page.keyboard.press("Control+v");
  await expect(notice(page)).toContainText("larger than 400 kB");
  await expect(async () => {
    await page.keyboard.press("Control+z");
    expect(await model(page).inputValue()).toBe(ships);
  }).toPass();
  await expect(notice(page)).toBeEmpty();
  await expect(name(page)).toHaveValue("billing");
  await expect(thumbs(page)).toHaveCount(3);
});
