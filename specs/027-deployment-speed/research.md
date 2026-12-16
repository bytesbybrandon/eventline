# Research: deployment diagram speed

## R1: Where the time goes

Decision: the crossing sweep in `layoutLayered`, not `deployment()`.
Rationale: a CPU profile of the 50x render on main puts about 99% of the time in `svg.js` lines 262 to 264 (`bary`, its `filter` and `reduce`), called from the sort comparator; `deployment()` takes 16 ms at 50x.
Alternatives considered: indexing `regionReaders` further; rejected because the builder is already linear.

## R2: Shape of the fix

Decision: before each `layers[l].sort`, fill a `Map` from each distinct id in the layer to `bary(id, nbrs)`, and compare with the map.
Rationale: `pos` changes only in `reindex()`, after the sort, so the value is the one the comparator computes today; the comparator returns the same numbers, and the stable sort keeps the same order (FR-001).
A layer may hold one id several times (deployment shard boxes of a repeated boundary name); computing it once per distinct id is what removes the repeated-names blow-up (268 to 283 ms against 1,722 to 1,865 ms in the trial).
Alternatives considered: caching across the four sweep iterations, rejected because `pos` changes between sorts; deduplicating neighbour lists, rejected because the mean counts duplicates and the output would change.

## R3: Bench rename

Decision: after today's renames, append `X<i>` to every whole-word occurrence of each boundary name declared in the 1x example, read from `parse(src).boundaries`.
Rationale: matches FR-004 and the measured 1,405,026-byte SVG; reading the names from the parse keeps the bench right if the example changes.
Alternatives considered: renaming only `boundary` lines and `in` references, rejected by the spec review (different model, 1,470,803 bytes).

## R4: Recording test renders (FR-002)

Decision: a hook loaded with `NODE_OPTIONS=--require <hook>` wraps `renderGraph` in `lib/diagram/svg.js` through the module cache, and appends `{ testFile, index, kind, theme, sha256 of the SVG }` per call to a JSON-lines file named after the test file (`process.argv[1]`).
The script runs `npm test` once on main and once on the branch, then compares the recordings per test file, in call order.
Rationale: `node --test` runs each file in its own child process, and `NODE_OPTIONS` reaches every child.
Alternatives considered: walking test sources for inline DSL, rejected as incomplete.

## R5: Bundle path

Decision: on each side, run `node scripts/build-site.js`, then load `site/eventline.js` in a `vm` context as `test/site.test.js` does, draw every fixed input of FR-002 through it in both themes, and compare.
Rationale: tests that draw through the bundle bypass the hook.

## R6: Board at 50x on the new bench

Finding: with 150 distinct boundaries the board spends 825 of 1,322 ms in `outlineCrossings` (`lib/diagram/geometry.js`), and the 50x loop rises from about 140 ms to about 1,150 ms, over the 250 ms P0 budget.
This is outside the spec's scope (Assumptions) and needs an owner decision; see the plan.

## R7: Version

No version bump; the release note goes in the PR body and the version is set at merge.
