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
| Distinct boundary names per copy (whole-word rename, see FR-004) | none (main) | 5.7 to 6.3 | 16.8 to 17.5 | 131 to 143 | 0.21 | 1,405,026 |
| Distinct boundary names per copy (whole-word rename, see FR-004) | barycenter computed once per box per sort | 5.6 to 6.7 | 13.8 to 15.8 | 115 to 117 | not measured | 1,405,026 |

A trial of the barycenter change (precompute `bary` once per distinct box id before each layer sort) produced byte-identical deployment SVGs at 1x, 10x and 50x, passed `npm test` (551 of 551), and left every built site file except `site/eventline.js` unchanged.
The trial was reverted; no code is changed in this spec.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Draw the deployment diagram of a large model quickly (Priority: P1)

A modeler runs `eventline-axi diagram deployment` on a large model, or opens the deployment view in the playground.
The diagram appears within the P1 budget and looks exactly as it does today.

**Why this priority**: the deployment view is the one system diagram that falls off the performance budget as a model grows.

**Independent Test**: Time the deployment render and the CLI as SC-001 to SC-003 define, and run the comparison script of FR-002.

**Acceptance Scenarios**:

1. **Given** the 50x bench model written by `node scripts/bench.js --write <file>`, **When** `eventline-axi diagram deployment <file> -o <out>` runs, **Then** it finishes in under 300 ms end to end (P1, SC-001).
2. **Given** the 50x model with repeated boundary names, **When** the deployment diagram renders in process, **Then** it takes under 400 ms (SC-002).
3. **Given** every input FR-002 lists, **When** the comparison script draws each kind in each theme on main and on the branch, **Then** every SVG is byte for byte the same (SC-004).
4. **Given** the bench, **When** it runs, **Then** the 50x deployment column is at most 10 times the 10x deployment column (SC-003).

---

### User Story 2 - See the deployment timing in the bench (Priority: P2)

A contributor runs `node scripts/bench.js` before and after a diagram change and sees how the deployment diagram scales.

**Why this priority**: the regression went unnoticed because the bench draws the deployment diagram only inside `check` for an `@link`.

**Independent Test**: Run `node scripts/bench.js` and read the deployment column and the repeated-names row.

**Acceptance Scenarios**:

1. **Given** the bench, **When** it runs, **Then** every row prints a deployment column (FR-005).
2. **Given** the bench, **When** it runs, **Then** a `50x-shared` row shows the 50x model with repeated boundary names (FR-005).

---

### Edge Cases

- A model that repeats a boundary name: today it draws one shard box per declaration with a shared id, and one arrow per declaration; the output stays exactly that, only faster.
- A box id that appears more than once in one layer (the deployment shard boxes of a repeated boundary name): its barycenter is computed once and used for every occurrence, which is the value today's code computes for each occurrence.
- A layer whose boxes tie on group and barycenter: `Array.prototype.sort` is stable and the comparator returns the same values as today, so the order stays the same.
- A model with no regions: the deployment diagram throws `NO_REGIONS` on main and on the branch alike; the comparison script records the error message as that kind's output.

## Clarifications

### Session 2026-12-14

