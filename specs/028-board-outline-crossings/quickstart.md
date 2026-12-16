# Quickstart: board within its P0 budget with many boundaries

1. Run `node scripts/bench.js` three times on main and three times on the branch, back to back, on the named machine.
   Expected: on the branch, `board ms` and `loop ms` under 250 on the `50x`, `50x+@link` and `50x+@board` rows every time, the 50x `deploy ms` at most 10 times the 10x one, 10x loop under 50 and 1x loop under 5.
2. Run the comparison script (research R5) on main and on the branch.
   Expected: 0 differing outputs across direct renders, recorded test renders and the bundle path.
3. Run `npm test`.
   Expected: all tests pass, `test/board-crossings.test.js` included, with no test changed.
4. Run `node scripts/build-site.js`, then `git status`.
   Expected: only `site/eventline.js` changes, and its gzip size grows by at most 300 bytes against main's 49,248.
5. Run `node scripts/measure.js lib/diagram/geometry.js lib/diagram/board.js`.
   Expected: no changed function above CC 8 where it was at or under 8 before.
