# Quickstart: consistency guide

1. Run `for p in core workshop eventmodeling slicerm; do node bin/eventline-axi validate examples/swipe-right.dsl --profile $p; done`, and the same for `swipe-right-pair-stream.dsl` and `username.dsl`.
   Expected: no `error` or `warn` rows; an `accepted` `guard-outside-append` on the swipe file and `info` rows are fine.
2. Run `node bin/eventline-axi diagrams examples/swipe-right.dsl -o /tmp/boards`.
   Expected: the board notes `append #pair; retry 3` and `returns Match | swiped-right + position` on `swipeRight`, and `awaits swipeRight` on `Matches`.
3. Run `node docs-site/scripts/sync-docs.mjs` (or the docs-site sync script).
   Expected: `docs-site/src/content/docs/consistency.md` has each image pair right after its model and no `<!-- board:` left; six new SVGs under `docs-site/public/diagrams/`.
4. Run `UPDATE_GOLDENS=1 node --test test/guarantee.test.js`, then `git status test/fixtures/guarantee`.
   Expected: three new goldens and no changed ones.
5. Run `npm test`, and `git diff --stat origin/main -- lib site scripts/build-site.js`.
   Expected: all pass; the diff is empty.
