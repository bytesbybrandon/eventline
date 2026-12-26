import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";
import { addArchitecture, billing, modelText, openProjects, record, seed, withArchitecture } from "./helpers";

// Spec 074 User Story 5, FR-054 and SC-005.
test("the Model alone has the projects menu, the editor, the status line, Format and Add Architecture, and nothing of Architecture", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("banner").getByTestId("projects-menu")).toBeVisible();
  await expect(modelText(page)).toBeVisible();
  await expect(page.getByTestId("model-status")).toBeAttached();
  await expect(page.getByRole("button", { name: "Format" })).toBeVisible();
  await expect(addArchitecture(page)).toBeVisible();
  await expect(page.locator("[data-node-id]")).toHaveCount(0);
  await expect(page.getByRole("tab", { name: /Arch|Trace/ })).toHaveCount(0);
  await expect(page.getByTestId("diagram")).toHaveCount(0);
});

test("with Architecture on, the editor, its status line and Format are the Model tab, open by default", async ({ page }) => {
  await withArchitecture(page);
  const panel = page.getByRole("tabpanel");
  await expect(page.getByRole("tab", { name: "Model" })).toHaveAttribute("aria-selected", "true");
  await expect(panel.getByTestId("model-text")).toBeVisible();
  await expect(panel.getByTestId("model-status")).toBeAttached();
  await expect(panel.getByRole("button", { name: "Format" })).toBeVisible();
  await expect(page.getByRole("banner").getByTestId("projects-menu")).toBeVisible();
  await expect(page.getByTestId("storage-warning")).toHaveCount(0);
});

for (const width of [320, 390, 768, 1024]) {
  for (const on of [false, true]) {
    test(`the header fits a ${width} px screen with ${on ? "Architecture on" : "the Model alone"}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await seed(page, [record("a", billing, { name: "A rather long project name for a phone" })], "#project=a");
      if (on) {
        await addArchitecture(page).click();
        await expect(page.locator("[data-node-id]").first()).toBeVisible();
      }
      const header = page.locator("header").first();
      const fit = await header.evaluate((el) => ({ scroll: el.scrollWidth, box: el.clientWidth, page: document.documentElement.scrollWidth - innerWidth }));
      expect(fit.scroll, "header scrollWidth").toBeLessThanOrEqual(fit.box);
      expect(fit.page, "page overflow").toBeLessThanOrEqual(0);
      for (const control of await header.locator("button:visible, a:visible").all()) {
        const box = (await control.boundingBox())!;
        expect(box.x + box.width, (await control.getAttribute("aria-label")) ?? "control").toBeLessThanOrEqual(width);
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(24);
      }
      // The saved state's whole words stay for screen readers when the screen shows the short one.
      await expect(page.getByTestId("saved-state")).toContainText("Saved");
    });
  }
}

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
async function serious(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").flatMap((v) => v.nodes.map((n) => `${v.id} at ${n.target.join(" ")}`));
}

test("axe finds nothing serious with the projects menu open", async ({ page }) => {
  await seed(page, [record("a", billing, { name: "Alpha" }), record("p", "system Done {}\n", { name: "Done", practice: { status: "finished" } })], "#project=a");
  await openProjects(page);
  expect(await serious(page)).toEqual([]);
});

test("axe finds nothing serious with the completion list open", async ({ page }) => {
  await page.goto("./");
  await modelText(page).fill("");
  await modelText(page).focus();
  await page.keyboard.type("sy");
  await expect(page.getByRole("listbox", { name: "Suggestions" })).toBeVisible();
  expect(await serious(page)).toEqual([]);
});
