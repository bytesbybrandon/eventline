# Feature Specification: Board arrows that cannot keep the bracket rule

**Feature Directory**: `specs/032-board-bracket-arrows`

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "Issue #133 (https://github.com/bytesbybrandon/eventline/issues/133): on #120's distinct-boundary bench model at 50x (150 boundaries, 1,200 arrows), 49 board arrows break the bracket rule from #102: no route among the channel and offset options keeps them out of other boundaries' outlines, so the router keeps the least-bad route. No example and no test model has such an arrow, and `test/board-crossings.test.js` passes. Those 49 arrows also account for most of the board's remaining superlinear time (34,496 of 36,047 route tries on main). Decide whether the board should find a route that keeps the rule for them, for example with more channels, a wider offset range or a detour, and what it does when no such route exists. This changes layout for affected models, so state which models change, and keep every example board byte for byte the same."

## Measured cause

Measured on 2026-12-16 on Node 22.23.3 under WSL2 (Ryzen 9 7945HX), on main at 25cf8f5, on the bench models `scripts/bench.js` builds (copies of `examples/twitter-pure.dsl`, with distinct boundary names per copy except in `50x-shared`).
A rule-breaking arrow is one whose chosen route has an excess above 0 in `bracketExcess` (`lib/diagram/geometry.js`).

| model | unused read models | arrows | rule-breaking | overlapping bracket pairs |
|---|---|---|---|---|
| 1x | shown or hidden | 24 or 20 | 0 | 0 |
| 2x | shown | 48 | 1 | 3 |
| 2x | hidden | 40 | 0 | 3 |
| 3x | shown | 72 | 2 | 9 |
| 3x | hidden | 60 | 0 | 9 |
| 10x | shown | 240 | 9 | 135 |
| 10x | hidden | 200 | 0 | 135 |
| 50x, 50x+@link, 50x+@board | shown | 1,200 to 1,202 | 49 | 3,675 |
| 50x, 50x+@link, 50x+@board | hidden | 1,000 to 1,002 | 0 | 3,675 |
| 50x-shared | shown or hidden | 1,200 or 1,000 | 0 | 0 |

Every example, every site example and `test/fixtures/guarantee/forms.dsl`, with unused read models shown and hidden, has no rule-breaking arrow and no two brackets that overlap.

All 58 rule-breaking arrows (1 on 2x, 2 on 3x, 9 on 10x, 49 on each 50x row) are the same arrow of one copy: `tweet-created-xN` projects into the read model `UserTimelineXN`, which nothing reads, so it is shown only with unused read models shown.
Each has an excess of exactly 2, and the router finds that route on its first try, then tries the other 703 combinations of channel and offsets without doing better.

Why no route exists (copy 1 on the 50x model, the same for every copy):

1. Commands are ordered by dependency depth across the whole model, then by boundary (`orderCommands` in `lib/diagram/board.js`).
   `deleteTweet` reads `tweet-created`, so every copy's `deleteTweet` lands after every depth-0 command of every copy, at columns 451 to 500.
2. A bracket is the bounding box of its boxes, so the bracket of `TweetFeed` (copy 0) spans columns 5 to 451 and lane rows 1 to 3, and `TweetFeedX1` spans columns 14 to 452.
   The `TweetFeed` brackets of all copies overlap in a staircase, and each one covers the whole of the later copies' small brackets.
3. The arrow runs from `tweet-created-x1` (column 10, row 3) to `UserTimelineX1` (column 18, row 1).
   Both ends are inside the `TweetFeed` bracket.
   Between them, at column 13, sits the bracket of `UserFollowsX1`, which spans the same lane rows (1 to 3) as `TweetFeed` and holds neither end.
4. A route that stays inside `TweetFeed` must pass column 13 at a height inside `TweetFeed`, which is inside `UserFollowsX1`, so it crosses that outline twice.
   A route that leaves `TweetFeed` crosses its outline twice.
   So every route breaks the rule by at least 2, whatever its shape, channel, offset or detour, and today's route breaks it by exactly 2.

The check behind that table: for every arrow, whether some bracket holds both ends while another bracket that holds neither end spans at least the same lane rows, in columns strictly between the ends.
It holds for all 58 rule-breaking arrows and for no arrow that keeps the rule.

