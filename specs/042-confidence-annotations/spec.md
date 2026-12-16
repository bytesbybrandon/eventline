# Feature Specification: Check where @confidence is written and which levels it uses

**Feature Directory**: `specs/042-confidence-annotations`

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "Issue #68 (https://github.com/bytesbybrandon/eventline/issues/68): the normative language restricts confidence to event emissions and the levels high, medium and low, but these known semantics are not checked. Report confidence attached to a command, and report an event confidence level outside high, medium and low. Continue accepting unrelated extension annotations. Add targeted checks for the documented confidence annotation rather than restricting every extension annotation. Validate placement, required fields and the level enumeration at useful source lines, and reconcile the confidence examples with the normative grammar. Cover valid emissions and invalid command, boundary, read-model and policy placements."

## Reproduction on main (2026-12-16, eventline-axi 1.20.0, commit 910ae31)

The issue still reproduces.

- `user -> place(id) @confidence(level="banana") --[default]--> [order-placed { id } @confidence(level="banana")]`: `validate -f json` exits 0 with only `command-inputs`, `unknown-actor` and `boundaries` (all info).
  `--profile eventmodeling` and `--profile slicerm` add no confidence finding.
  Mermaid draws `place(id)` and `order-placed` with no trace of either annotation; no diagram or export reads `@confidence` today (`lib/diagram/` never mentions it).
- The parser keeps `@confidence(...)` as written, with no finding, on a command, a boundary, a read model, an event-triggered policy (`order-placed { id } @confidence(level="low") -> clerk -> ship(id)`) and an event declaration (`event order-placed { id } @confidence(level="low")`).
- On a recording, `@confidence` (bare), `@confidence(reason="x")` (no level), `@confidence(level="LOW", colour="red")` and `@confidence(level="banana")` are all kept with no finding.
- `level=low` without quotes is read the same as `level="low"`, as for every annotation.
- An annotation after a policy's command call, `x-done { id } -> clerk -> pack(id) @confidence(level="low")`, is already a parse error ("Expected a statement").
- An annotation on an `on [...]` or `from [...]` fact, such as `on [x-done(id) @confidence(level="low")]`, is dropped by the parser, so `check` cannot see it.
- The `always` edge keeps annotations on its recordings like any branch.

Valid placements in the repository today: `examples/rate-limiter.dsl` (a policy rule's recording, `level="low"`), `test/parser.test.js` (a command branch's recording, `level="low"`).
No example or fixture puts `@confidence` anywhere else, so every model in the repository should keep its findings.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Be told when @confidence is not on a recorded event (Priority: P1)

A modeler writes `@confidence(...)` on a command, boundary, read model, policy trigger or event declaration and runs `validate`.
A finding names the statement at its line and says confidence belongs on the event where it is recorded.

**Why this priority**: docs/LANGUAGE.md normative rule 4 says confidence MUST be on an event emission, not a command; anywhere else it is kept, means nothing and is drawn nowhere.

**Independent Test**: Validate the issue's reproduction model and check for one placement finding at the command's line.

**Acceptance Scenarios**:

1. **Given** `@confidence(...)` on a command, **When** `validate` runs, **Then** one placement finding names the command at its line.
2. **Given** `@confidence(...)` on a boundary, a read model, an event-triggered policy or an event declaration, **When** `validate` runs, **Then** each gets one placement finding at its line.
3. **Given** `@confidence(level="low")` on a recording in a command branch, a policy rule or the `always` edge, **When** `validate` runs, **Then** no placement finding.
4. **Given** any other annotation on those statements, such as `@cost(...)`, `@ops(...)` or an unknown `@team("x")`, **When** `validate` runs, **Then** nothing changes.

---

### User Story 2 - Be told when a confidence level is not high, medium or low (Priority: P1)

A modeler writes `@confidence(level="banana")`, or leaves the level out, on a recording and runs `validate`.
A finding names the event and its level and lists the allowed levels.

**Why this priority**: the grammar allows exactly `high`, `medium` and `low`, and requires a level; any other value says nothing a reader or tool can rely on.

