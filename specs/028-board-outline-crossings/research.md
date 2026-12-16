# Research: board within its P0 budget with many boundaries

## R1: Where the time goes

Decision: three steps, all in scope (spec, Measured cause and Clarifications).
Rationale: a CPU profile of three 50x board renders on main puts about 2,600 ms of self time in `outlineCrossings`, about 380 ms in `blockers` and about 200 ms in `g.insert` with its key sort.
36,047 routing tries score all 150 brackets; 34,496 of them belong to the 49 arrows (with unused read models shown) that cannot meet the bracket rule and so try every channel and offset combination.
Alternatives considered: fixing routing alone, rejected because the trial left the 50x loop at 334 to 372 ms.

## R2: Routing

Decision: in `bracketExcess`, compute the route's horizontal extent `[xl, xh]` once, and count `outlineCrossings` only for a bracket whose rectangle satisfies `r.x2 > xl && r.x1 < xh`; subtract one for every bracket that holds exactly one end, as today.
`gridOf` stores each bracket's rectangle (`rectOf`) once on the bracket.
`outlineCrossings` reads points by index, with no `between` closure and no destructuring per segment.
Rationale: a bracket outside that extent adds 0 crossings.
A vertical segment at x counts only when `r.x1 < x < r.x2`, and x lies in `[xl, xh]`, so `r.x1 < xh` and `r.x2 > xl`.
A horizontal segment counts only when `r.x1` or `r.x2` lies strictly between its ends, which are in `[xl, xh]`, so the same holds.
The excess is a sum of integers, so skipping zero terms and reordering cannot change it; every try gets the same excess as today, so ties keep today's winner (spec, Edge Cases).
The trial cut routing from about 980 ms to about 30 to 60 ms per 50x render.
Alternatives considered:
- also filtering by vertical extent: rejected, because channel routes span most lane rows and the trial showed no gain;
- pruning the search for arrows that cannot meet the rule: rejected, because it risks a different tie winner and the owner chose no ratio cap (spec, Clarifications).

## R3: Label placement

Decision: `placeLabels` builds an obstacle set with `obstacles(rects, segs)`, which keeps today's `rects` and `segs` arrays plus, for each, a `Map` from 64 px band number to the indices of the items whose vertical extent reaches that band (segments widened by 0.7 px, as `blockers` tests them).
`obs.add(rect)` replaces `obs.rects.push(rect)` in `placeText` and `placeLabels`.
`blockers` collects the indices from the bands `[y0, y1]` touches, sorts them ascending, applies today's test to each, rectangles first and then segments, and sorts the result by start as today.
Rationale: the band lookup returns a superset of the items today's test accepts, and the test itself is unchanged, so `blockers` returns the same intervals in the same order, and the same stable sort keeps ties in today's order.
Order matters: `freeStart` can land on a different spot when a blocker's edge falls within 0.01 px of a 4 px step, depending on which interval it meets first (spec, Edge Cases).
The trial cut label placement from about 120 ms to about 50 to 60 ms per 50x render, byte for byte the same.
Alternatives considered:
- a sorted interval tree: rejected as more code for a cost the trial already brings under budget;
- returning blockers in band order without the index sort: rejected, because it changes tie order.

## R4: Board layout

Decision: `g.occupied` becomes a `Map` from lane to an array of rows used per column.
`g.taken(lane, col)` replaces the string-key `has`; `g.put` and `g.free` read and write the array; `g.insert(at)` splices a 0 into each lane's array at `at` when `at` is inside it.
Every reader of `occupied` is inside `grid()` and `g.next`; no other module or test reads it.
Rationale: a column past a lane's array is untaken today too (no key), and a spliced 0 reads as untaken, as a missing key does today.
`g.insert` still shifts every later box, and splice still moves each lane's later slots; it drops the per-insert string split and sort of every taken key.
The trial cut layout from about 75 ms to a few ms per 50x render, and the 50x deployment render from about 120 ms to about 45 to 53 ms.
Alternatives considered: a column offset map instead of shifting boxes: rejected, as a larger change to code that reads `n.col` live.

## R5: Byte-identity comparison (FR-003)

Decision: one script in the scratch area, run once on main and once on the branch, with three parts.
1. Direct renders: for every FR-003 input, `render` of each kind, format and theme FR-003 lists.
   The board runs under every `PROFILES` rule set, with unused read models shown and hidden, and with links off and on.
   Links on means `opts.links: true` and an `opts.href` function like `site/playground.js`'s.
   Each output (or error message) is hashed with SHA-256 and written as `input kind format theme options hash`.
2. Test recording: a hook loaded with `NODE_OPTIONS=--require <hook>` requires `lib/diagram/svg.js` first and wraps its `renderBoard` and `renderGraph` exports before `lib/diagram/index.js` destructures them.
   It appends `{ testFile, index, fn, sha256 }` per call to a JSON-lines file named after `process.argv[1]`.
   One `npm test` runs on each side, and the recordings are compared per test file in call order.
3. Bundle path: on each side, `node scripts/build-site.js`, then `site/eventline.js` loaded in a `vm` context as `test/site.test.js` does, and part 1 repeated through it.
Rationale: this is #120's method (specs/027-deployment-speed, research R4 and R5), widened to the board.
The six bench models are built by requiring the same code as `scripts/bench.js` (its `build`, `copy` and `shared`), so the inputs match the bench exactly.
Alternatives considered: committing SVG goldens, rejected by the spec (FR-003).

## R6: Bundle size

Decision: measure exact `zlib.gzipSync` bytes of `site/eventline.js` on main (49,248) and on the branch, and state the delta in the PR; the limit is +300 bytes (owner exception, SC-005).
Rationale: the trial added 244 bytes; the bench prints only 0.1 kB.

## R7: Version

No version bump; the release note goes in the PR body and the version is set at merge.
