import { test, expect } from "@playwright/test";
import { billing, modelText, nodeNamed, nodes } from "./helpers";

// Spec 071 US4 scenario 3, FR-042, contracts/addresses-and-keys.md: productline never writes archline's keys.
const ARCHLINE = {
  "archline.document": JSON.stringify({ version: 1, arch: "arch 1\nstyle eda event-sourced monolith\n", source: null, positions: {}, history: [] }),
  "archline.document.rejected": "{\"kept\":true}",
  "archline.animate": "off",
  "archline.drawer.left": "30",
  "archline.drawer.right": "26",
};

test("archline's five keys are the same, byte for byte, after working in productline", async ({ page }) => {
  await page.goto("./");
  await page.evaluate((keys) => {
    localStorage.clear();
    for (const [k, v] of Object.entries(keys)) localStorage.setItem(k, v);
  }, ARCHLINE);
  await page.reload();

  await modelText(page).fill(billing);
  await page.getByRole("button", { name: "Add Architecture" }).click();
  await expect(nodes(page).first()).toBeVisible();
  await modelText(page).fill(`${billing}\n// typed\n`);
  const box = nodeNamed(page, "InvoiceStatus");
  await box.focus();
  await box.press("ArrowRight");
  await page.getByRole("radio", { name: "Microservices" }).click();
  await page.getByRole("switch", { name: "Animate" }).click();
  const handle = page.getByRole("separator", { name: "Resize Model and design" });
  await handle.focus();
  await handle.press("ArrowRight");
  await page.waitForTimeout(2500);

  const now = await page.evaluate((keys) => Object.fromEntries(Object.keys(keys).map((k) => [k, localStorage.getItem(k)])), ARCHLINE);
  expect(now).toEqual(ARCHLINE);
  const ui = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("productline.v1.ui.")).sort());
  expect(ui).toEqual(["productline.v1.ui.animate", "productline.v1.ui.drawer.left"]);
});