**Independent Test**: Validate the issue's reproduction model and check for one level finding at the recording's branch line.

**Acceptance Scenarios**:

1. **Given** `@confidence(level="banana")` on a recording, **When** `validate` runs, **Then** one level finding names the event and `banana` at the branch's line.
2. **Given** `@confidence` with no arguments, or `@confidence(reason="x")` with no level, **When** `validate` runs, **Then** one level finding says the level is missing.
3. **Given** `level="high"`, `level="medium"` or `level="low"`, with or without `reason` and `asOf`, **When** `validate` runs, **Then** no finding.
4. **Given** `level="LOW"`, **When** `validate` runs, **Then** [NEEDS CLARIFICATION: Q5, are levels case-sensitive?].
5. **Given** the issue's model, where the command and its recording both carry `level="banana"`, **When** `validate` runs, **Then** the command gets one placement finding and the recording one level finding; a misplaced annotation is not also checked for its level.

---

### User Story 3 - Read one consistent definition of @confidence (Priority: P2)

A reader compares the grammar in docs/LANGUAGE.md with its examples and with docs/GLOSSARY.md, docs/EXAMPLES.md and `examples/rate-limiter.dsl`.
They agree on where `@confidence` goes and what `reason` and `asOf` may hold.

**Why this priority**: the examples write `asOf=cache.timestamp` while the grammar allows only `clock.wall()`, `window.floor(...)` or `window.end(...)`, so the grammar or the examples are wrong.

**Independent Test**: Read the grammar's `confidence_fields` and check every `@confidence` example in docs and examples against it.

**Acceptance Scenarios**:

1. **Given** docs/LANGUAGE.md, **When** a reader looks up `@confidence`, **Then** the grammar, normative rule 4 and the new rules say the same placements and levels.
2. **Given** every `@confidence` in docs and examples, **When** read against the grammar, **Then** each one fits it [NEEDS CLARIFICATION: Q6, widen the grammar or change the examples?].

---

### Edge Cases

- A recording with two `@confidence` annotations is kept as a list by the parser; it gets one level finding saying confidence is written more than once. [NEEDS CLARIFICATION: Q5 covers whether this is its own finding.]
- Unknown keys inside a valid confidence, such as `colour="red"`: [NEEDS CLARIFICATION: Q5].
- `level=low` without quotes is accepted like `level="low"`, as the parser does for every annotation.
- `reason` and `asOf` values are not checked.
- A recording has no line of its own, so its findings point at the line of its branch, rule or `always` edge, as `tags-on-recording` does, and the message names the event to tell recordings on one line apart.
- `@confidence` on an `on [...]` or `from [...]` fact is dropped by the parser and stays out of scope; it is the same for every annotation other than freshness and `@optional`, and is noted as follow-up.
- An annotation after a policy's command call is already a parse error and does not change.
- Under `--profile workshop` the rules keep their core severity, as every core rule does.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `check` MUST report `@confidence` written on a command, a boundary, a read model, a policy trigger or an event declaration, at that statement's line, naming the statement, as rule [NEEDS CLARIFICATION: Q3, rule names] with severity [NEEDS CLARIFICATION: Q2, severity].
  [NEEDS CLARIFICATION: Q4, is an event declaration a valid place?]
- **FR-002**: `check` MUST NOT report `@confidence` on a recording in a command branch, a policy rule or the `always` edge for its placement.
- **FR-003**: `check` MUST report a recording's `@confidence` whose `level` is missing or is not one of `high`, `medium` and `low`, at the line of the branch, policy rule or `always` edge, naming the event, as rule [NEEDS CLARIFICATION: Q3] with severity [NEEDS CLARIFICATION: Q2].
- **FR-004**: The checks MUST be validation rules in `lib/rules/core.js`; the parser keeps accepting every placement and level it accepts today. [NEEDS CLARIFICATION: Q1, rule or parse error?]
- **FR-005**: No other annotation is checked or rejected by this feature.
- **FR-006**: The new rules MUST be listed in `lib/rules/catalogue.js` in the `core` profile with a bad and good example, and `docs/RULES.md` regenerated with `node scripts/build-rules-doc.js`.
- **FR-007**: docs/LANGUAGE.md MUST state the placements and levels the rules check, one sentence per line with no em dashes, and its grammar and every `@confidence` example in docs and examples MUST agree (Q6).
- **FR-008**: Existing findings, the board, Mermaid, DOT and SVG output MUST NOT change, and the guarantee goldens MUST NOT change.
- **FR-009**: The checks MUST be linear in the number of statements and recordings, since `lib/rules/` is P0 (PERFORMANCE-STANDARDS.md), and the PR carries `node scripts/bench.js` tables from before and after.

