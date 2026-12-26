import { test, expect, type Page } from "@playwright/test";
import { createRequire } from "node:module";
import { addArchitecture, billing, blank, modelText, openProjects, record, seed } from "./helpers";

// Spec 074 User Stories 2 and 3, FR-020 to FR-042, and the ten behaviours of eventline's app-editor.test.js.
const editing = createRequire(import.meta.url)("../../../eventline/site/app/editing.js");
const list = (page: Page) => page.getByRole("listbox", { name: "Suggestions" });
const options = (page: Page) => list(page).getByRole("option");
const sel = (page: Page) =>
  modelText(page).evaluate((t: HTMLTextAreaElement) => ({ value: t.value, start: t.selectionStart, end: t.selectionEnd }));
const caretTo = (page: Page, start: number, end = start) =>
  modelText(page).evaluate((t: HTMLTextAreaElement, [s, e]) => t.setSelectionRange(s, e), [start, end]);
const parsed = (page: Page) => expect(page.getByTestId("model-status")).toHaveAttribute("data-kind", "ok");

async function withText(page: Page, text: string) {
  await blank(page);
  await modelText(page).fill(text);
  await modelText(page).focus();
  // A fill may open the list; End closes it without starting Escape then Tab.
  await page.keyboard.press("End");
  await caretTo(page, text.length);
}

