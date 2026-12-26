import fs from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { billing, burstWritten, modelText, openProjects, projectId, record, rowNames, savedState, seed, stored, withArchitecture, INDEX_KEY, MODEL_KEY } from "./helpers";

const pages = JSON.parse(fs.readFileSync(new URL("../../../../pages.json", import.meta.url), "utf8"));

// Spec 074 User Story 1, FR-010 to FR-019, and its edge cases.
const three = [
  record("a", "system Alpha {}\n", { name: "Alpha", updatedAt: 1_700_000_000_000 }),
  record("b", "system Beta {}\n", { name: "Beta", updatedAt: 1_700_000_100_000 }),
  record("c", "system Gamma {}\n", { name: "Gamma", updatedAt: 1_700_000_200_000 }),
];
// An Open item's name goes on with the date, so it is matched from its start, and not as a copy's.
const item = (page: Page, name: string) =>
  page.getByTestId("projects-list").getByRole("menuitem", name.startsWith("Open ") ? { name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} (?!copy)`) } : { name, exact: true });
// What another tab's write leaves in storage, without the storage event this tab would get, so this tab finds it
// only when its own burst ends.
const otherTabWrites = (page: Page, id: string, text: string) =>
  page.evaluate(([key, t]) => {
    const r = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify({ ...r, text: t, rev: r.rev + 1 }));
  }, [MODEL_KEY + id, text]);
const fullStorage = (page: Page) =>
  page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });

test("the menu lists each project by name and date, newest first, marks the open one, and leaves the page when closed", async ({ page }) => {
  await seed(page, three, "#project=b");
  const list = await openProjects(page);
  await expect.poll(() => rowNames(page)).toEqual(["Gamma", "Beta", "Alpha"]);
  await expect(item(page, "Open Beta")).toHaveAttribute("aria-current", "true");
  await expect(list.getByRole("group", { name: "Alpha" })).toContainText(new Date(1_700_000_000_000).getFullYear().toString());
  await expect(item(page, "New project")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("projects-list")).toHaveCount(0);
  await expect(page.getByText("Alpha")).toHaveCount(0);
  await expect(page.getByText("Gamma")).toHaveCount(0);
  await expect(page.getByTestId("projects-menu")).toBeFocused();
});

test("picking a project ends the burst, opens it with focus in the editor; a conflict stops it", async ({ page }) => {
  await seed(page, three, "#project=a");
  await modelText(page).fill("system Alpha {}\n// typed\n");
  await openProjects(page);
  await item(page, "Open Gamma").click();
  await expect(modelText(page)).toHaveValue("system Gamma {}\n");
  await expect(modelText(page)).toBeFocused();
  expect((await stored(page, "a")).text).toBe("system Alpha {}\n// typed\n");

  // Another tab saves Gamma while this one types in it: picking Alpha ends in the conflict dialog.
  await modelText(page).fill("system Gamma {}\n// here\n");
  await otherTabWrites(page, "c", "system Gamma {}\n// there\n");
  // Leaving the editor for the menu already ends the burst, so the dialog comes before anything can be picked.
  await page.getByTestId("projects-menu").click();
  await expect(page.getByTestId("conflict-dialog")).toBeVisible();
  await expect(page).toHaveURL(/#project=c$/);
  await expect(modelText(page)).toHaveValue("system Gamma {}\n// here\n");
  await expect(savedState(page)).toHaveAttribute("data-state", "Not saved: changed in another tab");
});

test("New project opens an empty project with focus in the editor, as a draft", async ({ page }) => {
  await seed(page, three, "#project=a");
  await openProjects(page);
  await item(page, "New project").click();
  await expect(modelText(page)).toHaveValue("");
  await expect(modelText(page)).toBeFocused();
  await expect(savedState(page)).toHaveAttribute("data-state", "Draft");
  await expect(page).not.toHaveURL(/#project=/);
});

test("rename shows the new name in the menu and the header, eventline's store reads it, and edits keep it", async ({ page }) => {
  await seed(page, three, "#project=a");
  await openProjects(page);
  await item(page, "Rename Alpha").click();
  const field = page.getByRole("dialog").getByLabel("Name");
  await field.fill("");
  await expect(page.getByRole("button", { name: "Rename" })).toBeDisabled();
  await expect(field).toHaveAttribute("maxlength", "120");
  await field.fill("Billing v2");
  await page.getByRole("button", { name: "Rename" }).click();
  await expect(page.getByRole("banner").getByTestId("project-name")).toHaveText("Billing v2");
  await expect(page).toHaveTitle("Billing v2 - productline");
  expect((await stored(page, "a")).name).toBe("Billing v2");
  await modelText(page).fill("system Other {}\n");
  await burstWritten(page, "a", "system Other {}\n");
  expect((await stored(page, "a")).name).toBe("Billing v2");
  await openProjects(page);
  await expect(item(page, "Open Billing v2")).toBeVisible();
});

test("rename of a project that is not open, and a rename that fails, which keeps the old name and says why", async ({ page }) => {
  await seed(page, three, "#project=a");
  await openProjects(page);
  await item(page, "Rename Beta").click();
  await page.getByRole("dialog").getByLabel("Name").fill("Beta two");
  await page.getByRole("button", { name: "Rename" }).click();
  expect((await stored(page, "b")).name).toBe("Beta two");
  await fullStorage(page);
  await openProjects(page);
  await item(page, "Rename Gamma").click();
  await page.getByRole("dialog").getByLabel("Name").fill("Nope");
  await page.getByRole("button", { name: "Rename" }).click();
  await expect(page.getByText("Gamma was not renamed: browser storage is full or blocked.")).toBeVisible();
  expect((await stored(page, "c")).name).toBe("Gamma");
});

test("rename of the open project during a burst ends the burst first, then writes the name", async ({ page }) => {
  await seed(page, three, "#project=a");
  await modelText(page).fill("system Alpha {}\n// burst\n");
  await expect(savedState(page)).toHaveAttribute("data-state", "Saving");
  await openProjects(page);
  await item(page, "Rename Alpha").click();
  await page.getByRole("dialog").getByLabel("Name").fill("Named");
  await page.getByRole("button", { name: "Rename" }).click();
  await expect.poll(async () => stored(page, "a")).toMatchObject({ name: "Named", text: "system Alpha {}\n// burst\n" });
  await expect(savedState(page)).toHaveAttribute("data-state", "Saved");
});

test("duplicate lists a copy with every part, Architecture included, and the open project stays open", async ({ page }) => {
  const id = await withArchitecture(page);
  await page.getByRole("radio", { name: "Microservices" }).click();
  await expect.poll(async () => (await stored(page, id)).project.architecture.text).toMatch(/microservices/);
  await openProjects(page);
  await item(page, "Duplicate BillingPlatform").click();
  await expect(page).toHaveURL(new RegExp(`#project=${id}&side=architecture$`));
  await openProjects(page);
  await expect.poll(() => rowNames(page)).toContain("BillingPlatform copy");
  const copy = await page.evaluate((k) => {
    const ids: string[] = JSON.parse(localStorage.getItem(k)!);
    return ids.map((i) => JSON.parse(localStorage.getItem(`eventline.app.v1.model.${i}`)!)).find((r) => r.name.endsWith(" copy"));
  }, INDEX_KEY);
  const original = await stored(page, id);
  expect(copy.text).toBe(billing);
  expect(copy.project).toEqual(original.project);
});

