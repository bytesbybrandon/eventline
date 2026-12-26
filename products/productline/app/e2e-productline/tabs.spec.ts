import { fileURLToPath } from "node:url";
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { MODEL_KEY, billing, burstWritten, marks, modelText, nodeNamed, stored, undoButton, withArchitecture, openProjects } from "./helpers";

// Spec 071 US3 scenarios 3 to 5, FR-043, research R7. Two pages in one context share storage and its events.
test("the second tab follows typing in the first within 2.5 s of the last key, redrawing at once", async ({ context }) => {
  const a = await context.newPage();
  const id = await withArchitecture(a);
  const b = await context.newPage();
  await b.goto(`./#project=${id}&side=architecture`);
  await expect(nodeNamed(b, "InvoiceStatus")).toBeVisible();

  const typed = `${billing}\nactor Guest { auth: session }\n`;
  await modelText(a).fill(typed);
  await expect(modelText(b)).toHaveValue(typed, { timeout: 5000 });
  await expect(nodeNamed(b, "Guest")).toBeVisible();

  const key = (await marks(a)).filter((m) => m.name === "pl:key").at(-1)!.at;
  const drawn = (await marks(b)).find((m) => m.name === "pl:drawn" && m.at > key)!.at;
  console.log(`second tab: ${(drawn - key).toFixed(0)} ms from the last key in the first`);
  expect(drawn - key).toBeLessThan(2500);
});

test("a box moved in one tab moves in the other, and the other's undo list is kept", async ({ context }) => {
  const a = await context.newPage();
  const id = await withArchitecture(a);
  const b = await context.newPage();
  await b.goto(`./#project=${id}&side=architecture`);
  // A step on b's list first.
  await b.getByRole("radio", { name: "Microservices" }).click();
  await expect(undoButton(b)).toBeEnabled();
  await expect.poll(async () => (await stored(a, id)).project.architecture.text).toMatch(/microservices/);

  const box = nodeNamed(a, "InvoiceStatus");
  const key = await box.getAttribute("data-node-id");
  const before = await nodeNamed(b, "InvoiceStatus").locator("rect").first().getAttribute("x");
  await box.focus();
  await box.press("ArrowRight");
  await expect.poll(async () => (await stored(a, id)).project.architecture.positions?.[key!]).toBeTruthy();
  await expect.poll(() => nodeNamed(b, "InvoiceStatus").locator("rect").first().getAttribute("x")).not.toBe(before);
  await expect(undoButton(b)).toBeEnabled();
});

test("both tabs typing gives the dialog, with this tab's text kept on screen", async ({ context }) => {
  const a = await context.newPage();
  const id = await withArchitecture(a);
  const b = await context.newPage();
  await b.goto(`./#project=${id}&side=architecture`);
  await expect(modelText(b)).toHaveValue(billing);

  // a types first, so a saves first; b's save ends its burst when a's record arrives, and conflicts.
  await modelText(a).fill(`${billing}\n// from a\n`);
  await modelText(b).fill(`${billing}\n// from b\n`);
  await burstWritten(a, id, `${billing}\n// from a\n`);

  await expect(b.getByTestId("conflict-dialog")).toBeVisible();
  await expect(modelText(b)).toHaveValue(`${billing}\n// from b\n`);
  await b.getByRole("button", { name: "Keep this tab's version" }).click();
  await expect.poll(async () => (await stored(b, id)).text).toBe(`${billing}\n// from b\n`);
  // The other version is saved as a new project.
  await openProjects(b);
  await expect(b.getByTestId("project-row")).toHaveCount(2);
});