test.describe("completion", () => {
  test("one letter opens at most 8 suggestions where a word can go, names first with their kind, and an empty word opens nothing", async ({ page }) => {
    await withText(page, billing);
    await parsed(page);
    await page.keyboard.type("\nC");
    await expect(list(page)).toBeVisible();
    expect(await options(page).count()).toBeLessThanOrEqual(8);
    await expect(options(page).first()).toContainText("Customer");
    await expect(options(page).first()).toContainText("actor");
    await page.keyboard.press("Backspace");
    await expect(list(page)).toBeHidden();
  });

  test("Ctrl+Space opens the list with nothing typed, and the arrows move and wrap the active option", async ({ page }) => {
    await withText(page, "system Shop {\n}\n");
    await page.keyboard.press("Control+Space");
    await expect(list(page)).toBeVisible();
    const n = await options(page).count();
    const active = () => modelText(page).getAttribute("aria-activedescendant");
    const id = await list(page).getAttribute("id");
    await expect.poll(active).toBeNull(); // none is chosen where the word may be a new name (spec 079 FR-031)
    await expect(options(page).first()).toHaveAttribute("aria-selected", "false");
    await page.keyboard.press("ArrowUp");
    await expect.poll(active).toBe(`${id}-${n - 1}`);
    await expect(options(page).nth(n - 1)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowDown");
    await expect.poll(active).toBe(`${id}-0`);
  });

  test("where the word may be a new name, Enter is a new line and Tab still takes the first option", async ({ page }) => {
    await withText(page, billing);
    await parsed(page);
    await page.keyboard.type("\nCustomer -> cancel(invoiceId)\n--[default]--> [\ninvoice");
    await expect(list(page)).toBeVisible();
    await expect(modelText(page)).not.toHaveAttribute("aria-activedescendant", /./);
    await page.keyboard.press("Enter");
    await expect(list(page)).toBeHidden();
    expect((await sel(page)).value).toMatch(/\n\s*invoice\n\s*\n?\s*\]$/);
    await withText(page, billing);
    await parsed(page);
    await page.keyboard.type("\nCustomer -> cancel(invoiceId)\n--[default]--> [\ninvoice");
    await page.keyboard.press("Tab");
    expect((await sel(page)).value).toMatch(/invoice-[a-z-]+\s*\]$/);
  });

  test("a new refusal that starts like another keeps its text on Enter", async ({ page }) => {
    await withText(page, "actor Member\n\nMember -> take(id)\n  --[id]--> reject TAKEN_BY_OTHER\n  --[default]--> [tool-taken { id }]\n");
    await parsed(page);
    await page.keyboard.type("Member -> hold(id)\n--[id]--> reject TAKEN");
    await expect(options(page)).toHaveText([/^TAKEN_BY_OTHER/]);
    await page.keyboard.press("Enter");
    await expect(list(page)).toBeHidden();
    expect((await sel(page)).value).toMatch(/reject TAKEN\n\s*$/);
  });

  test("names a parse brings while the caret waits are offered without another key", async ({ page }) => {
    await withText(page, "");
    await page.keyboard.insertText("actor Member\nboundary Loan(toolId)\n");
    await page.keyboard.type("Member -> take(toolId) in L");
    await expect(options(page)).toHaveText([/^Loan\(toolId\)/]);
  });

  test("after @ stand the annotations of the statement, and accepting one opens its words", async ({ page }) => {
    await withText(page, "actor Member\n");
    await page.keyboard.type("Member -> take(id) @");
    await expect(options(page).filter({ hasText: "position" })).toBeVisible();
    expect(await options(page).count()).toBeGreaterThan(8);
    await page.keyboard.type("spl");
    await page.keyboard.press("Tab");
    await expect(options(page)).toHaveText([/^refuse/, /^accept/]);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(list(page)).toBeHidden();
    expect((await sel(page)).value).toBe("actor Member\nMember -> take(id) @split(accept)");
  });

  test("the active option says what it is for, and it is every option's description", async ({ page }) => {
    await withText(page, "actor Member\n");
    await page.keyboard.type("Member -> take(id) @");
    await expect(options(page).first()).toHaveAccessibleDescription(/^The team keeps/);
    await expect(options(page).first()).toHaveAccessibleName("accept annotation");
    await expect(page.locator(".me-about:visible")).toHaveCount(1);
    await page.keyboard.type("acc");
    await page.keyboard.press("Tab");
    await page.keyboard.type("command-b");
    await expect(options(page)).toHaveText([/^command-boundary\s*rule\s*A command states no boundary/]);
  });

  test("frontline's annotations are offered, with the codes the command refuses with", async ({ page }) => {
    await withText(page, "actor Member\n\nMember -> take(id) \n  --[id]--> reject TAKEN\n  --[default]--> [tool-taken { id }]\n");
    const at = "actor Member\n\nMember -> take(id) ".length;
    await caretTo(page, at);
    await page.keyboard.type("@front.");
    await expect(options(page)).toHaveText([/^front\.message/, /^front\.aside/, /^front\.session/]);
    await page.keyboard.press("Tab");
    await expect(options(page)).toHaveText([/^TAKEN/]);
    await page.keyboard.press("Tab");
    await page.keyboard.type("Someone has it.");
    expect((await sel(page)).value).toContain('Member -> take(id) @front.message(TAKEN="Someone has it.")\n');
    // A read model's row opens a screen the model names.
    await withText(page, 'actor Member\nMember -> take(id) @trigger(type=ui, name="Desk")\n--[default]--> [taken { id }]\n');
    await page.keyboard.type("readmodel Tools(id) = [taken*(id)] => { id } @front.op");
    await page.keyboard.press("Tab");
    await expect(options(page)).toHaveText([/^Desk/]);
    await page.keyboard.press("Tab");
    expect((await sel(page)).value).toMatch(/@front\.opens\("Desk"\)$/);
  });

  for (const [when, last, shown] of [["asks for its list then", "", true], ["leaves the list closed after Escape", "Escape", false]] as const) {
    test(`typing before suggestions have loaded keeps every key, and ${when}`, async ({ page }) => {
      let release = () => {};
      const held = new Promise<void>((r) => (release = r));
      await page.route(/\/completion-[^/]*\.js$/, async (route) => {
        await held;
        await route.continue();
      });
      await page.goto("./");
      await modelText(page).fill("");
      await page.keyboard.type("actor Member\nboundary Loan(id)\nMember -> take(id) in L");
      if (last) await page.keyboard.press(last);
      await expect(list(page)).toBeHidden();
      expect((await sel(page)).value).toBe("actor Member\nboundary Loan(id)\nMember -> take(id) in L");
      const arrived = page.waitForResponse(/\/completion-[^/]*\.js$/);
      release();
      await arrived;
      if (shown) {
        await expect(options(page)).toHaveText([/^Loan\(id\)/]);
        await page.keyboard.press("Tab");
        expect((await sel(page)).value).toBe("actor Member\nboundary Loan(id)\nMember -> take(id) in Loan(id)");
      } else {
        await page.waitForTimeout(300);
        await expect(list(page)).toBeHidden();
      }
    });
  }

  test("when suggestions cannot load, the text still works, and the next focus tries again", async ({ page }) => {
    await page.route(/\/completion-[^/]*\.js$/, (route) => route.abort());
    await page.goto("./");
    await modelText(page).fill("");
    await page.keyboard.type("actor M");
    await expect(modelText(page)).toHaveValue("actor M");
    await expect(list(page)).toBeHidden();
    await expect(page.getByRole("alert")).toHaveText([]);
    await expect(page.getByText(/couldn't be loaded/)).toHaveCount(0);
    const search = page.getByRole("combobox", { name: "Find a name" });
    await expect(search).toBeVisible();
    await page.unroute(/\/completion-[^/]*\.js$/);
    await modelText(page).blur();
    await modelText(page).focus();
    await page.keyboard.press("Control+End");
    await page.keyboard.type("\nb");
    await expect(options(page)).toHaveText([/^boundary/]);
    // The drawing stood without that file; its search finds names now, with no reload.
    await modelText(page).fill("actor Member\nMember -> take(id)\n--[default]--> [taken { id }]\n");
    await search.fill("tak");
    await expect(page.getByRole("listbox", { name: "Names" }).getByRole("option")).toHaveText(["taken", "take"]);
  });

  test("a closing character typed while the list is open is there once", async ({ page }) => {
    const model = 'actor Member\nMember -> take(id) @position @slice("shop")\n--[default]--> [taken { id }]\n';
    for (const [typed, close, rest] of [
      ["Member -> hold(id)\n--[default]--> [taken @", "]", ""],
      ["Member -> hold(id)\n--[default]--> [taken { id }@", "]", ""],
      ["Member -> hold(id)\n--[default]--> [taken { i", "}", "]"],
      ["Member -> hold(id) @split(", ")", ""],
      ["readmodel V(id) = [taken*(id)] => { n: count(taken*(id)) } @awaits(", ")", ""],
      ['Member -> hold(id) @slice("', '"', ")"],
      ['Member -> hold(id) @trigger(type="', '"', ")"],
    ]) {
      await withText(page, model);
      await parsed(page);
      await page.keyboard.type(typed!);
      await expect(list(page)).toBeVisible();
      await page.keyboard.type(close!);
      expect((await sel(page)).value.slice(model.length).replace(/\n\s+/g, "\n")).toBe(typed! + close + rest);
    }
  });

  test("Enter inserts a chosen snippet with its caret, and Ctrl+Z takes the insertion back in one step", async ({ page }) => {
    await withText(page, "");
    await page.keyboard.type("act");
    await expect(options(page).first()).toContainText("actor");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    expect(await sel(page)).toEqual({ value: "actor  { auth: session }", start: 6, end: 6 });
    await page.keyboard.press("Control+z");
    expect((await sel(page)).value).toBe("act");
  });

  test("Tab and a click insert too, and other keys reach the text while the list is open", async ({ page }) => {
    await withText(page, "");
    await page.keyboard.type("bo");
    await page.keyboard.press("Tab");
    expect((await sel(page)).value).toBe("boundary (id)");
    await withText(page, "");
    await page.keyboard.type("re");
    await expect(list(page)).toBeVisible();
    await page.keyboard.press("Shift+Enter"); // a modified Enter is the text's
    expect((await sel(page)).value).toBe("re\n");
    await page.keyboard.type("co");
    await options(page).filter({ hasText: "context" }).click();
    expect((await sel(page)).value).toMatch(/^re\ncontext {2}\{\n\}/);
    await expect(modelText(page)).toBeFocused();
  });

  for (const [how, act] of [
    ["Escape", (p: Page) => p.keyboard.press("Escape")],
    ["an arrow", (p: Page) => p.keyboard.press("ArrowLeft")],
    ["End", (p: Page) => p.keyboard.press("End")],
    ["a click in the text", (p: Page) => modelText(p).click({ position: { x: 40, y: 10 } })],
    ["leaving the editor", (p: Page) => p.getByRole("button", { name: "Format" }).focus()],
  ] as const) {
    test(`${how} closes the list and leaves the text as it is`, async ({ page }) => {
      await withText(page, "");
      await page.keyboard.type("sy");
      await expect(list(page)).toBeVisible();
      await act(page);
      await expect(list(page)).toBeHidden();
      await expect(modelText(page)).toHaveAttribute("aria-expanded", "false");
      expect((await sel(page)).value).toBe("sy");
    });
  }

  test("after kind: one letter offers only the service kinds that start with it", async ({ page }) => {
    await withText(page, "system Shop {\n}\nservice Api { kind:  }\n");
    await caretTo(page, "system Shop {\n}\nservice Api { kind: ".length);
    await page.keyboard.type("w");
    await expect(list(page)).toBeVisible();
    for (const o of await options(page).all()) {
      await expect(o).toContainText("service kind");
      expect((await o.innerText()).startsWith("w")).toBe(true);
    }
  });

  test("names come from the last text that parsed, and are forgotten when another project opens", async ({ page }) => {
    await withText(page, billing);
    await parsed(page);
    await page.keyboard.type("\nCustomer -> \n");
    await expect(page.getByTestId("model-status")).toHaveAttribute("data-kind", "error");
    await page.keyboard.type("from [InvoiceS");
    await expect(options(page).filter({ hasText: "InvoiceStatus" })).toHaveCount(1);
    await (await openProjects(page)).getByRole("menuitem", { name: "New project" }).click();
    await expect(modelText(page)).toBeFocused();
    await page.keyboard.type("from [InvoiceS");
    await expect(options(page).filter({ hasText: "InvoiceStatus" })).toHaveCount(0);
  });

  // Spec 079 rows 1 to 4: the list holds what the caret's place takes.
  test("a boundary comes with its keys after in, and each list offers only its own kind", async ({ page }) => {
    await withText(page, billing);
    await parsed(page);
    await page.keyboard.type("\nCustomer -> cancel(invoiceId) in I");
    await expect(options(page)).toHaveCount(1);
    await expect(options(page).first()).toContainText("Invoice(invoiceId)");
    await expect(options(page).first()).toContainText("boundary, line");
    await page.keyboard.press("Enter");
    expect((await sel(page)).value).toMatch(/ in Invoice\(invoiceId\)$/);
    await page.keyboard.type("\nfrom [i");
    await expect(options(page).first()).toContainText("InvoiceStatus");
    for (const o of await options(page).all()) await expect(o).toContainText("read model");
    await page.keyboard.press("Escape");
    await page.keyboard.press("End");
    await page.keyboard.type("nvoiceStatus(invoiceId)");
    await page.keyboard.press("End");
    await page.keyboard.type("\n--[default]--> [invoice-opened { a");
    await expect(options(page).first()).toContainText("accountId");
    await expect(options(page).first()).toContainText("field of invoice-opened");
  });

  test("the editor is a labelled combobox that owns its listbox and says how to leave it", async ({ page }) => {
    await withText(page, "");
    const ta = modelText(page);
    await expect(ta).toHaveRole("combobox");
    await expect(ta).toHaveAccessibleName("eventline model");
    await expect(ta).toHaveAccessibleDescription(/Press Escape, then Tab, to leave the editor/);
    for (const [a, v] of [["spellcheck", "false"], ["autocomplete", "off"], ["autocapitalize", "off"], ["wrap", "off"]]) await expect(ta).toHaveAttribute(a, v);
    await expect(page.locator(`#${await ta.getAttribute("aria-controls")}`)).toHaveRole("listbox", { includeHidden: true } as never);
  });

  test("when the editor goes, as Add Architecture moves it, no list or outline is left and one key types one character", async ({ page }) => {
    await withText(page, billing);
    await page.keyboard.type("\nac");
    await expect(list(page)).toBeVisible();
    await expect(page.getByTestId("model-status")).toHaveAttribute("data-kind", "error");
    await addArchitecture(page).click();
    await expect(page.getByRole("button", { name: "Hide Architecture" })).toBeVisible();
    await expect(page.getByRole("listbox", { name: "Suggestions" })).toBeHidden();
    await expect(modelText(page)).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator(".model-editor")).toHaveCount(1);
    const before = (await sel(page)).value;
    await modelText(page).focus();
    await caretTo(page, before.length);
    await page.keyboard.type("x");
    expect((await sel(page)).value).toBe(`${before}x`);
  });

  test("composition closes the list and a composing key gets no help", async ({ page }) => {
    await withText(page, "");
    await page.keyboard.type("sy");
    await expect(list(page)).toBeVisible();
    await modelText(page).dispatchEvent("compositionstart");
    await expect(list(page)).toBeHidden();
    const handled = await modelText(page).evaluate((t) => !t.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true })));
    expect(handled).toBe(false);
  });
});