test("a duplicate refused by full storage says why and changes nothing", async ({ page }) => {
  await seed(page, three, "#project=a");
  await fullStorage(page);
  await openProjects(page);
  await item(page, "Duplicate Beta").click();
  await expect(page.getByText("Beta was not duplicated: browser storage is full or blocked.")).toBeVisible();
  await openProjects(page);
  await expect.poll(() => rowNames(page)).toEqual(["Gamma", "Beta", "Alpha"]);
});

test("delete asks first, offers Undo for 10 seconds, and Undo brings every part back", async ({ page }) => {
  await seed(page, [...three, record("d", billing, { name: "Arch", updatedAt: 5, project: { v: 1, architecture: { on: true, rev: 1, text: "style monolith\n", positions: { x: { x: 1, y: 2 } } } } })], "#project=a");
  const before = await stored(page, "d");
  await openProjects(page);
  await item(page, "Delete Arch").click();
  await expect(page.getByRole("alertdialog")).toContainText("Delete Arch?");
  await page.getByRole("button", { name: "Delete" }).click();
  expect(await stored(page, "d")).toBeNull();
  await page.getByRole("button", { name: "Undo" }).click();
  expect(await stored(page, "d")).toEqual(before);
});

test("deleting the open project opens an empty one, and Undo reopens it with focus in the editor", async ({ page }) => {
  await seed(page, three, "#project=a");
  await openProjects(page);
  await item(page, "Delete Alpha").click();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(modelText(page)).toHaveValue("");
  await expect(savedState(page)).toHaveAttribute("data-state", "Draft");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(modelText(page)).toHaveValue("system Alpha {}\n");
  await expect(modelText(page)).toBeFocused();
  await expect(page).toHaveURL(/#project=a$/);
});

test("deleting the open project while its Architecture shows offers Undo too, which brings it back", async ({ page }) => {
  const id = await withArchitecture(page);
  await burstWritten(page, id, billing);
  const before = await stored(page, id);
  await openProjects(page);
  await page.getByTestId("projects-list").getByRole("menuitem", { name: /^Delete / }).first().click();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(modelText(page)).toHaveValue("");
  expect(await stored(page, id)).toBeNull();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect(await stored(page, id)).toEqual(before);
  await expect(modelText(page).first()).toHaveValue(billing);
});

test("deleting while a burst is under way that conflicts shows the dialog and deletes nothing", async ({ page }) => {
  await seed(page, three, "#project=a");
  await modelText(page).fill("system Alpha {}\n// here\n");
  await otherTabWrites(page, "a", "system Alpha {}\n// there\n");
  await page.getByTestId("projects-menu").click();
  await expect(page.getByTestId("conflict-dialog")).toBeVisible();
  await expect(item(page, "Delete Beta")).toHaveCount(0);
  expect(await stored(page, "b")).not.toBeNull();
});

test("an undo of a delete after storage filled up says it could not be restored", async ({ page }) => {
  await seed(page, three, "#project=a");
  await openProjects(page);
  await item(page, "Delete Beta").click();
  await page.getByRole("button", { name: "Delete" }).click();
  await fullStorage(page);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Beta was not restored: browser storage is full or blocked.")).toBeVisible();
});

test("a project deleted in another tab is gone the next time the menu opens", async ({ page, context }) => {
  await seed(page, three, "#project=a");
  const other = await context.newPage();
  await other.goto("./#project=a");
  await openProjects(other);
  await item(other, "Delete Gamma").click();
  await other.getByRole("button", { name: "Delete" }).click();
  await openProjects(page);
  await expect.poll(() => rowNames(page)).toEqual(["Beta", "Alpha"]);
});

test("the header names the project and its state, and the tab's title follows the name", async ({ page }) => {
  await page.goto("./");
  await expect(savedState(page)).toHaveAttribute("data-state", "Draft");
  await expect(page).toHaveTitle("Shop - productline");
  await modelText(page).fill(billing);
  const id = await projectId(page);
  await expect(savedState(page)).toHaveAttribute("data-state", "Saving");
  await burstWritten(page, id, billing);
  await expect(savedState(page)).toHaveAttribute("data-state", "Saved");
  await expect(page).toHaveTitle("BillingPlatform - productline");
  await expect(savedState(page)).toHaveText(/Saved/);
});

test("the saved state says when the project was deleted in another tab", async ({ page, context }) => {
  await seed(page, three, "#project=a");
  await page.evaluate(([mk, ik]) => {
    localStorage.removeItem(`${mk}a`);
    localStorage.setItem(ik, JSON.stringify(["b", "c"]));
  }, [MODEL_KEY, INDEX_KEY]);
  const other = await context.newPage();
  await other.goto("./#project=b");
  await modelText(other).fill("system Beta {}\n// poke\n");
  // This tab notices on its next write.
  await modelText(page).fill("system Alpha {}\n// mine\n");
  await page.getByRole("button", { name: "Format" }).focus();
  await expect(savedState(page)).toHaveAttribute("data-state", "Not saved: deleted in another tab");
});

test("practice attempts are marked: finished opens read-only, running links to eventline's app, Duplicate gives the model only", async ({ page }) => {
  await seed(page, [
    record("a", "system Alpha {}\n", { name: "Alpha", updatedAt: 30 }),
    record("f", "system Done {}\n", { name: "Done", updatedAt: 20, practice: { status: "finished" }, project: { v: 1, architecture: { on: true, rev: 1, text: "style monolith\n" } } }),
    record("r", "system Run {}\n", { name: "Run", updatedAt: 10, practice: { status: "paused" } }),
  ], "#project=a");
  const list = await openProjects(page);
  for (const name of ["Done", "Run"]) {
    await expect(list.getByRole("group", { name })).toContainText("Practice");
    await expect(item(page, `Rename ${name}`)).toHaveCount(0);
    await expect(item(page, `Delete ${name}`)).toHaveCount(0);
  }
  await expect(page.getByTestId("projects-list").getByRole("menuitem", { name: /^Open Run .* in eventline's app$/ })).toHaveAttribute("href", `${pages.root}app/#m=r`);
  await item(page, "Duplicate Done").click();
  const copy = await page.evaluate((k) => {
    const ids: string[] = JSON.parse(localStorage.getItem(k)!);
    return ids.map((i) => JSON.parse(localStorage.getItem(`eventline.app.v1.model.${i}`)!)).find((r) => r.name === "Done copy");
  }, INDEX_KEY);
  expect(copy).toMatchObject({ text: "system Done {}\n" });
  expect(copy.practice).toBeUndefined();
  expect(copy.project).toBeUndefined();
  await openProjects(page);
  await item(page, "Open Done").click();
  await expect(page.getByTestId("notice-read-only")).toBeVisible();
  await expect(modelText(page)).toHaveValue("system Done {}\n");
});
