import { test, expect } from "@playwright/test";

// Spec 076 FR-024: link previews read the served HTML, which said "archline" until the app's code ran.
test("the served page is titled productline before any script runs", async ({ request }) => {
  expect(await (await request.get("./")).text()).toContain("<title>productline</title>");
});
