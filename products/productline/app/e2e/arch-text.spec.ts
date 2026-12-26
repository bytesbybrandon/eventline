import { test, expect } from "@playwright/test";

test("the architecture text and the style toggles edit each other", async ({ page }) => {
  await page.goto("./app");
  await page.getByRole("tab", { name: "Arch" }).click();
  const text = page.getByTestId("arch-text");
  await expect(text).toHaveValue(/style eda event-sourced monolith/);

  // A header toggle rewrites the style line.
  await page.getByRole("radio", { name: "Microservices" }).click();
  await expect(text).toHaveValue(/style eda event-sourced microservices/);

  // Applied text sets the toggles.
  await text.fill((await text.inputValue()).replace("style eda event-sourced microservices", "style request-response state monolith"));
  await expect(page.getByTestId("arch-status")).toHaveText("Not applied");
  await page.getByTestId("arch-apply").click();
  await expect(page.getByTestId("style-label")).toHaveText("Request-response, state-stored, monolith");
  await expect(page.getByRole("radio", { name: "State-stored" })).toHaveAttribute("data-selected", "true");
  await expect(page.getByTestId("arch-status")).toHaveText("Applied");

  // A statement archline doesn't know is reported with its line, and the text can't be applied.
  await text.fill(`${await text.inputValue()}stile eda\n`);
  await expect(page.getByTestId("arch-diagnostic").first()).toContainText('"stile" is not an archline statement');
  await expect(page.getByTestId("arch-apply")).toBeDisabled();
});

test("the Statements flyout adds a line to the text", async ({ page }) => {
  await page.goto("./app");
  await page.getByRole("tab", { name: "Arch" }).click();
  await page.getByTestId("arch-reference-open").click();
  const flyout = page.getByTestId("arch-reference");
  await expect(flyout.getByRole("heading", { name: "Statements" })).toBeVisible();

  await flyout.getByLabel("Filter statements").fill("zones");
  await expect(flyout.getByTestId("arch-reference-add")).toHaveCount(1);
  await flyout.getByRole("button", { name: "Add zones 3" }).click();

  await expect(flyout).toBeHidden();
  const text = page.getByTestId("arch-text");
  await expect(text).toBeFocused();
  await expect(text).toHaveValue(/\nzones 3\n$/);
  await expect(page.getByTestId("arch-status")).toHaveText("Not applied");
});

test("the left drawer can be made wider, and keeps its width", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("./app");
  const drawer = page.getByRole("complementary", { name: "Model and design" });
  const narrow = (await drawer.boundingBox())!.width;

  const handle = page.getByRole("separator", { name: "Resize Model and design" });
  await handle.focus();
  await handle.press("ArrowRight");
  await handle.press("ArrowRight");
  await expect.poll(async () => (await drawer.boundingBox())!.width).toBeGreaterThan(narrow + 50);

  await page.reload();
  await expect.poll(async () => (await drawer.boundingBox())!.width).toBeGreaterThan(narrow + 50);

  // Double-click goes back to the default width.
  await page.getByRole("separator", { name: "Resize Model and design" }).dblclick();
  await expect.poll(async () => (await drawer.boundingBox())!.width).toBeCloseTo(narrow, 0);
});

test("units and fixed counts written as text shape the microservices", async ({ page }) => {
  await page.goto("./app");
  const nodes = page.getByTestId("node-list");
  await page.getByRole("radio", { name: "Microservices" }).click();
  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByRole("button", { name: "Load" }).click();
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByTestId("source-name")).toHaveText("twitter-pure");

  await page.getByRole("tab", { name: "Arch" }).click();
  const text = page.getByTestId("arch-text");
  await text.fill(`${await text.inputValue()}\nunit Social { services: TweetFeed, UserTimeline }\nscale Social fixed 2\n`);
  await page.getByTestId("arch-apply").click();
  // A unit keeps each member's box and store, and its scale line applies to each member (spec 009 B3).
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service ×2/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^UserTimeline Service ×2/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^Social Service/ })).toHaveCount(0);

  // A name the model doesn't have is a warning in every module, so the text can still be applied.
  const applied = await text.inputValue();
  await text.fill(`${applied}group Pair { services: UserFollows, Ghost1 }\nscale Ghost2 fixed 2\nprimary Ghost3 { replicas: 1 }\ncache Ghost4 redis\nC: ghost5 (1k rps)\n`);
  for (const name of ["Ghost1", "Ghost2", "Ghost3", "Ghost4", "ghost5"]) {
    await expect(page.locator('[data-testid="arch-diagnostic"][data-severity="warn"]').filter({ hasText: `${name} is n` })).toHaveCount(1);
  }
  await expect(page.locator('[data-testid="arch-diagnostic"][data-severity="error"]')).toHaveCount(0);
  await expect(page.getByTestId("arch-apply")).toBeEnabled();
  await text.fill(applied);

  // The text is saved with the document.
  await page.reload();
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service ×2/ })).toBeVisible();

  // The Services tab edits the same text: ungrouping removes the unit and its scale line.
  await page.getByRole("tab", { name: "Services" }).click();
  await page.getByRole("button", { name: "Ungroup Social" }).click();
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^TweetFeed Service ×2/ })).toHaveCount(0);
  await page.getByRole("tab", { name: "Arch" }).click();
  await expect(page.getByTestId("arch-text")).not.toHaveValue(/unit Social|scale Social/);
});

test("the text boxes fill the panel and grow with the window", async ({ page }) => {
  await page.goto("./app");
  for (const [tab, id] of [["Import model", "eventline-text"], ["Arch", "arch-text"]]) {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.getByRole("tab", { name: tab }).click();
    // One panel is shown, and the last thing in it ends at the panel's own margin.
    await expect(page.locator("aside").first().getByRole("tabpanel")).toHaveCount(1);
    const room = () => page.getByTestId(id).evaluate((e) => {
      const panel = e.closest("[role=tabpanel]")!;
      return Math.round(panel.parentElement!.getBoundingClientRect().bottom - panel.lastElementChild!.lastElementChild!.getBoundingClientRect().bottom);
    });
    const height = () => page.getByTestId(id).evaluate((e) => (e as HTMLElement).offsetHeight);
    expect(await room()).toBe(16);
    const before = await height();
    await page.setViewportSize({ width: 1280, height: 1100 });
    await expect.poll(height).toBe(before + 200);
    expect(await room()).toBe(16);
  }
});
