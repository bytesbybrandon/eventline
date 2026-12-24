import { test, expect, type Page } from "@playwright/test";

// Services are declared and written with their commands; no context, boundary or actor.
const TINDER = `system Tinder {}
service SwipeService { team: engagement }
service ProfileService { team: profile }
service MatchService { team: match }

SwipeService -> swipeRight(userId, targetId)
  on [right-swiped*(userId:targetId, targetId: userId) as theirSwipe]
  from [PotentialMatches(userId) as potentials]
  -[!!theirSwipe]-> [right-swiped { userId, targetId }, match-detected {}]
  -[default]-> [right-swiped { userId, targetId }]

SwipeService -> swipeLeft(userId, targetId)
  -[default]-> [left-swiped { userId, targetId }]

ProfileService -> updateProfileInterests(userId, interests)
  -[default]-> [profile-interests-updated { userId, interests, ...}]

policy PotentialMatchesNeedsCheck = profile-interests-updated { userId, interests }
  -> MatchService -> updatePotentialMatches(userId)

MatchService -> updatePotentialMatches(userId)
  -[default]-> [potential-matches-updated { userId, profiles }]

readmodel PotentialMatches(userId) = [
  potential-matches-updated*(userId),
  left-swiped*(userId),
  match-detected*(userId)]
  => { userId } @query(returns=list)

readmodel Matches(userId) = [match-detected*(userId)]
  => { userId } @query(returns=list)
`;

async function importTinder(page: Page) {
  await page.goto("./app");
  await page.getByRole("radio", { name: "Microservices" }).click();
  await page.getByRole("tab", { name: "Import model" }).click();
  await page.getByTestId("eventline-text").fill(TINDER);
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByTestId("source-name")).toHaveText("Tinder");
}

test("declared services own the commands they are written with", async ({ page }) => {
  await importTinder(page);
  const nodes = page.getByTestId("node-list");
  for (const name of ["SwipeService", "ProfileService", "MatchService"]) {
    await expect(nodes.getByRole("button", { name: new RegExp(`^${name} service`) })).toHaveCount(1);
    await expect(nodes.getByRole("button", { name: new RegExp(`^${name} Event Store`) })).toBeVisible();
  }
  await expect(nodes.getByRole("button", { name: /^Core / })).toHaveCount(0);
  // Event-driven split topologies always have one bus (spec 009 B1).
  await expect(nodes.getByRole("button")).toHaveCount(11);

  // MatchService reacts to the event itself, with no separate worker in between; it reads it from the bus (spec 009 B1, B2).
  await nodes.getByRole("button", { name: /^MatchService service/ }).click();
  await expect(page.getByTestId("node-details")).toContainText("Event Busprofile-interests-updated");
  await expect(page.getByTestId("node-details")).toContainText("PotentialMatchesNeedsCheck");

  // As functions, the event reaches the command the policy names.
  await page.getByRole("radio", { name: "Serverless" }).click();
  await nodes.getByRole("button", { name: /^updatePotentialMatches/ }).click();
  await expect(page.getByTestId("node-details")).toContainText("Event Busprofile-interests-updated");
});

test("each service is sized from the load of its own operations", async ({ page }) => {
  await importTinder(page);
  const nodes = page.getByTestId("node-list");
  await page.getByRole("tab", { name: "Load", exact: true }).click();

  // The first load writes a default for the rest.
  const left = page.getByRole("textbox", { name: "Load of swipeLeft" });
  await left.fill("100k rps");
  await left.press("Enter");
  await expect(page.getByLabel("Default load")).toHaveValue("20 rps");
  await expect(page.getByTestId("load-swipeLeft").getByTestId("load-source")).toHaveText("Own load");
  await expect(page.getByTestId("load-swipeRight").getByTestId("load-source")).toHaveText("Default");
  await expect(page.getByTestId("load-default-count")).toHaveText("5 of 6 operations use it.");

  const right = page.getByRole("textbox", { name: "Load of swipeRight" });
  await right.fill("10k rps");
  await right.press("Enter");
  // 110,000 / 700 = 158; the other services only have the default.
  await expect(nodes.getByRole("button", { name: /^SwipeService ×158/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^ProfileService service/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^API Gateway ×12/ })).toBeVisible();

  // A load that can't be read is explained and changes nothing.
  await right.fill("lots");
  await right.press("Enter");
  await expect(page.getByTestId("load-swipeRight").getByRole("alert")).toContainText("Write a load like");
  await expect(nodes.getByRole("button", { name: /^SwipeService ×158/ })).toBeVisible();

  // The sizes survive a reload.
  await page.reload();
  await expect(nodes.getByRole("button", { name: /^SwipeService ×158/ })).toBeVisible();
});

test("consistency decides where queues, caches and replicas go", async ({ page }) => {
  await importTinder(page);
  const nodes = page.getByTestId("node-list");
  await page.getByRole("tab", { name: "Arch" }).click();
  const text = page.getByTestId("arch-text");
  const base = await text.inputValue();
  const apply = async (lines: string) => {
    await text.fill(`${base}\n${lines}\n`);
    await page.getByTestId("arch-apply").click();
    await expect(page.getByTestId("arch-status")).toHaveText("Applied");
  };
  const problem = (t: string) => page.getByTestId("arch-diagnostic").filter({ hasText: t });

  // May lag: a queue takes the burst, replicas take the reads.
  await apply("default (20 rps)\nC: swipeLeft (7k rps, burst x3) -> <100ms ack p99 | PA/EL\nQ: PotentialMatches (30k rps) -> <?ms | PA/EL");
  await expect(nodes.getByRole("button", { name: /^SwipeService ×11–31/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^SwipeService Queue/ })).toBeVisible();
  await expect(nodes.getByRole("button", { name: /^PotentialMatches Replicas ×2/ })).toBeVisible();
  await expect(problem("a queue can deliver twice")).toBeVisible();
  await expect(problem("Sized from the default (20 rps)")).toContainText("swipeRight");

  // Must be the latest: neither is allowed, and the text says what that means.
  await apply("C: swipeLeft (7k rps, burst x3) -> <100ms commit p99 | PC/EC\nQ: PotentialMatches (30k rps) | PC/EC cache");
  await expect(nodes.getByRole("button", { name: /Queue/ })).toHaveCount(0);
  await expect(nodes.getByRole("button", { name: /Replicas|Cache/ })).toHaveCount(0);
  await expect(problem("its cache isn't drawn")).toBeVisible();

  // The right kind of line for each operation.
  await text.fill(`${base}\nQ: swipeLeft (7k rps)\n`);
  await expect(problem("swipeLeft is a command; write C: swipeLeft")).toBeVisible();
  await expect(page.getByTestId("arch-apply")).toBeDisabled();
});
