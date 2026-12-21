# Research: loose ends on the board

## R1: Where the live set comes from

Decision: `Model.recordedEvents(cmd)` per command, plus `rule.emits` per policy rule, plus `pol.trigger.event`.
Rationale: `Model.recordedEvents` is the meaning `no-events` and `unknown-return` use, and it drops a dead `always` edge (Q1); a policy trigger counts by Q2.
Alternatives: `event.emittedBy` counts a dead `always` edge (built from `Model.recordings`); `Model.isUsed` also counts `on [...]` checks and read model sources, so every source would be live.

## R2: Where the code lives

Decision: a private helper `liveEvents(model)` in `lib/diagram/board.js`, called once by `unusedIds`.
Rationale: `unusedIds` is over budget (CC 12); the helper keeps its addition to one `.some` call, and nothing else needs the set.
Alternatives: a `Model.liveEvents` static would add a public name to the model for one caller.

## R3: Bundle size

Decision: the change as planned.
Rationale: a prototype measured `site/eventline.js` at 62,164 bytes gzip, 77 over main and 336 under the 62,500 budget; `site/diagrams.js` stays at 7,533.

## R4: Measuring speed

Decision: `node scripts/bench.js` three runs each side, plus a micro-bench timing `buildBoard(model, { showUnused: false })` on a fresh parse whose full board was built first, at the bench's 1x, 10x and 50x models.
Rationale: `bench.js` draws boards with every element shown, so it never calls `unusedIds` (spec FR-009).
Main's micro-bench medians: 0.010 ms at 1x, 0.050 ms at 10x, 0.24 to 0.27 ms at 50x.

## R5: Version

Decision: minor (Q3), release note in the PR body, version set at merge.
