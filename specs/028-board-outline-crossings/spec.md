# Feature Specification: Bring the event model board back within its P0 budget on models with many boundaries

**Feature Directory**: `specs/028-board-outline-crossings`

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "Issue #127 (https://github.com/bytesbybrandon/eventline/issues/127): the event model board misses its P0 budget on large models with many boundaries. On #120's distinct-boundary bench model at 50x (150 boundaries) the board render takes 1,119 to 1,234 ms and the edit loop 1,107 to 1,185 ms against the 250 ms P0 budget; a profile puts 825 of 1,322 ms in `outlineCrossings` in `lib/diagram/geometry.js`. Bring the board and edit loop at 50x back within the P0 budget, keep every board byte for byte the same for every example and test model, keep #102's zero-crossing guarantees (`test/board-crossings.test.js`), and put bench tables before and after in the PR. The issue comment adds: every system diagram SVG builds the board inside `sourceRanges`, 81 of 111 ms of a 50x deployment render, mostly in the board's `g.insert`; a fix here should bring system diagram renders down too, so that #120's scaling target (50x deploy at most 10 times 10x) passes."

## Measured cause

Measured on 2026-12-16 on Node 22 under WSL2 (Ryzen 9 7945HX), on the bench models `scripts/bench.js` builds (copies of `examples/twitter-pure.dsl` with distinct boundary names, #120).
The machine was shared with other work, so absolute numbers run about 10 to 25% above the audit table in `PERFORMANCE-STANDARDS.md`; every comparison below interleaves main and the trial in the same minutes.
Profiles are `node --cpu-prof` of three `render(parse(text), kind)` calls on the 50x model.

At 50x the board has 1,301 boxes, 1,200 arrows, 502 columns, 51 lane rows and 150 boundary brackets.
Commands are ordered by depth across the whole model, so one boundary's boxes can spread over up to 447 columns and brackets overlap each other.

1. Arrow routing (`routeEdges`, through `bracketExcess` and `outlineCrossings`) is the largest cost: about 980 of 1,400 ms per board render on main.
   For each arrow the router tries shapes in order and stops at the first one that crosses no bracket outline more than the bracket rule allows; each try counts crossings against every bracket.
   49 of the 1,200 arrows cannot meet the bracket rule at all on this model, so they try every channel (52) with every offset combination, about 700 tries each, and pay for 34,496 of the 36,047 tries.
   Each try scores all 150 brackets and allocates a closure and arrays per segment, so the cost grows with arrows that break the rule, times channels, times brackets: all three grow with the model.
2. Label placement (`placeLabels`, through `blockers`) is the second cost, which the issue does not name: about 110 to 125 ms per render.
   Every label scans every box, note and arrow segment on the board to find what blocks its band, so the cost grows with labels times obstacles.
3. Board layout (`buildBoard`, through `g.insert` in `lib/diagram/board.js`) is the third: about 70 to 80 ms per render.
   Each inserted column re-keys every taken cell through string split and sort.
   It is also most of a 50x system diagram render: `sourceRanges` builds the board to map boxes back to source lines, and a 50x deployment render spends about 75 of 120 ms in it.

Trials, each reverted (no code is changed in this spec); every trial board, deployment SVG and 10x and 50x render was byte for byte the same as main's:

| Change | 10x loop ms | 50x board ms | 50x loop ms | 10x deploy ms | 50x deploy ms |
|---|---|---|---|---|---|
| none (main) | 32 to 33 | 1,277 to 1,435 | 1,252 to 1,527 | 11.5 to 13.1 | 123 to 143 |
| routing: score only brackets the arrow's horizontal extent reaches, allocation-free crossing count | 21 to 25 | 348 to 356 | 334 to 372 | 11 to 13 | 118 to 122 |
| routing and labels (obstacles indexed by vertical band) | 19 | 289 to 312 | 298 | 10.5 to 10.8 | 118 to 124 |
| routing, labels and layout (taken cells as one array per lane) | 16 to 17.4 | 215 to 226 | 206 to 225 | 7.2 to 7.8 | 52 to 56 |

Fixing routing alone leaves the 50x loop at about 330 to 370 ms, over the 250 ms budget; only all three together bring it under, with 10 to 20% headroom on a loaded machine.
With all three, the 50x deployment render is about 7 times the 10x one, inside #120's SC-003 target of 10.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Edit a large model with many boundaries without lag (Priority: P1)

A modeler edits a large model in the playground or the modeling app; the model has many boundaries.
The board redraws on every edit within the P0 budget and looks exactly as it does today.

**Why this priority**: the board is the main view of the edit loop, and today it takes over a second per keystroke at 130 kB once boundaries are distinct.

**Independent Test**: Run `node scripts/bench.js` three times and read the 50x `board ms` and `loop ms` columns (SC-001), and run the comparison of FR-003 (SC-004).

**Acceptance Scenarios**:

1. **Given** the 50x bench model, **When** the bench runs, **Then** `loop ms` and `board ms` are under 250 in each of the `50x`, `50x+@link` and `50x+@board` rows in three of three runs (SC-001).
2. **Given** every input FR-003 lists, **When** the comparison draws them on main and on the branch, **Then** every output is byte for byte the same (SC-004).
3. **Given** every model in `test/board-crossings.test.js`, **When** the test runs, **Then** it passes unchanged (SC-004).

---

### User Story 2 - Draw a system diagram of a large model quickly (Priority: P2)

A modeler draws the deployment diagram, or another system diagram, of a large model.
Its SVG builds the board to map boxes to source lines, and that board build no longer dominates the render.

**Why this priority**: it closes #120's scaling target SC-003, missed only because of the board build.

**Independent Test**: Run `node scripts/bench.js` three times and divide the 50x `deploy ms` by the 10x `deploy ms` (SC-002).

**Acceptance Scenarios**:

1. **Given** the bench, **When** it runs, **Then** the 50x `deploy ms` is at most 10 times the 10x `deploy ms` in three of three runs (SC-002).

---

### Edge Cases

- An arrow that cannot meet the bracket rule (49 of them on the 50x bench model, none on any example): it keeps the route it gets today, the first one that breaks the rule least; only the search gets cheaper.
- Two routes that break the rule equally: the earlier one in today's try order still wins, so the router must count the same excess for every try, not just the same minimum.
- A bracket that spans most of the board: it still counts for every arrow it can cross.
- A label whose free spot lies near a blocker's edge: the free-spot search must see the same blockers in the same order as today, because the order can decide the spot within 0.01 px of an edge.
- A column inserted before every taken cell of a lane, or past the last one: boxes and taken cells shift exactly as today.
- Boards drawn under every rule set (`PROFILES`) and with unused read models shown and hidden: each is a different layout and all stay the same.

## Clarifications

### Session 2026-12-16

- Q: The issue names `outlineCrossings`, and the comment adds `g.insert`; the profile also shows label placement (`blockers`) as a second cost, and fixing routing alone leaves the 50x loop at about 330 to 370 ms. Which steps does this ticket change? -> A (decided from the profile, see Measured cause): routing, label placement and board layout, because the issue's acceptance (50x board and loop under 250 ms) and the comment's (#120's SC-003) cannot be met without all three.
- Q: Besides the 250 ms budget, must the board meet a scaling ratio, like #120's SC-003 for the deployment diagram? -> A: No ratio cap on the board; the bar is SC-001 (50x `loop ms` and `board ms` under 250 in three of three bench runs) with SC-002 and SC-003. The remaining superlinearity (the route search of arrows that cannot meet the bracket rule) is noted in the board and edit loop audit rows of `PERFORMANCE-STANDARDS.md`, with a reference to #133.
- Q: What happens to the 49 arrows that break the bracket rule on the 50x bench model? -> A: They stay byte for byte unchanged here; making them meet the rule is tracked in #133.
- Q (spec review): How much may the bundle grow, given that the standards let it grow only with a feature? -> A: Up to 300 bytes gzip, as a recorded owner exception, measured as exact `zlib.gzipSync` bytes of `site/eventline.js` against main.
- Q (spec review): Which bench rows does SC-001 bind, and on which machine? -> A: All three 50x rows (`50x`, `50x+@link`, `50x+@board`), board and loop each under 250 ms in three of three runs on a Ryzen 9 7945HX under WSL2 with Node 22.23.3; the board and edit loop audit rows then read "Pass" with a note citing #133 for the remaining superlinearity.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Arrow routing on the board MUST choose, for every arrow, the same shape and run offsets as today, counting the same excess for every try in today's try order. The cost removed is the outline crossing count against every bracket on every try: a try MUST count crossings only for brackets its route can reach horizontally, with no allocation per segment. Listing each run's offsets (`runOptions`) still loops over every bracket per run and stays as it is. There is no separate routing target; SC-001 is the binding timing target.
- **FR-002**: Label placement and board layout MUST each give the same positions as today. The costs removed are: for label placement, the scan of every box, note and segment on the board for each label (a label MUST look only at obstacles whose vertical extent can reach its band, seen in today's order); for board layout, re-keying every taken cell through string split and sort on each inserted column. An insert still shifts every later box, and still moves the later taken cells of each lane (an array splice); both stay.
- **FR-003**: Byte identity MUST be shown by a one-off comparison script, run on main and on the branch, whose summary (inputs, outputs compared, differences found) goes in the PR body; it is not committed and no SVG goldens are added. It MUST cover:
  - board: the `eventmodel` kind as `svg` in `light` and `dark`, and as `mermaid` and `dot`, for every rule set in `PROFILES`, with unused read models shown and hidden, each with links off and with links on (`opts.links` and an `opts.href` function, as `site/playground.js` draws it). Rule set and unused options apply to all three `eventmodel` formats;
  - system kinds: `context`, `containers`, `dataflow`, `deployment`, `contextmap` as `svg` in both themes, with links off and on. Rule set and unused options do not apply to them: `sourceRanges` builds the board with defaults. These kinds read only box ids from that board, so they check that the ids do not change; layout coverage comes from the `eventmodel` outputs above (the guarantee goldens also exercise the layout but are not counted as SVG coverage);
  - errors: a kind that throws records its error message as its output;
  - inputs: every `.dsl` file under `examples/`, `site/examples/`, `site/` and `test/fixtures/`; the inline models of `test/board-crossings.test.js` and `test/guarantee.test.js`; all six bench models of `scripts/bench.js` (`1x`, `10x`, `50x`, `50x+@link`, `50x+@board`, `50x-shared`). The bench models with unused read models shown are the only inputs that take the tie path (10x: 9 arrows; `50x`, `50x+@link`, `50x+@board`: 49 each) and MUST be kept in the comparison;
  - test recording: as in #120 (specs/027-deployment-speed, research R4), a hook loaded in every `node --test` child through `NODE_OPTIONS=--require <hook>` MUST wrap both `renderBoard` and `renderGraph` on the `lib/diagram/svg.js` exports before `lib/diagram/index.js` loads, and record a hash of every SVG drawn during `npm test`, grouped per test file in call order, compared between one `npm test` run on each side. `test/board-crossings.test.js` calls `boardGeometry` directly, so its models are covered by the inputs above;
  - bundle path: as in #120 (research R5), the script builds `site/eventline.js` on each side with `node scripts/build-site.js` and draws every input above through it with the same options, since the `vm` bundle tests (`test/site.test.js`, `test/playground.test.js`) bypass the hook.
- **FR-004**: `node scripts/build-site.js` MUST change no built file other than `site/eventline.js`.
- **FR-005**: Every function this change adds or changes MUST carry a Performance & Risk Budget block whose Complexity line names the cost that remains (for example, routing still lists offsets against every bracket per run, and an insert still shifts every later box), with CC and coverage from `node scripts/measure.js`; no changed function may rise above CC 8 where it is at or under 8 today.
- **FR-006**: These parts of `PERFORMANCE-STANDARDS.md` MUST be re-measured and updated with the date of measurement: the board and edit loop audit rows (today "Fail, superlinear (`outlineCrossings`), see #127"), which MUST read "Pass" and note the remaining superlinear step (the route search of arrows that cannot meet the bracket rule) and reference #133, the deployment row, the `site/eventline.js` bundle row (recording the growth as the owner exception of SC-005), and the note under the audit table on how much of `deploy ms` is the board build.
- **FR-007**: The PR MUST carry the `node scripts/bench.js` table for main and for the branch, three runs each, run back to back on one machine, naming the machine, OS and Node version.
- **FR-008**: `specs/027-deployment-speed/spec.md` SC-003 MUST gain a line recording its result with this change, citing this spec.

### Key Entities

- **Bracket**: the dashed outline of one boundary on the board, spanning the columns and lane rows of its boxes.
- **Bracket rule**: an arrow crosses a bracket's outline once when exactly one of its ends is inside, and never otherwise (#102); the router prefers the first route that keeps it and otherwise takes the one that breaks it least.
- **Bench model**: the six models `scripts/bench.js` builds from copies of `examples/twitter-pure.dsl` with distinct boundary names per copy: `1x`, `10x`, `50x`, `50x+@link` and `50x+@board` (the 50x model plus one command with an `@link` to the deployment diagram or the board), and `50x-shared`, whose copies share the boundary names.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In each of three `node scripts/bench.js` runs on the named machine (Ryzen 9 7945HX, WSL2, Node 22.23.3), each of the `50x`, `50x+@link` and `50x+@board` rows has `board ms` and `loop ms` under 250 (main: about 1,100 to 1,530). This is the binding timing target.
- **SC-002**: In each of three bench runs, the 50x `deploy ms` is at most 10 times the 10x `deploy ms` (main: about 10 to 12; trial: about 7).
- **SC-003**: The 10x `loop ms` stays under 50 and the 1x under 5 in each of three bench runs.
- **SC-004**: The FR-003 comparison reports 0 differing outputs, and `npm test` passes, `test/board-crossings.test.js` included, with no test changed to pass.
- **SC-005**: No new runtime dependency. `site/eventline.js` grows by at most 300 bytes gzip against main, measured as the exact byte length of `zlib.gzipSync` of the whole built file on each side (not the bench's 0.1 kB figure), and `test/site.test.js` (the 60,000-byte limit) passes. This growth is a recorded owner exception to the rule in `PERFORMANCE-STANDARDS.md` that the bundle grows only with a feature; the PR states the exact delta.

## Assumptions

- Pure performance work: no language, rule or diagram content change, and no change to `scripts/bench.js` or its models.
- The 49 arrows that break the bracket rule on the 50x bench model are today's behaviour and stay byte for byte the same; making them meet the rule is a layout change, out of scope and tracked in #133.
- The P0 budget of 250 ms at 130 kB is the bar the issue means; it is read from the bench's `loop ms` column, which is one parse, check and board on one model.
- The guarantee goldens are not counted as SVG coverage for FR-003.
