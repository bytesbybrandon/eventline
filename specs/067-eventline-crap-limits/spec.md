# Feature Specification: Eventline CRAP limits in CI, and a plan to bring every function under them

**Feature Directory**: `specs/067-eventline-crap-limits`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "We wanted to get our CRAP scores down."
Approved scope: a fresh plan from today's measurement, in batches by file, plus a CI check so no eventline function goes over its tier's CRAP limit again, with today's offenders on an allow list until each is fixed, the way the root package already works.
This feature delivers the CI check as one pull request; each reduction batch is planned here and delivered later as its own pull request.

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

### User Story 2 - A batch removes its functions from the allow list (Priority: P1)

A contributor picks up one reduction batch from the plan, brings its functions under their limits, and deletes their entries from the allow list in the same pull request.
If an entry is left behind after its function is fixed, the check says so.

**Why this priority**: the allow list is how the plan's progress is tracked, so it must shrink with each batch and never hold a stale entry unnoticed.

**Independent Test**: Delete one allowed function's offence (for example by adding a test that covers it) and run the check; it prints a note that the entry is no longer needed.

**Acceptance Scenarios**:

1. **Given** an allowed function now under its limit, **When** the check runs, **Then** it prints a note to remove the entry and still exits 0.
2. **Given** a batch pull request, **When** it merges, **Then** its functions are gone from the allow list, the guarantee goldens and render outputs are unchanged, and every bundle is within `bundle-limits.json`.

---

### User Story 3 - The allow list survives unrelated edits (Priority: P2)

A contributor edits `lib/parser.js` above an allowed anonymous callback, which moves it down by some lines.
The check still recognizes the callback and passes.

**Why this priority**: several lanes edit the P0 files at the same time, and a gate that turns red on an unrelated edit gets disabled.

**Independent Test**: Insert a blank line at the top of `lib/rules/core.js` and run the check; it still exits 0.

**Acceptance Scenarios**:

1. **Given** an anonymous function inside a named function, **When** it is reported, **Then** its name is `(anonymous in <enclosing name>)`, which does not change when lines move.
2. **Given** an anonymous function with no named function around it, **When** it is reported, **Then** its name is `(anonymous, line N)` as today.

---

### Edge Cases

- A file holds two functions with the same reported name, such as the two `check` functions in `lib/rules/profile.js`; one allow entry then covers both, each held to the recorded value.
- archline and the root package call the same script with `--max-crap 30` and plain-text allow entries; their output and exit codes do not change.
- A function at exactly its limit, such as CRAP 10.0 at P0, passes; over means strictly above.
- The CI runner's Node 22 may measure a function's coverage slightly differently from a local run; the first CI run of the gate pull request is compared with the local table before the recorded values are trusted.
- `bin/` and `site/` are not in eventline's measured paths today and stay out; see Assumptions.

## Clarifications

### Session 2026-12-25

- Q: Do allow entries name GitHub issues, or the batch in this plan? → A: The batch in this spec, such as `specs/067 batch B4 (lib/parser.js)`; no issues are opened.
- Q: Why keep the plain-text allow form? → A: Only because archline and the root package still use the same script with plain-text entries, and archline is outside this feature; the object form is the one eventline uses.
- Q: Are per-tier limits, recorded values, enclosing names for anonymous functions, the CI step and the measured paths decided as drafted? → A: Yes, as FR-001 to FR-007 and the Assumptions state them.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `scripts/measure.js` MUST accept `--max-crap tier`, which holds each function to the CRAP limit of its own tier from the "Change risk (CRAP)" table (P0 10, P1 15, P2 25) instead of one number.
  A number after `--max-crap` MUST keep working exactly as today.
- **FR-002**: An allow entry MUST be either the plain text used today (allowed at any CRAP), kept only because archline and the root package still use it, or an object `{ "crap": <value>, "why": <text> }`.
  An object entry allows its function only while the function's CRAP, rounded to one decimal as the table shows it, is at or below `crap`; above it, the check MUST fail with an error naming the recorded value.
- **FR-003**: Every error and note MUST name the limit that applied to that function: the tier's limit under `--max-crap tier`, or the number given.
- **FR-004**: An anonymous function nested inside a named function MUST be reported as `(anonymous in <name>)`, where `<name>` is the nearest enclosing function with a name; one with no named function around it keeps `(anonymous, line N)`.
- **FR-005**: `products/eventline/package.json` MUST run `npm run measure` as `node ../../scripts/measure.js . --max-cc 30 --max-crap tier`, with coverage, over its default paths `lib` and `scripts`.
- **FR-006**: Its `measure.allow` MUST list exactly the functions over their tier's CRAP limit on main when the gate merges, each with today's CRAP as `crap` and, as `why`, the batch of this plan that removes it.
- **FR-007**: The CI build job MUST replace the step `No function in lib/ above CC 30` with a step that runs `npm run measure` in `products/eventline`, so the CC 30 ceiling and the tier CRAP limits are checked together, and the job fails on either.
- **FR-008**: The gate pull request MUST NOT change any file under `products/eventline/lib/`, `products/eventline/site/` or `products/archline/`.
- **FR-009**: `products/eventline/PERFORMANCE-STANDARDS.md` MUST say what CI enforces (CC 30 and each tier's CRAP limit, with the allow list) and MUST carry today's measurement in its status table.
- **FR-010**: The plan MUST list reduction batches by file, each naming its functions, the cause of each (coverage, so tests alone fix it, or complexity, so it must be split), and the evidence its pull request carries.
- **FR-011**: Every batch pull request MUST delete its entries from the allow list, keep the guarantee goldens and the render outputs byte-identical, keep every bundle within `bundle-limits.json`, and put `node scripts/bench.js` tables from before and after in its description when it changes a P0 function.

### Key Entities

- **Allow entry**: a key `<file> <function name>` in `measure.allow`, mapped to plain text or to `{ crap, why }`.
- **Batch**: a set of allowed functions in one file or a few related files, delivered as one pull request that deletes their allow entries.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the gate pull request, the CI build job is green, and its measure step prints 51 allowed offenders (49 P0, 2 P1) and no errors, matching the local table.
- **SC-002**: A local, unpushed P0 function with CRAP above 10, and a local change that raises an allowed function above its recorded value, each make `npm run measure` in `products/eventline` exit 1 with an error naming the function.
- **SC-003**: `npm run measure` in `products/archline` and in the root give the same output and exit code before and after the change.
- **SC-004**: `npm test` from the root passes, with tests in `test/measure.test.js` for tier mode, the recorded value, the limit named in messages, the anonymous name, and a check that every eventline allow entry names a batch of this plan.
- **SC-005**: The gzip sizes of every bundle in `bundle-limits.json`, and the guarantee goldens, are the same before and after the gate pull request.
- **SC-006**: When the last batch merges, eventline's `measure.allow` is empty.

## Assumptions

- The measured paths stay `lib` and `scripts`, as the `measure` field already says; `bin/` and `site/` are outside this feature, and adding them is a separate decision.
- The gate checks CRAP and the CC 30 ceiling only; the tier CC and coverage targets stay reported, not enforced, because a function can meet its CRAP limit while missing one of them.
- The measurement is repeatable: two local runs on main gave identical values for all 1,400 functions.
