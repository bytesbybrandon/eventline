import { test, expect } from "@playwright/test";
import { billing, burstWritten, marks, modelText, nodeNamed, stored, undoButton, withArchitecture, openProjects } from "./helpers";

// Spec 071 US3 scenarios 3 to 5, FR-043, research R7. Two pages in one context share storage and its events.
test("the second tab follows typing in the first within 2.5 s of the last key, redrawing at once", async ({ context }) => {
  const a = await context.newPage();
  const id = await withArchitecture(a);
  const b = await context.newPage();
  await b.goto(`./#project=${id}&side=architecture`);
  await expect(nodeNamed(b, "InvoiceStatus")).toBeVisible();

  const typed = `${billing}\nactor Guest { auth: session }\n`;
  await modelText(a).fill(typed);
  await expect(modelText(b)).toHaveValue(typed, { timeout: 5000 });
  await expect(nodeNamed(b, "Guest")).toBeVisible();

  const key = (await marks(a)).filter((m) => m.name === "pl:key").at(-1)!.at;
  const drawn = (await marks(b)).find((m) => m.name === "pl:drawn" && m.at > key)!.at;
  console.log(`second tab: ${(drawn - key).toFixed(0)} ms from the last key in the first`);
  expect(drawn - key).toBeLessThan(2500);
});

test("a box moved in one tab moves in the other, and the other's undo list is kept", async ({ context }) => {
  const a = await context.newPage();
  const id = await withArchitecture(a);
  const b = await context.newPage();
  await b.goto(`./#project=${id}&side=architecture`);
  // A step on b's list first.
  await b.getByRole("radio", { name: "Microservices" }).click();
  await expect(undoButton(b)).toBeEnabled();
  await expect.poll(async () => (await stored(a, id)).project.architecture.text).toMatch(/microservices/);

  const box = nodeNamed(a, "InvoiceStatus");
  const key = await box.getAttribute("data-node-id");
  const before = await nodeNamed(b, "InvoiceStatus").locator("rect").first().getAttribute("x");
  await box.focus();
  await box.press("ArrowRight");
  await expect.poll(async () => (await stored(a, id)).project.architecture.positions?.[key!]).toBeTruthy();
  await expect.poll(() => nodeNamed(b, "InvoiceStatus").locator("rect").first().getAttribute("x")).not.toBe(before);
  await expect(undoButton(b)).toBeEnabled();
});

test("both tabs typing gives the dialog, with this tab's text kept on screen", async ({ context }) => {
  const a = await context.newPage();
  const id = await withArchitecture(a);
  const b = await context.newPage();
  await b.goto(`./#project=${id}&side=architecture`);
  await expect(modelText(b)).toHaveValue(billing);

  // a types first, so a saves first; b's save ends its burst when a's record arrives, and conflicts.
  await modelText(a).fill(`${billing}\n// from a\n`);
  await modelText(b).fill(`${billing}\n// from b\n`);
  await burstWritten(a, id, `${billing}\n// from a\n`);

  await expect(b.getByTestId("conflict-dialog")).toBeVisible();
  await expect(modelText(b)).toHaveValue(`${billing}\n// from b\n`);
  await b.getByRole("button", { name: "Keep this tab's version" }).click();
  await expect.poll(async () => (await stored(b, id)).text).toBe(`${billing}\n// from b\n`);
  // The other version is saved as a new project.
  await openProjects(b);
  await expect(b.getByTestId("project-row")).toHaveCount(2);
});

test("the undo list empties when the other tab changes the .arch text during a step and a burst", async ({ context }) => {
  const a = await context.newPage();
  const id = await withArchitecture(a);
  const b = await context.newPage();
  await b.goto(`./#project=${id}&side=architecture`);
  await expect(modelText(b)).toHaveValue(billing);

  // A step on a's list, then a burst under way in a.
  await a.getByRole("radio", { name: "Microservices" }).click();
  await expect.poll(async () => (await stored(a, id)).project.architecture.text).toMatch(/microservices/);
  await modelText(a).fill(`${billing}\n// a's burst\n`);

  // b has a's step, then changes the .arch text and saves.
  await expect(b.getByTestId("style-label")).toContainText("microservices");
  await b.getByRole("radio", { name: "Serverless" }).click();
  await expect.poll(async () => (await stored(b, id)).project.architecture.text).toMatch(/serverless/);

  await expect(a.getByTestId("style-label")).toContainText("serverless");
  await expect(undoButton(a)).toBeDisabled();
  expect((await stored(a, id)).text).toBe(`${billing}\n// a's burst\n`);
});
