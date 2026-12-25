# Feature Specification: Eventline CRAP limits in CI, and a plan to bring every function under them

**Feature Directory**: `specs/067-eventline-crap-limits`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "We wanted to get our CRAP scores down."
Approved scope: a fresh plan from today's measurement, in batches by file, plus a CI check so no eventline function goes over its tier's CRAP limit again, with today's offenders on an allow list until each is fixed, the way the root package already works.
This feature delivers the CI check as one pull request; each reduction batch is listed here and delivered later as its own pull request.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A new or worse offender fails CI (Priority: P1)

A contributor opens a pull request that adds an eventline function over its tier's CRAP limit, or makes a function already on the allow list worse.
The build job fails and names the function, its CRAP and the limit it broke.

**Why this priority**: without the gate, the reduction work can be undone by the next pull request, which is what happened after the last plan.

**Independent Test**: On a local branch, add a P0 function in `lib/` with CC 11 and run `npm run measure` in `products/eventline`; it exits 1 and names the function.

**Acceptance Scenarios**:

1. **Given** main with the allow list from this feature, **When** `npm run measure` runs in `products/eventline`, **Then** it exits 0 and prints one note per allowed offender.
2. **Given** a new P0 function with CRAP 11, **When** the check runs, **Then** it exits 1 with an error naming the file, line, function, CRAP 11 and the P0 limit 10.
3. **Given** an allowed function whose CRAP rises above the value recorded for it, **When** the check runs, **Then** it exits 1 with an error naming the recorded value.
4. **Given** a P1 function with CRAP 12 or a P2 function with CRAP 20, **When** the check runs, **Then** it passes, because each tier is held to its own limit.

---

### User Story 2 - A batch lowers or removes its entries (Priority: P1)

A contributor picks up one batch from the list below, brings its functions under their limits, and deletes their entries from the allow list in the same pull request.
If a function improves but is still over its limit, its entry is lowered to the new value.
If an entry is left behind after its function is fixed, or records more than the function now measures, the check says so.

**Why this priority**: the allow list is how the plan's progress is tracked, so it must shrink with each batch and never hold a stale or loose entry unnoticed.

**Independent Test**: Add a test that covers `ruleFinding` and run the check; it prints a note that the entry is no longer needed.

**Acceptance Scenarios**:

1. **Given** an allowed function now under its limit, **When** the check runs, **Then** it prints a note to remove the entry and still exits 0.
2. **Given** an allowed function measured at X, still over its limit, with a recorded value Y above X, **When** the check runs, **Then** it prints the note `measured X, recorded Y: lower the entry` and still exits 0.
3. **Given** a batch pull request, **When** it merges, **Then** every entry it touched is deleted or lowered, the guarantee goldens and the render outputs are unchanged, and every bundle is within `bundle-limits.json`.

---

### User Story 3 - The allow list survives unrelated edits (Priority: P2)

A contributor edits `lib/parser.js` above an allowed anonymous callback, which moves it down by some lines.
The check still recognizes the callback and passes.

**Why this priority**: several lanes edit the P0 files at the same time, and a gate that turns red on an unrelated edit gets disabled.

**Independent Test**: Insert a blank line at the top of `lib/rules/core.js` and run the check; it still exits 0.

**Acceptance Scenarios**:

1. **Given** an anonymous function inside a named function, **When** it is reported, **Then** its name is `(anonymous in <enclosing name>)`, which does not change when lines move.
2. **Given** an anonymous function with no named function around it, **When** it is reported, **Then** its name is `(anonymous, line N)` as today.
3. **Given** two or more functions in one file with the same name, **When** they are reported, **Then** each gets an ordinal in source order, such as `check #1` and `check #2`, so every key in a file is unique.

---

### Edge Cases

- Over means strictly above the limit, compared as described in FR-001: CRAP 10.0 at P0 passes.
- Near the P0 limit today: `runOptions` (10.1) and `layering` (10.08, shown as 10.1) are over and allowed; `lay #2` in `lib/diagram/geometry.js` and `linkMap` in `lib/diagram/links.js` (both 10.03, shown as 10.0) pass.
- A new function with the same name as an existing one in its file shifts the ordinals and fails the check on the shifted entries; that is accepted, because it stops the pull request for a review of the allow list.
- archline and the root package run the same script with `--max-crap 30` and no allow list; their tables change only in the names of anonymous and same-named functions, and neither fails.
- The CI runner can measure coverage differently from a local run; CI is the authority, see FR-008.
- `bin/` and `site/` are not in eventline's measured paths today and stay out; see Assumptions.

## Clarifications

### Session 2026-12-25

