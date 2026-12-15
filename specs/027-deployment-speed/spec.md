# Feature Specification: Make the deployment diagram scale linearly with model size

**Feature Directory**: `specs/027-deployment-speed`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "Issue #120 (https://github.com/bytesbybrandon/eventline/issues/120): the deployment diagram grows much faster than the model (0.54 ms at 1x, 17.13 ms at 10x, 1631.81 ms at 50x on the bench models) while containers and data flow stay near linear. Find the superlinear step, bring 50x within the P1 budget in PERFORMANCE-STANDARDS.md, keep the output byte for byte the same for every example and test model, and put before and after timings for the deployment diagram in the PR."

## Measured cause

Measured on 2026-12-14 on Node 22 under WSL2, on the bench models `scripts/bench.js` builds (copies of `examples/twitter-pure.dsl`).
"Render" is `render(parse(text), 'deployment')` in one process, three runs each; "CLI" is `/usr/bin/time -f %e node bin/eventline-axi diagram deployment <file> -o <out>`, three runs each.

1. The builder is not the slow step.
   `deployment()` in `lib/diagram/system.js` takes 0.7 ms at 1x, 1.4 ms at 10x and 16 ms at 50x.
   The region and shard reader code (`regionReaders`, `feeders`, `modeOf`) is not the cause.
2. About 99% of the render time is in `layoutLayered` in `lib/diagram/svg.js`, in the crossing-reduction sweep.
   Its sort comparator calls `bary` on both sides of every comparison, and `bary` filters and averages the node's whole neighbour list each time.
   Each sort costs O(n log n · d) instead of O(n · d + n log n).
3. The bench model amplifies it.
   `copy()` in `scripts/bench.js` renames events and commands but not boundaries, so at 50x there are 150 boundaries sharing 3 names.
   The deployment diagram draws a shard box and feed arrows per boundary, so each region gets 50 boxes with one id and each read model gets 50 identical arrows.
   At 50x the diagram has 1,203 boxes and 45,600 arrows, of which 324 are distinct, and the SVG is 11.8 MB.
   Output size is quadratic in the copy count on this model: 28,586 bytes at 1x, 638,113 at 10x, 11,845,281 at 50x.
   None of the 10 `.dsl` files in the repository repeat a boundary name.
4. With each copy given its own boundary names, today's code already renders 50x in 131 to 143 ms and the CLI takes 0.21 s.

| Model | Change | 1x render ms | 10x render ms | 50x render ms | 50x CLI s | 50x SVG bytes |
|---|---|---|---|---|---|---|
| Bench (repeated boundary names) | none (main) | 5.1 to 6.4 | 34.4 to 36.0 | 1,722 to 1,865 | 1.85 to 1.92 | 11,845,281 |
| Bench (repeated boundary names) | barycenter computed once per box per sort | 5.1 to 5.5 | 18.6 to 19.4 | 268 to 283 | 0.39 to 0.42 | 11,845,281 |
| Distinct boundary names per copy | none (main) | 5.7 to 6.3 | 16.8 to 17.5 | 131 to 143 | 0.21 | 1,405,026 |
| Distinct boundary names per copy | barycenter computed once per box per sort | 5.6 to 6.7 | 13.8 to 15.8 | 115 to 117 | not measured | 1,405,026 |

A trial of the barycenter change (precompute `bary` once per distinct box id before each layer sort) produced byte-identical deployment SVGs at 1x, 10x and 50x, passed `npm test` (551 of 551), and left every built site file except `site/eventline.js` unchanged.
The trial was reverted; no code is changed in this spec.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Draw the deployment diagram of a large model quickly (Priority: P1)

A modeler runs `eventline-axi diagram deployment` on a large model, or opens the deployment view in the playground.
The diagram appears within the P1 budget and looks exactly as it does today.

**Why this priority**: the deployment view is the one system diagram that falls off the performance budget as a model grows.

**Independent Test**: Time the deployment render and the CLI at 1x, 10x and 50x before and after, and compare the SVGs byte for byte.

**Acceptance Scenarios**:

1. **Given** the 50x bench model, **When** the deployment diagram is drawn, **Then** it meets the budget the clarification below settles.
2. **Given** any example, test model or guarantee golden, **When** any diagram is drawn in any format, **Then** the output is byte for byte what main produces.
3. **Given** the 1x, 10x and 50x models, **When** the deployment render is timed, **Then** the 50x time is no more than about 50 times the 1x time plus layout of one diagram, not the square of it.

