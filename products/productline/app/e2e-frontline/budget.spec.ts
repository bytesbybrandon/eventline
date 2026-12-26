import fs from "node:fs";
import { test, expect } from "@playwright/test";

// The recorder walks the whole page after each change, which on a large model takes longer than the change.
test.use({ trace: "off" });

// PERFORMANCE-STANDARDS.md: from a keypress to the report and wireframe updating takes the 300 ms pause plus under 200 ms,
// read from the page's pl:key, pl:status and pl:painted marks on twitter-ui.dsl, the largest example.
const PAUSE = 300;
const BUDGET = 200;

test("an edit to twitter-ui.dsl updates the report and the wireframe within the pause plus 200 ms", async ({ page }) => {
  await page.goto("./app/?model=twitter-ui");
  await expect(page.locator(".thumb")).toHaveCount(3);
  const text = page.getByTestId("model-text");
  const took: number[] = [];
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => performance.clearMarks());
    await text.press("End");
    await text.press(i % 2 ? "Backspace" : "Space");
    // The editor marks pl:painted for its own highlight at once; the one after pl:status is the screens'.
    await page.waitForFunction(() => {
      const last = (name: string) => performance.getEntriesByName(name).at(-1)?.startTime ?? 0;
      return last("pl:status") > 0 && last("pl:painted") > last("pl:status");
    });
    took.push(await page.evaluate(() => {
      const at = (name: string) => performance.getEntriesByName(name).at(-1)!.startTime;
      return Math.max(at("pl:status"), at("pl:painted")) - at("pl:key");
    }));
  }
  const worst = Math.max(...took);
  test.info().annotations.push({ type: "keypress to painted (ms)", description: took.map((t) => t.toFixed(1)).join(", ") });
  console.log(`keypress to painted on twitter-ui.dsl: ${took.map((t) => t.toFixed(1)).join(", ")} ms`);
  expect(worst - PAUSE).toBeLessThan(BUDGET);
});

// Spec 081 FR-027: one action on a 10x model, from the press to the engine's new result drawn in the page: the tool library ten times
// with names of its own each time, and a read model on the first line whose suggested screen also takes a command on the last.
const ACTION = 300;
const LIBRARY = fs.readFileSync(new URL("../src/examples/frontline/tool-library.dsl", import.meta.url), "utf8");
function tenTimes(): string {
  const body = LIBRARY.slice(LIBRARY.indexOf("context "));
  const defined = [/\b(?:context|flow|boundary|readmodel)\s+(\w+)/g, /^\s*\w+ -> (\w+)\(/gm, /\b([a-z]+(?:-[a-z]+)+)\b/g, /name="(\w+)"/g];
  const names = [...new Set(defined.flatMap((re) => [...body.matchAll(re)].map((m) => m[1])))].sort((a, b) => b.length - a.length);
  const name = new RegExp(`(?<![\\w-])(${names.join("|")})(?![\\w-])`, "g");
  const copies = [..."abcdefghi"].map((c) => body.replace(name, (m) => (m.includes("-") ? `${m}-${c}` : m + c.toUpperCase())));
  const first = "context First {\n  readmodel Audits(auditId: id) = [audit-closed(auditId)] => {\n    auditId: id\n  }\n}\n";
  const last = "context Last {\n  boundary Audit(auditId)\n  Librarian -> closeAudit(auditId: id) in Audit(auditId)\n    --[default]--> [audit-closed { auditId }]\n}\n";
  return [LIBRARY.slice(0, LIBRARY.indexOf("context ")) + first + body, ...copies, last].join("\n");
}

test("an action on a 10x model takes less than 300 ms", async ({ page }) => {
  const ten = tenTimes();
  expect(ten.length).toBeGreaterThan(37_500);
  await page.goto("./app/?model=tool-library");
  await page.getByTestId("model-text").fill(ten);
  await expect(page.locator(".thumb .open").filter({ hasText: "AuditsScreen" })).toHaveCount(1);
  await expect(page.locator(".cover [aria-disabled=true]")).toHaveCount(0);
  const press = (label: string) => page.evaluate((name) => new Promise<number>((done) => {
    const button = [...document.querySelectorAll<HTMLElement>("li.gap button")].find((b) => b.textContent!.startsWith(name))!;
    const input = button.closest("form")?.querySelector("input");
    if (input) input.value = "Not this time.";
    performance.clearMarks();
    const start = performance.now();
    const look = () => {
      const [read, drawn] = ["pl:status", "pl:painted"].map((m) => performance.getEntriesByName(m).at(-1)?.startTime ?? 0);
      if (read && drawn > read) done(drawn - start);
      else setTimeout(look, 5);
    };
    button.click();
    look();
  }), label);
  const took: Record<string, number> = {};
  for (const label of ["Put it on AuditsScreen", "Put it on ReportDamageScreen", "No one reads it", "Save", "Remove the message"]) {
    const before = await page.getByTestId("model-text").inputValue();
    took[label] = Math.round(await press(label));
    await expect(page.locator(".did").getByRole("status")).toContainText(" now.");
    if (label === "Put it on AuditsScreen") {
      await expect(page.locator(".did").getByRole("status")).toContainText("Wrote 2 lines.");
      const after = await page.getByTestId("model-text").inputValue();
      await page.getByTestId("model-text").press("Control+z");
      await expect(page.getByTestId("model-text")).toHaveValue(before);
      await page.keyboard.press("Control+Shift+z");
      await expect(page.getByTestId("model-text")).toHaveValue(after);
      await expect(page.locator(".cover [aria-disabled=true]")).toHaveCount(0);
    }
  }
  console.log(`an action on a 10x model of ${ten.length} characters: ${JSON.stringify(took)} ms`);
  expect(Math.max(...Object.values(took))).toBeLessThan(ACTION);
});