So more channels, a wider offset range or a detour cannot help: the bracket outlines on these models leave no gap to route through.
The outlines of nested brackets that share an edge are drawn on one shared line (`layoutGap`, `layoutChannel`), so there is no corridor between them either.

Trial, reverted (no code is changed in this spec): stop an arrow's search once its route reaches the floor that check proves (2 when such a pair of brackets exists, else 0).
Every bench board stayed byte for byte the same (SHA-256 of the `eventmodel` SVG), because the first route to reach the floor is the one that wins today.
Board render per call, same minutes, machine shared with other work:

| model | main ms | trial ms |
|---|---|---|
| 1x | 2.0 | 2.0 |
| 10x | 15.9 | 14.4 |
| 50x | 238 | 172 |
| 50x+@link | 254 | 164 |
| 50x+@board | 233 | 151 |
| 50x-shared | 72 | 67 |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The board does not search for a route that cannot exist (Priority: P1)

A modeler edits a large model whose boundaries sprawl across the board, with unused read models shown.
The board stops looking for a route that keeps the bracket rule as soon as it is proven that none exists, so the edit loop stays inside its P0 budget with room to spare.

**Why this priority**: the 49 arrows are 34,496 of the 36,047 route tries at 50x, and the 50x rows sit near the 250 ms budget on main on a loaded machine.

**Independent Test**: run `node scripts/bench.js` three times on main and on the branch, and run the #127 comparison (specs/028-board-outline-crossings, research R5).

**Acceptance Scenarios**:

1. **Given** the 50x bench model with unused read models shown, **When** the board is drawn, **Then** the 49 arrows take their first try's route, and the route tries drop from 36,047 to about 1,600.
2. **Given** every input of the comparison, **When** it draws them on main and on the branch, **Then** the outputs are as FR-004 states.

---

### User Story 2 - Know what the board does with an arrow that cannot keep the rule (Priority: P2)

A modeler or contributor reads the board's rules (docs, test, code comment) and learns that an arrow may cross a bracket outline more than the rule allows only when the outlines leave no route that keeps it, and what the board draws then.

**Why this priority**: today this is visible only on bench models and is undocumented.

**Independent Test**: a test builds the 2x bench model, finds exactly one rule-breaking arrow, and checks the proven floor and the chosen route.

**Acceptance Scenarios**:

1. **Given** the 2x bench model with unused read models shown, **When** the test runs, **Then** exactly one arrow breaks the rule, by 2, and the floor for it is 2.
2. **Given** any example or test model, **When** the test runs, **Then** no arrow breaks the rule, as today.

---

### Edge Cases

- An arrow with a floor of 0 (no walling pair of brackets): it searches exactly as today, in today's order, and keeps the first route with the least excess.
- Two routes that reach the floor: the earlier one in today's try order wins, as today, because the search stops at the first one.
- A walling bracket that covers more lane rows than the bracket holding both ends, or brackets nested more than one deep: the floor stays 2 (it is a lower bound, not the exact minimum), and the search keeps going until a route reaches it or every try is spent.
- A bracket that holds both ends but sits in columns outside the arrow's span: it does not count toward the floor.
- A same-column arrow and a tree arrow: no column lies strictly between the ends, so the floor is 0.
- Boards under every rule set (`PROFILES`), with unused read models shown and hidden, links off and on: each is checked by the comparison.

## Clarifications

### Session 2026-12-16