### Key Entities

- **Recording**: one `{ event, fields, payload, annotations? }` in a branch's, policy rule's or `always` edge's `emits`, reached through `Model.recordings(cmd)` and `policy.rules[].emits`.
- **Statement annotations**: `annotations` on a command, boundary, read model (`model.views`), policy and event declaration (`model.declarations`), as the parser keeps them.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The issue's reproduction model gives exactly one placement finding at the command and one level finding at the recording.
- **SC-002**: A model with `@confidence` on each invalid statement gives one placement finding per statement.
- **SC-003**: Every example and fixture in the repository validates with the same findings as on main, and the guarantee goldens do not change.
- **SC-004**: All existing tests pass; new tests in `test/rules.test.js` cover each user story's scenarios.

## Assumptions

- "Event emission" in normative rule 4 means a recording: an event in the `[ ... ]` list of a command branch, a policy rule or the `always` edge.
- Normative rule 6 (stale fallbacks SHOULD carry confidence) is not checked; no model says which reads are stale.
- Diagrams keep not drawing `@confidence`; drawing it is a separate decision.
- The release note names the new rules; the version is set at merge.

## Open questions

1. **Q1 Parse error or validation rule?**
   A (recommended): validation rules, so the model still parses and draws; this matches `tags-on-recording`, `trigger-type` and `query-returns`, which report misplaced or out-of-range annotation values as findings.
   B: parse errors, as for `@conflict`, `@returns` and `@update`; stricter, but a model that parses today would stop parsing.
2. **Q2 Severity?**
   A (recommended): `warn` for both, like `tags-on-recording` and `trigger-type`.
   B: `error` for placement (normative rule 4 says MUST) and `warn` for the level.
   C: `error` for both.
3. **Q3 Rule names?**
   A (recommended): two rules, `confidence-placement` and `confidence-level`, so a tool can filter or `@accept` each one.
   B: one rule `confidence-invalid`, like `accept-invalid` and `hotspot-invalid`.
4. **Q4 Which placements are valid?**
   A (recommended): only recordings (command branches, policy rules, the `always` edge); an event declaration is reported too, because confidence describes one recording, not the event type.
   B: recordings and event declarations.
5. **Q5 What does a valid confidence hold?**
   A (recommended): `level` is required and exactly `high`, `medium` or `low`, lower case; `LOW` is reported; unknown keys and a repeated `@confidence` are reported in the level rule's message as well.
   B: as A, but unknown keys are allowed, so teams can add their own fields.
   C: levels compared without case, unknown keys allowed.
6. **Q6 Reconcile the grammar and the examples (`asOf=cache.timestamp`, `asOf="5m ago"`)?**
   A (recommended): widen the grammar so `asOf` takes any expression or quoted text, and keep the examples, since `asOf` is not checked.
   B: keep the grammar and rewrite the examples to `asOf=clock.wall()`.

## Overlap with other open work

- #66 (boundary invocation arity) likely adds a `core` rule in `lib/rules/core.js` and `lib/rules/catalogue.js` and regenerates `docs/RULES.md`; the overlap is a text merge in those files and no shared logic. A boundary's own `@confidence` is checked here; #66 checks only `in Name(args)`.
- #145 (notes in Mermaid and DOT) and #146 (escaping in Mermaid labels) change export labels; no export reads `@confidence`, so this feature shares no code or goldens with them.
