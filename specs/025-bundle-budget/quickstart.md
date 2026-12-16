# Quickstart: bundle budget

1. Run `npm ci`.
2. Run `node scripts/build-site.js`.
3. Run `node -e "const b=require('fs').readFileSync('site/eventline.js');console.log(b.length, require('zlib').gzipSync(b).length)"`.
   Expected: about 158,280 raw and at most 50,000 gzip.
4. Run `node scripts/build-site.js` again, then `git diff --stat -- site/eventline.js`.
   Expected: no output.
5. Run `head -c 80 site/eventline.js`.
   Expected: the line `/* eventline, bundled from lib/ by scripts/build-site.js. Do not edit. */`.
6. Run `git diff --stat main -- lib/ docs/RULES.md specs/constitution.md`.
   Expected: no output.
7. Run `npm test`.
   Expected: all pass, including the three-profile bundle comparison, the missing-terser test and the budget test.
8. Open `site/index.html` and `site/app/index.html` through a local server, load each example, switch profiles, and confirm findings, boards, line highlights and keyword completion work as on `main`.