Open; see the markers below.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: What the board does for an arrow that no route can keep inside the bracket rule. [NEEDS CLARIFICATION: (A, recommended) keep today's least-bad route and stop the search once a route reaches the proven floor, so no model's layout changes; (B) draw an outline that lies inside another along a shared edge a little inside it, opening a corridor the router may use, which changes every board with such outlines, including the 50x models with unused read models hidden that have no rule-breaking arrow today; (C) keep one boundary's commands in adjacent columns instead of ordering them by dependency depth across the model, so outlines no longer sprawl, which changes the 2x to 50x boards with unused read models shown and hidden and breaks the left-to-right dependency order; (D) draw a boundary whose boxes are far apart as one outline per run of adjacent columns, which changes every board with overlapping brackets and repeats the boundary's label.]
- **FR-002**: Whether the board or `check` says anything when an arrow cannot keep the rule. [NEEDS CLARIFICATION: (A, recommended) nothing, as today: the route is the least-bad one and the board draws only what the model states; (B) `check` reports a hint naming the boundaries whose outlines wall the arrow in; (C) the board marks such an arrow, for example with a different dash.]
- **FR-003**: The arrow router's floor MUST be a proven lower bound on the excess of every route of that arrow, so stopping at the first route that reaches it chooses the same route as searching every try. Its proof MUST be in the function's comment.
- **FR-004**: Under FR-001 (A), every output of the #127 comparison (specs/028-board-outline-crossings, research R5) MUST be byte for byte the same on main and on the branch: direct renders of every input in every kind, format, theme, rule set, with unused read models shown and hidden, links off and on; the recording of every SVG drawn during `npm test`; and the same renders through the built `site/eventline.js`. The inputs are every `.dsl` under `examples/`, `site/examples/`, `site/` and `test/fixtures/`, the inline models of `test/board-crossings.test.js` and `test/guarantee.test.js`, and the six bench models plus 2x and 3x. Under any other option, the PR MUST list each model whose board changes and how, and every example board, site example and guarantee golden MUST still be byte for byte the same.
- **FR-005**: `test/board-crossings.test.js` MUST gain the 2x bench model (built in the test, not committed as a fixture) and check that exactly one arrow breaks the rule, by 2, that the floor for it is 2, and that every other model there still has none.
- **FR-006**: The changed functions are P0 (`routeEdges` and any helper it calls). Each MUST carry an updated Performance & Risk Budget block with CC and coverage from `node scripts/measure.js`, and no changed function may rise above CC 8.
- **FR-007**: The PR MUST carry the `node scripts/bench.js` table for main and for the branch, three runs each, back to back on one machine, naming the machine, OS and Node version.
- **FR-008**: The board and edit loop audit rows of `PERFORMANCE-STANDARDS.md` MUST be re-measured and updated with the date; the note that cites #133 for the remaining superlinear route search MUST say what remains, or be removed if nothing does.
- **FR-009**: The bracket rule's description in `docs/ARCHITECTURE.md` (the `boardGeometry` bullet, today: an arrow crosses a bracket's outline once when exactly one of its ends is inside) MUST say what the board does when no route keeps the rule, one sentence per line and no em dashes.

### Key Entities

- **Bracket**: the dashed outline of one boundary on the board, the bounding box of its boxes' columns and lane rows.
- **Bracket rule**: an arrow crosses a bracket's outline once when exactly one of its ends is inside, and never otherwise (#102).
- **Excess**: how many crossings a route makes beyond what the bracket rule allows, summed over brackets.
- **Floor**: a lower bound on the excess of every route an arrow could take, proven from the brackets alone.
- **Walling pair**: a bracket that holds both ends of an arrow, and a bracket that holds neither end, spans at least the same lane rows and lies in columns strictly between the ends.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In each of three `node scripts/bench.js` runs on the named machine, each of the `50x`, `50x+@link` and `50x+@board` rows has `board ms` and `loop ms` under 250, as after #127.
- **SC-002**: Route tries on the 50x model with unused read models shown drop from 36,047 to at most 2,000, measured by a counter in the comparison script, not in `lib/`.
- **SC-003**: Under FR-001 (A), the comparison of FR-004 reports 0 differing outputs; under any other option, it reports differences only for the models the PR lists.
- **SC-004**: `npm test` passes with no existing assertion changed to pass.
- **SC-005**: No new dependency; the PR states the exact `zlib.gzipSync` byte length of `site/eventline.js` on main (50,607 at 25cf8f5) and on the branch, and `test/site.test.js` (60,000 bytes) passes.

## Assumptions

- The bench model is a stress model, not a real one: a real model may still have a boundary whose commands sit far apart, and the floor and the chosen route hold the same way there.
- The floor is narrow on purpose: it proves the one pattern measured here, and an arrow outside it searches exactly as today.
- No version bump; the release note goes in the PR body.
- Docs-steward refresh of `.documentation/project.json` is deferred to #97.
