import fs from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { SCENES, VIEWPORTS, type Scene, type Viewport } from "./visual/scenes";

// Pixel checks (spec 010 FR-018, SC-003). Each scene is compared twice: with Dyad's reference, with the content that may
// differ hidden in both builds, and with archline's own reference as a whole, which pins what was hidden. References are PNGs under e2e/visual/references:
// dyad/ from capture-dyad.mjs, archline/ from `node e2e/visual/run.mjs --update-snapshots=all --grep "^archline"`.

test.skip(process.env.PLAYWRIGHT_BROWSERS_PATH !== "/ms-playwright", "runs only in the pinned Playwright image");

/** Set when capture-dyad.mjs points the suite at Dyad's build to write its references. */
const DYAD = process.env.VISUAL_TARGET === "dyad";
const FAMILIES = ["IBM Plex Sans", "IBM Plex Mono", "Archivo"];
const FONTS = new URL("../public/fonts/", import.meta.url);
// The app's own @font-face rules, each url() made absolute on fonts.gstatic.com: a relative one would resolve against
// fonts.googleapis.com and fall back silently.
const FONT_CSS = [...fs.readFileSync(new URL("../src/styles/theme.css", import.meta.url), "utf8").matchAll(/@font-face\s*{[^}]*}/g)]
  .map((m) => m[0].replace(/url\("\/fonts\/([^"]+)"\)/g, 'url("https://fonts.gstatic.com/$1")'))
  .join("\n");
const CORS = { "access-control-allow-origin": "*" };

/** Answers Dyad's Google Fonts requests with the app's files, and returns the requests it could not answer. */
async function serveFonts(page: Page) {
  const unanswered: string[] = [];
  await page.route("https://fonts.googleapis.com/**", (route) =>
    route.fulfill({ status: 200, headers: CORS, contentType: "text/css; charset=utf-8", body: FONT_CSS }),
  );
  await page.route("https://fonts.gstatic.com/**", (route) => {
    const file = new URL(new URL(route.request().url()).pathname.split("/").pop()!, FONTS);
    if (!fs.existsSync(file)) {
      unanswered.push(route.request().url());
      return route.abort();
    }
    return route.fulfill({ status: 200, headers: CORS, contentType: "font/woff2", body: fs.readFileSync(file) });
  });
  return unanswered;
}

async function settle(page: Page, scene: Scene, viewport: Viewport) {
  const unanswered = DYAD ? await serveFonts(page) : [];
  await page.clock.setFixedTime(new Date("2026-12-24T12:00:00Z"));
  await scene.open(page, viewport);
  await page.mouse.move(0, 0);
  // Paused SVG animations keep the time they paused at, which varies; the moving dots of the drawings start from 0 in both builds.
  await page.evaluate(() => document.querySelectorAll("svg").forEach((svg) => svg.animationsPaused() && svg.setCurrentTime(0)));
  await expect(page.locator("[data-sonner-toast]")).toHaveCount(0, { timeout: 15_000 });
  // A browser loads a face only when the page uses it, and the workspace uses no Archivo.
  const missing = await page.evaluate(async (families) => {
    await Promise.all(families.map((f) => document.fonts.load(`16px "${f}"`)));
    await document.fonts.ready;
    const loaded = [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/"/g, ""));
    return families.filter((f) => !loaded.includes(f));
  }, FAMILIES);
  expect(missing, "font families without a loaded face").toEqual([]);
  expect(unanswered, "font requests left unanswered").toEqual([]);
}

// The same context in both builds; reduced motion also stops the moving dots and the landing opening.
test.use({ contextOptions: { reducedMotion: "reduce" }, deviceScaleFactor: 1, locale: "en-US", timezoneId: "UTC" });

for (const viewport of VIEWPORTS) {
  test.describe(viewport[0], () => {
    test.use({ viewport: { width: viewport[1], height: viewport[2] } });
    for (const scene of SCENES) {
      const file = `${scene.name}-${viewport[0]}.png`;
      test(`dyad: ${scene.name}`, async ({ page }) => {
        await settle(page, scene, viewport);
        const css = scene.masks
          .filter((m) => !m.viewport || m.viewport === viewport[0])
          .map((m) => `${m.selector} { ${(m.css ?? "visibility: hidden").split(";").map((d) => `${d.trim()} !important`).join("; ")}; }`)
          .join("\n");
        if (css) await page.addStyleTag({ content: css });
        await expect(page).toHaveScreenshot(["dyad", file], { fullPage: true });
      });
      test(`archline: ${scene.name}`, async ({ page }) => {
        test.skip(DYAD, "archline's references are made from archline's build");
        await settle(page, scene, viewport);
        await expect(page).toHaveScreenshot(["archline", file], { fullPage: true });
      });
    }
  });
}
