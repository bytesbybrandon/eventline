# Quickstart: Load diagram kinds on demand

Prerequisites: the working copy with `node_modules` linked (no install), Node 22.

1. Build: `node products/eventline/scripts/build-site.js` (from the repo root) writes `site/eventline.js`, `site/diagrams.js` and `site/format.js`.
   Expected: no error.
2. Sizes: `node -e "for (const f of ['eventline','diagrams']) console.log(f, require('zlib').gzipSync(require('fs').readFileSync('products/eventline/site/'+f+'.js')).length)"`.
   Expected: at most 62,000 and 8,500.
3. Tests: `npm test` from the root.
   Expected: all pass, including the equivalence, module-list, budget and loader tests (see contracts/browser.md).
4. Bench: `node products/eventline/scripts/bench.js` on `main` and on the branch.
   Expected: every cell within noise.
5. Browser: serve the built site, open the landing page, edit on the board, then open the containers tab, turn links on, and block `diagrams.js` in a fresh page.
   Expected: no `diagrams.js` request until the tab or links; one request after; each tab draws; a blocked load shows the error in place of the diagram (spec FR-008).
