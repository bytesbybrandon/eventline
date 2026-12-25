import { test, expect } from "@playwright/test";
import { billing, burstWritten, modelText, nodeNamed, nodes, stored, withArchitecture } from "./helpers";

// Spec 071 US3 scenarios 1 and 2.
test("a reload within 2 s of the last key keeps the text, the box's place, the style and Architecture on", async ({ page }) => {
  const id = await withArchitecture(page);
  await page.getByRole("radio", { name: "Microservices" }).click();
  const box = nodeNamed(page, "InvoiceStatus");
  const key = await box.getAttribute("data-node-id");
  await box.focus();
  await box.press("ArrowRight");
  await expect.poll(async () => (await stored(page, id)).project.architecture.positions?.[key!]).toBeTruthy();
  const at = (await stored(page, id)).project.architecture.positions[key!];

  // The last key, then a reload before the 2 s burst ends: pagehide writes it.
  await modelText(page).fill(`${billing}\n// typed just now\n`);
  await page.reload();

  await expect(modelText(page)).toHaveValue(`${billing}\n// typed just now\n`);
  await expect(page.getByTestId("style-label")).toContainText("microservices");
  await expect(nodes(page).first()).toBeVisible();
  expect((await stored(page, id)).project.architecture.positions[key!]).toEqual(at);
  await expect(page.getByRole("button", { name: "Hide Architecture" })).toBeVisible();
});

test("a reload while the text does not parse shows the last good diagram, behind", async ({ page }) => {
  const id = await withArchitecture(page);
  // A burst on text that draws ends first, so the stored drawn text is the good one (research R15).
  await modelText(page).fill(`${billing}\n// good\n`);
  await burstWritten(page, id, `${billing}\n// good\n`);
  const count = await nodes(page).count();

  await modelText(page).fill(`${billing}\nactor Guest {`);
  await page.reload();
  await expect(modelText(page)).toHaveValue(`${billing}\nactor Guest {`);
  await expect(page.getByTestId("behind")).toContainText("Behind the model");
  await expect(nodes(page)).toHaveCount(count);
});
