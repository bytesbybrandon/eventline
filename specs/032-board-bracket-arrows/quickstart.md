# Quickstart: stop the route search of board arrows that cannot keep the bracket rule

1. Run `node scripts/bench.js` three times on main and three times on the branch, back to back, on the named machine, and the hidden-row timer (research R4) three times on each, interleaved.
   Expected: on the branch, `board ms` and `loop ms` under 250 on the `50x`, `50x+@link` and `50x+@board` rows every time, and no row, shown or hidden, above main's maximum by more than 5% or 0.5 ms, whichever is larger (SC-001).
2. Run the route-try counter (research R4) on the 50x model with unused read models shown, on main and on the branch.
   Expected: 36,047 on main, at most 2,000 on the branch (SC-002).
3. Run the comparison script (research R5) on main and on the branch.
   Expected: 0 differing outputs across direct renders, recorded test renders and the bundle path (SC-003).
4. Run `npm test`.
   Expected: all tests pass, including the new 2x case in `test/board-crossings.test.js`, with no existing assertion changed (SC-004).
5. Run `node scripts/build-site.js`, then `git status`.
   Expected: only `site/eventline.js` changes; state its exact gzip bytes against main's 50,607 (SC-005).
6. Run `node scripts/measure.js --all` and read the `lib/diagram/geometry.js` rows.
   Expected: `excessFloor` and `routeEdges` at CC 8 or under, with budget blocks that match.
