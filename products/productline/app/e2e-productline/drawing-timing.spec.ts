import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import { board, example, marks, modelText, record, seed } from "./helpers";

// Spec 078 SC-001, with the page's own marks: from a key to the first frame with the new drawing within 300 ms, the 140 ms
// pause included. editor-timing.spec.ts holds SC-002 on the same page, the drawing beside the text.
const models = {
  "twitter-pure.dsl": example("twitter-pure.dsl"),
  "model-30k.dsl": fs.readFileSync(new URL("./fixtures/model-30k.dsl", import.meta.url), "utf8"),
};

/** One key in the name of a new actor's command, and the time to the drawing that shows it. */
async function oneKey(page: Page) {
  const before = (await marks(page)).length;
  await page.keyboard.press("x");
  const all = async () => (await marks(page)).slice(before);
  await expect.poll(async () => (await all()).some((m) => m.name === "pl:board")).toBe(true);
  const [key, drawn] = ["pl:keydown", "pl:board"].map((name) => all().then((ms) => ms.find((m) => m.name === name)!.at));
  return (await drawn) - (await key);
}

for (const [name, text] of Object.entries(models)) {
  test(`on ${name}, a key is drawn within 300 ms`, async ({ page }) => {
    const line = "Guest -> askTiming";
    await seed(page, [record("a", `${line}(id)\n  --[default]--> [timing-asked { id }]\n${text}`)], "#project=a");
    // The larger one opens on its overview (User Story 5); SC-001 is about all of it.
    if (name === "model-30k.dsl") await page.getByTestId("context").selectOption("Everything");
    await expect(board(page)).toBeVisible();
    await modelText(page).evaluate((t: HTMLTextAreaElement, n) => {
      t.focus();
      t.setSelectionRange(n, n);
    }, line.length);
    await oneKey(page); // warm up
    const runs = [await oneKey(page), await oneKey(page), await oneKey(page)];
    console.log(`${name}: drawn ${runs.map((r) => r.toFixed(1))} ms`);
    expect([...runs].sort((a, b) => a - b)[1]).toBeLessThanOrEqual(300);
  });
}