test("the undo list empties when the other tab changes the .arch text during a step and a burst", async ({ context }) => {
  const a = await context.newPage();
  const id = await withArchitecture(a);
  const b = await context.newPage();
  await b.goto(`./#project=${id}&side=architecture`);
  await expect(modelText(b)).toHaveValue(billing);

  // A step on a's list, then a burst under way in a.
  await a.getByRole("radio", { name: "Microservices" }).click();
  await expect.poll(async () => (await stored(a, id)).project.architecture.text).toMatch(/microservices/);
  await modelText(a).fill(`${billing}\n// a's burst\n`);

  // b has a's step, then changes the .arch text and saves.
  await expect(b.getByTestId("style-label")).toContainText("microservices");
  await b.getByRole("radio", { name: "Serverless" }).click();
  await expect.poll(async () => (await stored(b, id)).project.architecture.text).toMatch(/serverless/);

  await expect(a.getByTestId("style-label")).toContainText("serverless");
  await expect(undoButton(a)).toBeDisabled();
  expect((await stored(a, id)).text).toBe(`${billing}\n// a's burst\n`);
});

/** Another tab's save of the text it read before this tab saved: storage has no lock, so it has the same revision. */
async function clash(context: BrowserContext, id: string, text: string) {
  await context.route("**/blank.html", (route) => route.fulfill({ contentType: "text/html", body: "" }));
  const other = await context.newPage();
  await other.goto("./blank.html");
  await other.evaluate(([key, text]) => localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), text })), [MODEL_KEY + id, text]);
  await other.close();
}
/** Reloads and refuses to leave when the browser asks. */
async function stay(page: Page) {
  const asked = page.waitForEvent("dialog");
  await page.evaluate(() => { setTimeout(() => location.reload()); });
  const dialog = await asked;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.dismiss();
}

test("two tabs that save in the same instant: the overwritten text stays, and the dialog and a reload ask", async ({ context }) => {
  const a = await context.newPage();
  const id = await withArchitecture(a);
  const [mine, theirs] = [`${billing}\n// mine\n`, `${billing}\n// theirs\n`];
  await modelText(a).click();
  await modelText(a).fill(mine);
  await burstWritten(a, id, mine);
  await clash(context, id, theirs);
  await expect(a.getByTestId("conflict-dialog")).toBeVisible();
  await stay(a);
  await expect(modelText(a)).toHaveValue(mine);
  await a.getByRole("button", { name: "Keep this tab's version" }).click();
  await expect.poll(async () => (await stored(a, id)).text).toBe(mine);
  await openProjects(a);
  await expect(a.getByTestId("project-row")).toHaveCount(2);
  await a.keyboard.press("Escape");

  // Typing under way when the other save arrives.
  await modelText(a).fill(`${mine}// more\n`);
  await clash(context, id, theirs);
  await expect(a.getByTestId("conflict-dialog")).toBeVisible();
  await expect(modelText(a)).toHaveValue(`${mine}// more\n`);
  expect((await stored(a, id)).text).toBe(theirs);
});

// eventline's own app has no browser suite. It is plain files on the same storage, so its real page is opened here.
test("eventline's app: a text saved over in the same instant stays, also when typing goes on, and a reload asks", async ({ context }) => {
  const site = new URL("../../../eventline/site/", import.meta.url);
  await context.route("**/eventline-site/**", (route) => {
    const path = new URL(route.request().url()).pathname.split("/eventline-site/")[1];
    return route.fulfill({ path: fileURLToPath(new URL(path, site)) });
  });
  const a = await context.newPage();
  await a.goto("./eventline-site/app/index.html");
  const text = a.locator("textarea").first();
  await text.click();
  await text.fill("system Mine { }");
  const saved = () => a.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).map((x) => [x.slice(k.length), JSON.parse(localStorage.getItem(x)!).text]), MODEL_KEY);
  await expect.poll(async () => (await saved()).map(([, t]) => t)).toEqual(["system Mine { }"]);
  const id = (await saved())[0][0];
  await clash(context, id, "system Theirs { }");
  await expect(a.getByRole("button", { name: "Keep this one" })).toBeVisible();
  await text.fill("system Mine { } // more");
  await stay(a);
  await expect(text).toHaveValue("system Mine { } // more");
  expect((await stored(a, id)).text).toBe("system Theirs { }");
  await a.getByRole("button", { name: "Keep this one" }).click();
  await expect.poll(async () => (await saved()).map(([, t]) => t).sort()).toEqual(["system Mine { } // more", "system Theirs { }"]);
});