test.describe("editing help", () => {
  const cases: [string, string, number, number, string, (t: string, s: number, e: number) => unknown][] = [
    ["Enter after a brace", "context A {}", 11, 11, "Enter", (t, s, e) => editing.onEnter(t, s, e)],
    ["Enter on an indented line", "context A {\n  x\n}", 15, 15, "Enter", (t, s, e) => editing.onEnter(t, s, e)],
    ["Tab at a caret", "a", 1, 1, "Tab", (t, s, e) => editing.onTab(t, s, e, false)],
    ["Tab on a selection of lines", "a\nb\n", 0, 3, "Tab", (t, s, e) => editing.onTab(t, s, e, false)],
    ["Shift+Tab on indented lines", "  a\n  b\n", 0, 7, "Shift+Tab", (t, s, e) => editing.onTab(t, s, e, true)],
    ["an opening bracket", "x ", 2, 2, "(", (t, s, e) => editing.onType(t, s, e, "(")],
    ["a quote", "x ", 2, 2, '"', (t, s, e) => editing.onType(t, s, e, '"')],
    ["a closing bracket before its partner", "f()", 2, 2, ")", (t, s, e) => editing.onType(t, s, e, ")")],
    ["a bracket around a selection", "abc", 0, 3, "[", (t, s, e) => editing.onType(t, s, e, "[")],
    ["Backspace in an empty pair", "f()", 2, 2, "Backspace", (t, s, e) => editing.onBackspace(t, s, e)],
  ];
  for (const [what, text, s, e, key, expected] of cases) {
    test(`${what} acts as editing.js says, and Ctrl+Z undoes it in one step`, async ({ page }) => {
      await withText(page, text);
      await caretTo(page, s, e);
      const edit = expected(text, s, e) as { from: number; to: number; insert: string; selStart: number; selEnd: number };
      await page.keyboard.press(key);
      const after = text.slice(0, edit.from) + edit.insert + text.slice(edit.to);
      expect(await sel(page)).toEqual({ value: after, start: edit.selStart, end: edit.selEnd });
      // A step over the partner changes no text, so there is nothing to undo.
      if (after === text) return;
      await page.keyboard.press("Control+z");
      expect((await sel(page)).value).toBe(text);
    });
  }

  test("the bracket beside the caret and its partner are outlined, hidden from assistive technology", async ({ page }) => {
    await withText(page, "context A {\n}\n");
    await caretTo(page, 11);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowLeft");
    const boxes = page.locator(".me-match");
    await expect(boxes.nth(0)).toBeVisible();
    await expect(boxes.nth(1)).toBeVisible();
    for (const b of await boxes.all()) await expect(b).toHaveAttribute("aria-hidden", "true");
    await page.getByRole("button", { name: "Format" }).focus();
    await expect(boxes.nth(0)).toBeHidden();
  });

  test("Escape then Tab within 1.5 s leaves the editor, and a later Tab indents", async ({ page }) => {
    await withText(page, "a");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Tab");
    await expect(modelText(page)).not.toBeFocused();
    await modelText(page).focus();
    await page.waitForTimeout(1600);
    await page.keyboard.press("Tab");
    await expect(modelText(page)).toBeFocused();
    expect((await sel(page)).value).toBe("a  ");
  });

  test("no help acts with Ctrl, Alt or Meta, nor on read-only text, where Format is disabled", async ({ page }) => {
    await withText(page, "x ");
    await page.keyboard.press("Control+Enter");
    await page.keyboard.press("Alt+(");
    expect((await sel(page)).value).toBe("x ");
    await seed(page, [record("p", "system Done {}\n", { name: "Done", practice: { status: "finished" } })], "#project=p");
    await expect(page.getByTestId("notice-read-only")).toBeVisible();
    await modelText(page).focus();
    await page.keyboard.press("Control+Space");
    await page.keyboard.type("(");
    await expect(list(page)).toBeHidden();
    expect((await sel(page)).value).toBe("system Done {}\n");
    await expect(page.getByRole("button", { name: "Format" })).toBeDisabled();
  });
});