- Q: The bench model repeats boundary names, so the 50x deployment output is quadratic (11.8 MB) and cannot be both byte for byte the same and linear; which change and which measurement close the issue? -> A: Fix the layout sweep in `lib/diagram/svg.js` so each box's barycenter is computed once per layer sort, with byte-identical output for every diagram kind, and give each bench copy its own boundary names; re-measure the other bench rows and the audit table in `PERFORMANCE-STANDARDS.md`.
- Q (spec review): How is byte-identity proven? -> A: With a one-off comparison script whose output goes in the PR: the SVG of every diagram kind drawn by `layoutLayered`, on every example and test model, in both themes, main against the branch. No permanent SVG goldens are added, and the guarantee goldens are not counted as SVG coverage.
- Q (spec review): What target proves the fix itself, apart from the bench change? -> A: The 50x model with repeated boundary names (today's bench model) renders the deployment diagram in under 400 ms in process, against about 1.8 s today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Before each layer sort, `layoutLayered` MUST compute the barycenter once per distinct box id in that layer, and the comparator MUST read those values, so each layer is ordered exactly as today.
- **FR-002**: Byte-identity MUST be shown by a one-off comparison script, run on main and on the branch, whose summary (inputs, files compared, differences found) goes in the PR body; it is not committed and no SVG goldens are added. It MUST cover:
  - kinds: every kind `render` draws through `renderGraph` and so `layoutLayered`: `context`, `containers`, `dataflow`, `deployment`, `contextmap` (`eventmodel` uses `renderBoard`, which this change does not touch);
  - format: `svg` only, because `mermaid` and `dot` (`lib/diagram/export.js`) never call `layoutLayered`;
  - themes: `light` and `dark`;
  - inputs: every `.dsl` file under `examples/`, `site/examples/`, `site/` and `test/fixtures/`; the inline guarantee models `unscoped` and `stray` from `test/guarantee.test.js` (both declare regions); the 1x, 10x and 50x bench models of FR-004; the `50x-shared` model of FR-005; and every model the test suite draws a system diagram from. The inline guarantee model `undrawable` is excluded: it declares no system block, so no system diagram draws from it.
  - test recording: `node --test` runs each test file in its own child process, so the recording hook is loaded in every child through `NODE_OPTIONS=--require <hook>`; it records each `renderGraph` call (input graph, theme and SVG) per test file, and the recordings are grouped and compared per test file, in call order, between one `npm test` run on each side.
  - bundle path: tests that draw through `site/eventline.js` (`test/site.test.js`, `test/playground.test.js`) bypass `lib/`'s `renderGraph` and so the hook; the script covers that path by building the bundle on each side with `node scripts/build-site.js` and drawing every input above through `site/eventline.js` as well, comparing those SVGs too.
  The guarantee goldens are not SVG coverage and are not cited as such.
- **FR-003**: `node scripts/build-site.js` MUST change no built file other than `site/eventline.js`.
- **FR-004**: `copy(i)` in `scripts/bench.js` MUST, in addition to today's renames, append `X<i>` to every whole-word occurrence of each boundary name the example declares (`TweetFeed`, `UserTimeline`, `UserFollows`), which also renames the `UserTimeline` read model that shares a name. The resulting model sizes are 2,646 bytes at 1x, 26,019 at 10x and 132,419 at 50x (today 2,646, 25,857 and 131,177).
- **FR-005**: `scripts/bench.js` MUST:
  - print a `deploy ms` column on every row: `render(parse(text), 'deployment')`, averaged over the row's runs like the other columns (5 runs at 1x and 10x, 1 run after a warm-up at 50x);
  - add a `50x-shared` row built with today's `copy` (boundary names not renamed), so the repeated-names case stays measured;
  - accept `--write <file>`, which writes the 50x bench model text to `<file>` and exits, so the P1 input is produced from the same code that times it.
- **FR-006**: `layoutLayered` MUST gain a Performance & Risk Budget block (it has none today), and the block of `renderGraph` MUST be updated, its Complexity line in particular, which names the crossing sweep; CC and coverage come from `node scripts/measure.js`.
- **FR-007**: These parts of `PERFORMANCE-STANDARDS.md` MUST be re-measured on the new bench model and updated with the date of measurement:
  - the "Scaling targets for P0" table, whose sizes (3 kB, 30 kB, 130 kB) are checked against FR-004's sizes;
  - the audit rows dated 2026-11-20: `parse`, board, `check`, edit loop, CLI `validate`, CLI `diagrams`, and per-function CC and CRAP;
  - the `site/eventline.js` bundle row;
  - the note under the audit table that a model with an `@link` to the deployment diagram checks in 40 to 60 ms at 130 kB;
  - a new audit row for the deployment diagram (P0 render at 1x, 10x and 50x, the `50x-shared` render, and the 50x CLI time).
  The CI build job row is read from the PR's CI run, not re-measured locally.
- **FR-008**: The PR MUST carry, for main and for the branch: the `node scripts/bench.js` table (three runs each), and the SC-001 CLI timings (three runs each). "Main" means main's `lib/` run with the branch's `scripts/bench.js`, so both sides use the new bench model, unless a table says otherwise; the `50x-shared` row gives the old-model comparison.

### Key Entities

- **Layer sort**: one pass of the crossing-reduction sweep in `layoutLayered`, ordering the boxes of one layer by group, then by the mean position of their neighbours (barycenter).
- **Bench model**: the 1x, 10x and 50x copies of `examples/twitter-pure.dsl` that `scripts/bench.js` builds, renamed as FR-004 says.
- **50x-shared model**: today's 50x bench model, whose copies share the three boundary names.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `node scripts/bench.js --write <file>` then `/usr/bin/time -f %e node bin/eventline-axi diagram deployment <file> -o <out>` takes under 0.300 s in three of three runs.
- **SC-002**: The `50x-shared` row's `deploy ms` is under 400 in three of three bench runs (main: about 1,800; the trial measured 268 to 283, about 30% headroom). The PR names the machine, OS and Node version the timings come from.
- **SC-003**: In each of three bench runs, the 50x `deploy ms` is at most 10 times the 10x `deploy ms` (today 50 times on the old model).
  - Result (2026-12-14): missed, owner-accepted. The ratio was 11.9, 10.3 and 10.8 on the branch (about 12 on main). The `deploy ms` column includes the source ranges every system SVG builds, and 81 of 111 ms at 50x is `buildBoard`'s `g.insert` inside `sourceRanges`, out of scope here and tracked in #127. The deployment path alone (`deployment()` plus `renderGraph`) takes 0.65, 2.47 and 18.8 ms at 1x, 10x and 50x, a ratio of 7.6.
  - Result after #127 (2026-12-16, specs/028-board-outline-crossings): met. With the board build fixed, the ratio was 7.4, 7.3 and 7.3 in three bench runs (50x `deploy ms` 44.0 to 48.3, 10x 6.05 to 6.59).
- **SC-004**: The FR-002 comparison script reports 0 differing SVGs, and `npm test` passes.
- **SC-005**: No new runtime dependency, and `site/eventline.js` grows by at most 100 bytes gzip, with `test/site.test.js` (the 60,000-byte limit) passing.

## Assumptions

- The P1 budget (< 300 ms for one CLI command end to end) is the target the issue means by "within the P1 budget".
- Pure performance work: no language, rule or diagram content change.
- The board's own superlinear step (`g.insert` in `lib/diagram/board.js`, reached through `sourceRanges` for every system diagram SVG) is out of scope; it costs about 70 ms at 50x and is tracked by the board audit row.