---

### User Story 2 - See the deployment timing in the bench (Priority: P2)

A contributor runs `node scripts/bench.js` before and after a diagram change and sees how the deployment diagram scales.

**Why this priority**: the regression went unnoticed because the bench draws the deployment diagram only inside `check` for an `@link`.

**Independent Test**: Run `node scripts/bench.js` and read the deployment timings at 1x, 10x and 50x.

**Acceptance Scenarios**:

1. **Given** the bench, **When** it runs, **Then** the PR shows deployment render timings at 1x, 10x and 50x for main and for the branch.

---

### Edge Cases

- A model that repeats a boundary name: today it draws one shard box per declaration with a shared id, and one arrow per declaration; the output must not change unless the clarification below decides otherwise.
- A layer whose boxes tie on group and barycenter: `Array.prototype.sort` is stable, so the order must stay the same when the comparator returns the same values.
- Diagrams that share `layoutLayered`: context, containers, data flow and context map use the same sweep, so they are covered by the byte-identical requirement too.

## Clarifications

[NEEDS CLARIFICATION: The bench model repeats boundary names, which makes the deployment output itself quadratic (11.8 MB at 50x), so "byte for byte the same" and "linear" cannot both hold on that model, and the P1 budget is a CLI number (Node start included). Which change and which measurement close the issue?
A (recommended): fix the layout sweep (byte-identical output) and give each bench copy its own boundary names, so the bench measures a realistic model; 50x render about 115 ms, CLI about 0.21 s, within P1; the bench model changes, so other bench rows and the audit table are re-measured.
B: fix the layout sweep only, bench unchanged; 50x render 268 to 283 ms in process, CLI 0.39 to 0.42 s, so P1 is met only if measured in process, and growth stays quadratic on the bench model.
C: fix the layout sweep and also draw a repeated boundary name once in `deployment()`; output changes for any model that repeats a boundary name (none of the 10 `.dsl` files do), so the byte-identical rule no longer holds for such models.
D: change only the bench (distinct boundary names), no code change; 50x render 131 to 143 ms, CLI 0.21 s, but the per-comparison barycenter cost stays in `layoutLayered`.]

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `layoutLayered` MUST compute each box's barycenter at most once per layer sort, and MUST order every layer exactly as today.
- **FR-002**: Every diagram kind (event model, context, containers, data flow, deployment, context map) in every format MUST produce byte-identical output to main for every example, test model and guarantee golden.
- **FR-003**: `node scripts/build-site.js` MUST change no built file other than `site/eventline.js`.
- **FR-004**: The deployment diagram of the 50x bench model MUST meet the budget the clarification settles.
- **FR-005**: The PR MUST carry deployment render timings at 1x, 10x and 50x, and `node scripts/bench.js` tables, for main and for the branch.
- **FR-006**: The changed functions MUST carry updated Performance & Risk Budget blocks, with CC and coverage from `node scripts/measure.js`.
- **FR-007**: The audit table in `PERFORMANCE-STANDARDS.md` MUST record the new deployment measurement.

### Key Entities

- **Layer sort**: one pass of the crossing-reduction sweep in `layoutLayered`, ordering the boxes of one layer by group, then by the mean position of their neighbours (barycenter).
- **Bench model**: the 1x, 10x and 50x copies of `examples/twitter-pure.dsl` that `scripts/bench.js` builds.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The 50x deployment diagram meets the settled budget, in three of three runs.
- **SC-002**: 0 bytes of difference in any diagram output for every example, test model and golden; `npm test` passes.
- **SC-003**: The 50x to 10x render ratio for the deployment diagram on the settled bench model is at most about 10 (today 50).
- **SC-004**: No new runtime dependency and no growth of `site/eventline.js` beyond a few bytes.

## Assumptions

- The P1 budget (< 300 ms for one CLI command end to end) is the target the issue means by "within the P1 budget".
- Pure performance work: no language, rule or diagram content change.
- The board's own superlinear step (`g.insert` in `lib/diagram/board.js`, reached through `sourceRanges` for every system diagram SVG) is out of scope; it costs about 70 ms at 50x and is tracked by the board audit row.
