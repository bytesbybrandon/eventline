import { test, expect } from "@playwright/test";
import fs from "node:fs";
import { addArchitecture, billing, hideArchitecture, modelText, nodes, projectId, stored, withArchitecture } from "./helpers";

const pages = JSON.parse(fs.readFileSync(new URL("../../../../pages.json", import.meta.url), "utf8"));

for (const width of [1280, 390]) {
  test(`at ${width} px, Add Architecture draws the model beside the text box, and Hide brings the Model back alone`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("./");
    await modelText(page).fill(billing);
    await addArchitecture(page).click();

    // US1 scenario 2: the diagram with archline's default text, the text box still there in the Model tab.
    await expect(nodes(page).first()).toBeVisible();
    await expect(modelText(page)).toBeVisible();
    await expect(page.getByRole("tab", { name: "Model" })).toHaveAttribute("aria-selected", "true");
    const id = await projectId(page);
    const r = await stored(page, id);
    expect(r.project.architecture).toMatchObject({ on: true, rev: 1 });
    expect(r.project.architecture.text).toMatch(/^arch 1\n/);

    // Below 1024 px the panel is over the canvas; closing it shows the diagram.
    if (width < 1024) {
      await page.getByRole("button", { name: "Close Model and design" }).click();
      await expect(modelText(page)).toBeHidden();
      await page.getByRole("button", { name: "Show design panel" }).click();
      await expect(modelText(page)).toBeVisible();
    }

    // US1 scenario 3: Hide changes only `on`, and Add brings back the same part.
    const before = (await stored(page, id)).project.architecture;
    await hideArchitecture(page).click();
    await expect(addArchitecture(page)).toBeVisible();
    await expect(nodes(page)).toHaveCount(0);
    expect((await stored(page, id)).project.architecture).toEqual({ ...before, on: false });
    await addArchitecture(page).click();
    await expect(nodes(page).first()).toBeVisible();
    expect((await stored(page, id)).project.architecture).toEqual(before);
  });
}

test("FR-050: no Import model tab, no file, share, reset or docs items; the logo is productline's; the .arch docs are archline's", async ({ page }) => {
  await withArchitecture(page);
  await expect(page.getByRole("tab", { name: "Import model" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Share link" })).toHaveCount(0);
  await page.getByRole("button", { name: "Document menu" }).click();
  const menu = page.getByRole("menu");
  for (const item of ["Copy share link", "Export JSON", "Import JSON…", "Reset to baseline…", "Documentation"]) {
    await expect(menu.getByRole("menuitem", { name: item })).toHaveCount(0);
  }
  await expect(menu.getByRole("menuitem", { name: "Focus mode" })).toBeVisible();
  await page.keyboard.press("Escape");

  const home = page.getByRole("link", { name: "productline home" });
  await expect(home).toHaveAttribute("href", new URL(page.url()).pathname);

  await page.getByRole("tab", { name: "Arch" }).click();
  await page.getByTestId("arch-reference-open").click();
  const docs = page.getByRole("link", { name: /\.arch language docs/ });
  await expect(docs).toHaveAttribute("href", `${pages.archline}docs/arch-language`);
});