- Q: Do allow entries name GitHub issues, or the batch in this spec? → A: The batch in this spec, such as `specs/067 batch B4 (lib/parser.js)`; no issues are opened.
- Q: Does the plain-text allow form stay? → A: No. Neither archline nor the root package has an allow list, and the owner wants no backward compatibility, so the only form is `{ "crap": N, "why": "specs/067 batch Bn (file)" }`.
- Q: How are anonymous and same-named functions keyed? → A: Anonymous functions are named by their nearest named enclosing function, and any name repeated within a file gets an ordinal in source order, in every package, so each entry covers exactly one function.
- Q: How is a score compared with a limit? → A: Tier mode compares the one-decimal score shown in the table, as the allow values are; a number after `--max-crap` stays an exact comparison.
- Q: What happens when a batch improves a function without bringing it under its limit? → A: The check prints `measured X, recorded Y: lower the entry`, and the batch lowers the entry.
- Q: Whose measurement is authoritative? → A: CI's: the gate pull request records the values from its first CI run where they differ from the local run, and the measure step pins the full Node version.
- Q: Are per-tier limits, the CI step and the measured paths decided as drafted? → A: Yes, as FR-001, FR-007 and the Assumptions state them.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `scripts/measure.js` MUST accept `--max-crap tier`, which holds each function to the CRAP limit of its own tier from the "Change risk (CRAP)" table (P0 10, P1 15, P2 25) instead of one number.
  Tier mode compares the score rounded to one decimal, as the table shows it; a number after `--max-crap` keeps today's exact comparison.
- **FR-002**: `measure.allow` MUST be a plain object, and each entry `{ "crap": <finite number>, "why": <non-empty text> }`; the whole list is validated when the package is read, and any other form is an error naming the key.
  An entry allows its function only while the function's one-decimal CRAP, in either mode, is at or below `crap`; above it, the check MUST fail with an error naming the recorded value.
- **FR-003**: Every error and note MUST name the limit that applied to that function: the tier's limit under `--max-crap tier`, or the number given.
- **FR-004**: The check MUST print a note, without failing, for an entry whose function is no longer over its limit (remove the entry) and for one whose function measures below the recorded value (`measured X, recorded Y: lower the entry`), and a separate note for a key that matches no function.
  In tier mode the table and the gate agree without a change: the table's "over" rows need no change, because a function at or under its tier's CC and coverage targets cannot pass its CRAP limit (P0: 8² × 0.1³ + 8 = 8.06; P1: 12² × 0.2³ + 12 = 13.15; P2: 15² × 0.3³ + 15 = 21.1), so every row over its CRAP limit is already over on CC or coverage, at any rounding.
- **FR-005**: In every package, an anonymous function nested inside a named function MUST be reported as `(anonymous in <name>)`, where `<name>` is the nearest enclosing function with a name; one with no named function around it keeps `(anonymous, line N)`.
  A name that occurs more than once in a file MUST get ` #n` in source order on every occurrence, starting at 1.
- **FR-006**: `products/eventline/package.json` MUST run `npm run measure` as `node ../../scripts/measure.js . --max-cc 30 --max-crap tier`, with coverage, over its default paths `lib` and `scripts`.
  Its `measure.allow` MUST list exactly the 51 functions in the batch list below, each with its CRAP from the authoritative run as `crap` and its batch as `why`.
