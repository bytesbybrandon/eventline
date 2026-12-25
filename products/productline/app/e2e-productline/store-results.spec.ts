import { test, expect } from "@playwright/test";
import { billing, modelText, projectId, record, savedState, seed, stored, withArchitecture, MODEL_KEY } from "./helpers";

// Spec 071 FR-044 and data-model.md Notices: an outcome for every store result.
test("a create refused by full storage keeps the text in memory, says Not saved, and the next key saves it", async ({ page }) => {
  await page.goto("./");
  await page.evaluate(() => {
    const set = Storage.prototype.setItem;
    (window as unknown as { full: boolean }).full = true;
    Storage.prototype.setItem = function (k: string, v: string) {
      if ((window as unknown as { full: boolean }).full) throw new DOMException("full", "QuotaExceededError");
      return set.call(this, k, v);
    };
  });
  await modelText(page).fill("system One {}\n");
  // Spec 074 FR-017: the saved state says it, in place of spec 071's badge.
  await expect(savedState(page)).toHaveAttribute("data-state", "Not saved: storage full or blocked");
  await expect(page.getByTestId("notice-storage")).toBeVisible();
  await expect(modelText(page)).toHaveValue("system One {}\n");
  await expect(page).not.toHaveURL(/#project=/);

  await page.evaluate(() => ((window as unknown as { full: boolean }).full = false));
  await modelText(page).fill("system One {}\n// more\n");
  const id = await projectId(page);
  await expect(savedState(page)).not.toHaveAttribute("data-state", /^Not saved/);
  await expect.poll(async () => (await stored(page, id))?.text).toBe("system One {}\n// more\n");
});

test("full storage on a later write says Not saved and keeps working in memory", async ({ page }) => {
  await withArchitecture(page);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  await page.getByRole("radio", { name: "Microservices" }).click();
  // Spec 074 FR-017: the saved state says it, in place of spec 071's badge.
  await expect(savedState(page)).toHaveAttribute("data-state", "Not saved: storage full or blocked");
  await expect(page.getByTestId("notice-storage")).toBeVisible();
});

test("a project deleted in another tab offers to save what is on screen as a new project", async ({ context }) => {
  const a = await context.newPage();
  const id = await withArchitecture(a);
  const b = await context.newPage();
  await b.goto(`./#project=${id}`);
  await b.evaluate((key) => localStorage.removeItem(key), MODEL_KEY + id);
  await expect(a.getByTestId("notice-deleted")).toBeVisible();
  await a.getByRole("button", { name: "Save as a new project" }).click();
  const fresh = await projectId(a);
  expect(fresh).not.toBe(id);
  expect((await stored(a, fresh)).text).toBe(billing);
});

for (const [why, project, words] of [
  ["newer", { v: 2, architecture: { on: true, rev: 1, text: "arch 1\n" } }, "newer productline"],
  ["damaged", { v: 1, architecture: "not an object" }, "damaged"],
] as const) {
  test(`a ${why} project part opens the Model only, says why, and is discarded only when confirmed`, async ({ page }) => {
    await seed(page, [record("a", billing, { project })], "#project=a");
    await expect(modelText(page)).toHaveValue(billing);
    await expect(page.getByTestId("notice-unreadable")).toContainText(words);
    await expect(page.getByRole("button", { name: "Add Architecture" })).toHaveCount(0);
    await expect(page.locator("[data-node-id]")).toHaveCount(0);

    await page.getByRole("button", { name: "Discard the unreadable part" }).click();
    await page.getByRole("button", { name: "Cancel" }).click();
    expect((await stored(page, "a")).project).toEqual(project);
    await page.getByRole("button", { name: "Discard the unreadable part" }).click();
    await page.getByRole("button", { name: "Discard", exact: true }).click();
    await expect(page.getByRole("button", { name: "Add Architecture" })).toBeVisible();
    expect((await stored(page, "a")).project).toBeUndefined();
  });
}

test("a running practice attempt is not opened: a message and a new project", async ({ page }) => {
  await seed(page, [record("p", billing, { practice: { status: "running" } })], "#project=p");
  await expect(page.getByTestId("notice-practice")).toBeVisible();
  await expect(modelText(page)).toHaveValue("");
});

test("a finished practice attempt opens read-only and nothing is written", async ({ page }) => {
  const r = record("p", billing, { practice: { status: "finished" } });
  await seed(page, [r], "#project=p");
  await expect(page.getByTestId("notice-read-only")).toBeVisible();
  await expect(modelText(page)).toHaveAttribute("readonly", "");
  await expect(page.getByRole("button", { name: "Add Architecture" })).toHaveCount(0);
  expect(await stored(page, "p")).toEqual(r);
});

test("#project= naming nothing gives a message and a new project", async ({ page }) => {
  await seed(page, [], "#project=nothing-here");
  await expect(page.getByTestId("notice-practice")).toBeVisible();
  await expect(modelText(page)).toHaveValue("");
});
