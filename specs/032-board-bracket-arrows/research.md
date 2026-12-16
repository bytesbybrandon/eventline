# Research: stop the route search of board arrows that cannot keep the bracket rule

## R1: The floor

Decision: `excessFloor(grid, a, b)` in `lib/diagram/geometry.js`, with `lo` and `hi` the smaller and larger of the ends' columns:
for each bracket `h` that holds both ends (`inBracket`), look for a bracket `w` with `w.c0 > lo`, `w.c1 < hi`, `w.s0 <= h.s0` and `w.s1 >= h.s1`; return 2 at the first one found, else 0.
The test that `w` holds neither end is implied: `w`'s columns lie strictly between the ends' columns, so neither end is inside it.
Rationale (the proof that goes in the comment, FR-003):
- Each bracket adds at least 0 to the excess: with neither end or both ends inside, a route crosses its outline an even number of times; with exactly one end inside, an odd number, so at least the one allowed.
- A route is a connected polyline from `a`'s column to `b`'s, so its x passes every value between; at `x = 2·w.c0 + 1`, the centre of `w`'s first column, which lies inside `w`'s rectangle across, the route is at some height `y`.
- If `y` is inside `h`'s rectangle, it is inside `w`'s too, since `w` spans at least `h`'s slots (`w.y1 <= h.y1`, `w.y2 >= h.y2` in `rectOf`); then the route enters `w`, which holds neither end, so it crosses `w`'s outline at least twice.
- Otherwise the route is outside `h` there, while both ends are inside `h`, so it crosses `h`'s outline at least twice.
- Either way one bracket adds at least 2 to the excess, so every route's excess is at least 2.
- Route points never lie on an outline in index space (tracks sit at a gap's or channel's centre or 0.3 from it, outlines 0.15 from a box), so every entry into or exit from a rectangle is a crossing `outlineCrossings` counts.
Cost: one pass over the brackets to find each `h`, and for each `h` one pass over the brackets: O(B + h·B), where B = brackets and h = brackets that hold both ends; O(B²) at worst.
Measured: over every one of the 1,200 arrows of the 50x board (shown) 7.3 ms in all, and over all 1,000 with unused read models hidden 2.2 ms; `routeEdges` calls it for about 100 and 50 of them.
Alternatives considered:
- the exact minimum excess (a shortest-path search over the grid): rejected, far more code for no output change on any measured model;
- a floor that sums one 2 per walling bracket: rejected, the sum is not a valid bound (one leaving of `h` can avoid several walls), and the measured arrows need only 2;
- requiring only some column of `w` between the ends (the proof's real condition): rejected as wider than needed, since `w` could then hold an end and the test grows; the narrow test covers every measured rule-breaking arrow.

## R2: Stopping the search

Decision: in `routeEdges`, after `if (!excess) return best;`, compute the floor once per arrow (`floor` starts at -1, set on the first try that breaks the rule) and `return best` when `best.excess <= floor`.
Rationale: `best` keeps the first try with the least excess (strict `<`), and no try can go below the floor, so the first try whose excess equals the floor is the route today's full search returns.
An arrow whose floor is 0 never stops early through it, because `best.excess` is then above 0 and the existing `!excess` exit handles a route of 0.
An arrow whose first try keeps the rule returns before the floor is computed, so it pays nothing.
The trial kept every bench board SVG, shown and hidden, byte for byte the same (plan, Trial).
Alternatives considered: computing the floor for every arrow up front, rejected because most arrows keep the rule on their first try.

## R3: The 2x test model

Decision: `test/board-crossings.test.js` builds the 2x bench model itself, from `examples/twitter-pure.dsl` and the copy rule of `scripts/bench.js` (drop the system block; add `-x1` to hyphenated names and `X1` to called names; rename each boundary as a whole word), and checks, on its `boardGeometry` with unused read models shown: exactly one arrow breaks the rule, with excess 2, and `excessFloor` for it is 2.
With unused read models hidden it joins the existing loop, which already asserts no rule-breaking arrow.
Rationale: `scripts/bench.js` runs its bench on `require` and exports nothing, and the spec keeps it unchanged; the copy rule is four lines.
Alternatives considered: committing the 2x model as a fixture, rejected by FR-005; exporting the builder from `scripts/bench.js`, rejected to keep the bench unchanged.

## R4: Measuring SC-001 and SC-002

Decision: bench three runs on main and three on the branch, back to back (FR-007).
The rows with unused read models hidden are timed by a scratch script that runs `render(parse(text), 'eventmodel', 'svg', 'light', { showUnused: false })`, as the bench's board column does, five renders per 50x row and per smaller row, three runs interleaved between main and the branch.
Route tries (SC-002) are counted by a scratch script that replays `routeEdges`'s loop with a counter, on main and on the branch; nothing is added to `lib/`.
Rationale: the bench draws with unused read models shown only, and the hidden 50x rows vary by about 15% between single-render runs on this machine, so more renders per run are needed to read a 5% tolerance.
Alternatives considered: adding hidden rows to `scripts/bench.js`, rejected to keep the bench unchanged.

## R5: Byte-identity comparison (FR-004)

Decision: the #127 script (specs/028-board-outline-crossings, research R5), run once on main and once on the branch, with 2x and 3x added to its bench models: direct renders of every input in every kind, format, theme, `PROFILES` rule set, with unused read models shown and hidden, links off and on; the recording of every SVG drawn during `npm test` through the `NODE_OPTIONS=--require` hook; and the same renders through the built `site/eventline.js`.
Rationale: the floor changes only when an arrow's search stops, so any difference would show on the bench models, which are all in the inputs.
The new 2x test adds recorded renders on the branch only if it draws an SVG; it uses `boardGeometry` directly and draws none, so the recordings compare per test file as in #127.

## R6: Docs and audit rows

Decision: the `boardGeometry` bullet of `docs/ARCHITECTURE.md` gains one sentence after the bracket rule: when the outlines leave no route that keeps the rule, the arrow takes the first route that breaks it least.
The board and edit loop rows of `PERFORMANCE-STANDARDS.md` are re-measured with the date; their note citing #133 is reworded to what remains (the route search of an arrow whose first try breaks the rule but that has no walling pair still tries every channel and offset combination until one keeps the rule).
Rationale: FR-008 and FR-009; the remaining search is bounded by arrows that do find a rule-keeping route, which are measured, not proven, to be few.

## R7: Bundle and version

Decision: measure exact `zlib.gzipSync` bytes of `site/eventline.js` on main (50,607) and on the branch and state the delta in the PR; the expected growth is under 200 bytes.
No version bump; the release note goes in the PR body and the version is set at merge.
