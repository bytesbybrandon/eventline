# Quickstart: bundle trim

1. Run `node scripts/build-site.js`.
2. Run `node scripts/bench.js`.
   Expected: `site/eventline.js` at about 186 kB raw and 50.1 kB gzip.
3. Run `grep -c "System diagrams inferred from a model" site/eventline.js`.
   Expected: `0`.
4. Run `grep -c "http://www.w3.org/2000/svg" site/eventline.js`.
   Expected: at least `1`.
5. Run `git diff --stat main -- lib/`.
   Expected: no output.
6. Run `npm test`.
   Expected: all pass, including `test/strip-comments.test.js` and the budget test in `test/site.test.js`.
7. Open `site/index.html` and `site/app/index.html` through a local server and confirm the playground and the app draw the example board.
