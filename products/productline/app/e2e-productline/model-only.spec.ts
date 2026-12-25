import { test, expect } from "@playwright/test";
import { addArchitecture, billing, modelText, projectId, record, seed, storage, stored, MODEL_KEY } from "./helpers";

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
  await expect(page.getByTestId("project-name")).toHaveText("BillingPlatform");
});

test("the list shows the saved models, newest first, and no practice attempt, and picking one opens it", async ({ page }) => {
  await seed(page, [
    record("a", "system Alpha {}\n", { name: "Alpha", updatedAt: 10 }),
    record("b", "system Beta {}\n", { name: "Beta", updatedAt: 20 }),
    record("p1", "system Run {}\n", { name: "Running", practice: { status: "running" } }),
    record("p2", "system Done {}\n", { name: "Finished", practice: { status: "finished" } }),
  ]);
  const list = page.getByTestId("project-list").getByRole("button");
  await expect(list).toHaveText(["Beta", "Alpha"]);
  await expect(page.getByRole("button", { name: "New project" })).toBeVisible();

  await list.filter({ hasText: "Alpha" }).click();
  await expect(modelText(page)).toHaveValue("system Alpha {}\n");
  await expect(page).toHaveURL(/#project=a$/);
});

test("a model picked from the list and given Architecture stays readable by eventline's store", async ({ page }) => {
  await seed(page, [record("a", billing, { name: "Alpha" })]);
  await page.getByTestId("project-list").getByRole("button", { name: "Alpha" }).click();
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