- **FR-007**: The CI build job MUST replace the step `No function in lib/ above CC 30` with a step that runs `npm run measure` in `products/eventline`, so the CC 30 ceiling (over `lib` and `scripts`, a superset of today's `lib`) and the tier CRAP limits are checked together, and the job fails on either.
- **FR-008**: The CI build job MUST pin the full Node version it uses today, 22.24.0, so V8 coverage does not drift between runs; the gate pull request MUST take the allow values from its first CI run where they differ from the local run.
- **FR-009**: The gate pull request MUST NOT change any file under `products/eventline/lib/`, `products/eventline/site/` or `products/archline/`.
- **FR-010**: `products/eventline/PERFORMANCE-STANDARDS.md` MUST say what CI enforces (CC 30 and each tier's CRAP limit, with the allow list) and MUST carry today's measurement in its status table.
- **FR-011**: Every batch pull request MUST delete or lower every allow entry it touches and MUST carry this evidence: `npm test` from the root passing with the guarantee goldens and the render text goldens unchanged; `node products/eventline/scripts/bundle-sizes.js --base origin/main` showing every bundle within `bundle-limits.json`; and, when it changes a P0 function, `node products/eventline/scripts/bench.js` tables from before and after.

### Batches

Measured on main at 9b64ab6 with `node scripts/measure.js products/eventline`: 1,400 functions, 51 over their tier's CRAP limit (49 P0, 2 P1), none over 30.
The cause of each function is **complexity** when its CC is above its tier's CRAP limit, because at full coverage CRAP equals CC and only a split brings it down; otherwise it is **coverage**, and tests alone fix it.
Names are as the check reports them after FR-005, confirmed by a run of the new naming.

| Batch | File(s) | Functions (cause: complexity unless marked) | Count |
|---|---|---|---|
| B0 | tests only | Render text goldens: SVG, Mermaid and DOT text of every example, so the renderer batches can show unchanged output; no allow entry | 0 |
| B1 | `lib/rules/profile.js` | `check #1`, `unsourcedEventFields`, `(anonymous in dependencyCycles) #2`, `hotspotProblem`, `acceptIssues` | 5 |
| B2 | `lib/rules/index.js` | `ruleFinding` (coverage), `accepted`, `check` | 3 |
| B3 | `lib/rules/annotations.js`, `core.js`, `flows.js`, `ids.js` | `uncheckedNamespaces`, `(anonymous in branchOrderIssues)`, `flowIssues`, `idIssues`, `idCoverage` | 5 |
| B4 | `lib/parser.js` | `balanced`, `splitTop`, `parseFact`, `parseCommand`, `parsePolicy`, `parseFlow`, `(anonymous in parseSteps) #2`, `parseScenario`, `repeats` | 9 |
| B5 | `lib/diagram/svg.js`, `graph.js`, `index.js` | `shape`, `renderBoard`, `renderGraph`, `render` | 4 |
| B6 | `lib/diagram/export.js` | `toMermaid`, `toDot` | 2 |
| B7 | `lib/diagram/geometry.js`, `layout.js` | `candidates`, `runOptions` (coverage), `lay #1`, `toPixels`, `placeLabels`, `growFor` (coverage), `layering` (coverage) | 7 |
| B8 | `lib/diagram/board.js`, `links.js`, `system.js` | `commandGroups`, `placeViews`, `unusedIds`, `resolve`, `people` | 5 |
| B9 | `lib/scopes.js`, `format.js`, `model.js`, `flows.js`, `comments.js` | `indexOf`, `resolve`, `at #2`, `closeParen` (coverage), `place`, `format`, `finalize`, `connect`, `scenarioOpens` (coverage) | 9 |
| B10 | `lib/commands/deps.js`, `validate.js` (P1) | `run` in `deps.js`, `run` in `validate.js` (coverage) | 2 |

Seven functions are coverage (tests only) and 44 are complexity (split).
B0 comes before B5, B6 and B8; the other batches are independent of each other.

### Key Entities

- **Allow entry**: a key `<file> <function name>` in `measure.allow`, mapped to `{ crap, why }`.
- **Batch**: a set of allowed functions in one file or a few related files, delivered as one pull request that deletes or lowers their entries.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the gate pull request, the CI build job is green, and its measure step prints 51 allowed offenders (49 P0, 2 P1) and no errors.
- **SC-002**: A local, unpushed P0 function with CRAP above 10, and a local change that raises an allowed function above its recorded value, each make `npm run measure` in `products/eventline` exit 1 with an error naming the function.
- **SC-003**: `npm run measure` in `products/archline` and in the root exit 0 before and after the change, and their output differs only in the names of anonymous and same-named functions.
- **SC-004**: `npm test` from the root passes, with tests in `test/measure.test.js` for tier mode and its rounding, the recorded value, the lower-the-entry note, the limit named in messages, enclosing names and ordinals, rejection of a non-object entry, and a check that every eventline allow entry names a batch of this spec.
- **SC-005**: The gzip sizes of every bundle in `bundle-limits.json`, and the guarantee goldens, are the same before and after the gate pull request.
- **SC-006**: When the last batch merges, eventline's `measure.allow` is empty.

## Assumptions

- The measured paths stay `lib` and `scripts`, as the `measure` field already says; `bin/` and `site/` are outside this feature, and adding them is a separate decision.
- The gate checks CRAP and the CC 30 ceiling only; the tier CC and coverage targets stay reported, not enforced, because a function can meet its CRAP limit while missing one of them.
- The measurement is repeatable: two local runs on main gave identical values for all 1,400 functions.
- CI cost: eventline's tests then run three times per build: in the root `npm test`, in the root measure step (which runs the root `npm test` under coverage), and in the new eventline measure step, which adds about 15 seconds.
- No archline or root test pins an anonymous function's name today, so the naming change needs no change there.
