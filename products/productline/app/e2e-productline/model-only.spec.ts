import { test, expect } from "@playwright/test";
import { addArchitecture, billing, modelText, openProjects, projectId, record, rowNames, seed, storage, stored, MODEL_KEY } from "./helpers";

// Spec 071 US1 scenario 1, FR-020, FR-021 and FR-024 (US5).
test("a new project shows the text box and Add Architecture, and nothing of Architecture", async ({ page }) => {
  await page.goto("./");
  await expect(modelText(page)).toBeVisible();
  await expect(addArchitecture(page)).toBeVisible();
  await expect(page.locator("[data-node-id]")).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Arch" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Hide Architecture" })).toHaveCount(0);
  await expect(page).not.toHaveURL(/#project=/);
  // Nothing is saved until the first key.
  expect(Object.keys(await storage(page)).filter((k) => k.startsWith(MODEL_KEY))).toEqual([]);
});

test("the first key saves the project and puts it in the address", async ({ page }) => {
  await page.goto("./");
  await modelText(page).fill(billing);
  const id = await projectId(page);
  expect((await stored(page, id)).id).toBe(id);
  await expect(page.getByRole("banner").getByTestId("project-name")).toHaveText("BillingPlatform");
});

// Spec 074 FR-010 and FR-012 changed this: the projects menu lists practice attempts too, marked.
test("the menu lists the saved models, newest first, practice attempts marked, and picking one opens it", async ({ page }) => {
  await seed(page, [
    record("a", "system Alpha {}\n", { name: "Alpha", updatedAt: 10 }),
    record("b", "system Beta {}\n", { name: "Beta", updatedAt: 20 }),
    record("p1", "system Run {}\n", { name: "Running", practice: { status: "running" } }),
    record("p2", "system Done {}\n", { name: "Finished", practice: { status: "finished" } }),
  ]);
  const list = await openProjects(page);
  await expect.poll(() => rowNames(page)).toEqual(["Beta", "Alpha", "Finished", "Running"]);
  await expect(list.getByRole("menuitem", { name: "New project" })).toBeVisible();
  await expect(list.getByRole("group", { name: "Finished" })).toContainText("Practice");

  await list.getByRole("menuitem", { name: /^Open Alpha (?!copy)/ }).click();
  await expect(modelText(page)).toHaveValue("system Alpha {}\n");
  await expect(page).toHaveURL(/#project=a$/);
});

test("a model picked from the list and given Architecture stays readable by eventline's store", async ({ page }) => {
  await seed(page, [record("a", billing, { name: "Alpha" })]);
  await (await openProjects(page)).getByRole("menuitem", { name: /^Open Alpha (?!copy)/ }).click();
  await addArchitecture(page).click();
  await expect(page.locator("[data-node-id]").first()).toBeVisible();
  const r = await stored(page, "a");
  // What eventline's store reads: id, name, text and rev, with project kept beside them.
  expect(r).toMatchObject({ id: "a", text: billing, name: "Alpha" });
  expect(r.project.architecture.on).toBe(true);
});

test("the last project opened comes back without an address", async ({ page }) => {
  await seed(page, [record("a", "system Alpha {}\n", { name: "Alpha" }), record("b", "system Beta {}\n", { name: "Beta" })], "#project=a");
  await expect(modelText(page)).toHaveValue("system Alpha {}\n");
  await page.goto("./");
  await expect(modelText(page)).toHaveValue("system Alpha {}\n");
});
