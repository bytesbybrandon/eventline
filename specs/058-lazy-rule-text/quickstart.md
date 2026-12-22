# Quickstart: Strip rule explanations from the site bundle

Prerequisites: the working copy with `node_modules` linked (no install), Node 22.

1. Build: `node products/eventline/scripts/build-site.js` from the repo root.
   Expected: no error.
2. Size: `node -e "console.log(require('zlib').gzipSync(require('fs').readFileSync('products/eventline/site/eventline.js')).length)"`.
   Expected: at most 62,500 and at least 8,000 under the same command on `main`.
3. Unchanged outside the site: `git diff --stat origin/main -- products/eventline/lib products/eventline/docs/RULES.md` and `node products/eventline/bin/eventline-axi rules --format json` on both.
   Expected: no `lib/` or `RULES.md` change; identical CLI output.
4. Tests: `npm test` from the root.
   Expected: all pass, including the stripped-field, sampled-text and freshness tests (see contracts/browser.md).
5. Browser: serve `products/eventline/site/`, open the landing page, read the playground's findings and follow one "why".
   Expected: findings as on `main`; the link opens the rule's docs section.
