# Quickstart: app link and naming

Prerequisites: the copy's `node_modules` link to the shared install (it has Playwright); `docs-site/` dependencies installed with `npm ci` inside `docs-site/`.

1. Run `npm test`.
   Expected: all tests pass, including the new label assertions in `test/playground.test.js` and `test/docs-site.test.js`.
2. Run `node scripts/build-site.js`, then `git status --short site/` and `git diff --quiet origin/main -- site/eventline.js`.
   Expected: no change to generated files, and `site/eventline.js` identical to `main`.
3. Run the SC-002 search from the spec.
   Expected: it prints nothing.
4. Open `site/index.html` through a file URL in headless Playwright at 1280 by 800, 375 by 667 and 320 by 568.
   Expected: the top bar link to `app/` is visible without scrolling, on one line, inside the viewport, and `document.documentElement.scrollWidth` equals the viewport width.
5. Open `site/index.html#play=<base64url of a model>` and `site/app/index.html#play=<the same>`.
   Expected: both editors hold the model text.
6. In `docs-site/`, run `npm run build`; then stage and check as CI does: `npx playwright install chromium` if needed, `mkdir -p disclosure/pages`, `cp -r site/. disclosure/pages/`, `cp -r docs-site/dist disclosure/pages/docs`, `node scripts/a11y.js disclosure/pages`.
   Expected: the docs build succeeds and the check reports zero serious or critical violations; `docs-site/dist` shows "App" in the header and "Open in the app" under code blocks.
7. Run `grep -A2 '"node_modules/astro"' docs-site/package-lock.json`.
   Expected: version 7.4.7 or later, major 7.
