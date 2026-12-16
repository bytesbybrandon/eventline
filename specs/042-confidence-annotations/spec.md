# Feature Specification: Check where @confidence is written and which levels it uses

**Feature Directory**: `specs/042-confidence-annotations`

**Created**: 2026-12-16

**Status**: Implemented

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

Valid placements in the repository today: `examples/rate-limiter.dsl` and its site copy `site/examples/rate-limiter.dsl` (a policy rule's recording, `level="low"`), `test/parser.test.js` (a command branch's recording, `level="low"`).
No example or fixture puts `@confidence` anywhere else, so every model in the repository should keep its findings.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Be told when @confidence is not on a recorded event (Priority: P1)

A modeler writes `@confidence(...)` on a command, boundary, read model, policy (event-triggered or timer, named or not) or event declaration and runs `validate`.
A finding names the statement at its line and says confidence belongs on the event where it is recorded.

**Why this priority**: docs/LANGUAGE.md normative rule 4 says confidence MUST be on an event emission, not a command; anywhere else it is kept, means nothing and is drawn nowhere.

**Independent Test**: Validate the issue's reproduction model and check for one placement finding at the command's line.

**Acceptance Scenarios**:

1. **Given** `@confidence(...)` on a command, **When** `validate` runs, **Then** one placement finding names the command at its line.
2. **Given** `@confidence(...)` on a boundary, a read model, an event-triggered policy (named or not), a timer policy (`every 5 minutes @confidence(level="low") -> w -> go()`) or an event declaration, **When** `validate` runs, **Then** each gets one placement finding at its line.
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
4. **Given** `level="LOW"`, **When** `validate` runs, **Then** one level finding, because levels are lower case.
5. **Given** the issue's model, where the command and its recording both carry `level="banana"`, **When** `validate` runs, **Then** the command gets one placement finding and the recording one level finding; a misplaced annotation is not also checked for its level.
6. **Given** a valid level with an unknown key, such as `@confidence(level="low", colour="red")`, **When** `validate` runs, **Then** one level finding names the unknown key.
7. **Given** a recording with two `@confidence` annotations, **When** `validate` runs, **Then** one level finding says confidence is written more than once.

---

### User Story 3 - Read one consistent definition of @confidence (Priority: P2)

A reader compares the grammar in docs/LANGUAGE.md with its examples and with docs/GLOSSARY.md, docs/EXAMPLES.md and `examples/rate-limiter.dsl`.
They agree on where `@confidence` goes and what `reason` and `asOf` may hold.

**Why this priority**: the examples write `asOf=cache.timestamp` while the grammar allows only `clock.wall()`, `window.floor(...)` or `window.end(...)`, so the grammar or the examples are wrong.

**Independent Test**: Read the grammar's `confidence_fields` and check every `@confidence` example in docs and examples against it.

**Acceptance Scenarios**:

1. **Given** docs/LANGUAGE.md, **When** a reader looks up `@confidence`, **Then** the grammar, normative rule 4 and the rules `confidence-placement` and `confidence-level` say the same placements and levels, and no docs fragment, in docs/LANGUAGE.md or docs/GLOSSARY.md, shows `@confidence` where `confidence-placement` reports it.
2. **Given** every `@confidence` in docs and examples, **When** read against the grammar, **Then** each one fits it, because the grammar lets `asOf` take any expression or quoted text.

---

### Edge Cases

- A recording with two `@confidence` annotations is kept as a list by the parser; it gets one `confidence-level` finding saying confidence is written more than once, and the values are not checked further.
- Unknown keys inside a confidence, such as `colour="red"`, are reported by `confidence-level`; the known keys are `level`, `reason` and `asOf`.
- A value without a key, written positionally as `@confidence("low")` or in angle brackets as `@confidence<low>` (kept by the parser as a plain string), is reported as `a value without a key` together with `the level is missing`; the message never shows the parser's internal names.
- A key written twice inside one annotation, such as `@confidence(level="low", level="high")`, is invisible to `check` because the parser keeps only the last value; the parser stays unchanged, so this is out of scope and noted as follow-up.
- An automation that starts from read models (`from [ReadModel] -> worker -> command()`) cannot carry statement annotations, so it needs no placement case.
- One confidence with several problems (missing or wrong level and unknown keys) gets one finding whose message names each problem.
- `level=low` without quotes is accepted like `level="low"`, as the parser does for every annotation.
- `reason` and `asOf` values are not checked.
- A recording has no line of its own, so its findings point at the line of its branch, rule or `always` edge, as `tags-on-recording` does, and the message names the event to tell recordings on one line apart.
- `@confidence` on an `on [...]` or `from [...]` fact is dropped by the parser and stays out of scope; it is the same for every annotation other than freshness and `@optional`, and is noted as follow-up.
- An annotation after a policy's command call is already a parse error and does not change.
- Under `--profile workshop` the rules keep their core severity, as every core rule does.

## Clarifications

### Session 2026-12-16

- Q: Parse error or validation rule? → A: Validation rules in the `core` profile; the model still parses and draws.
- Q: Severity? → A: `warn` for both rules.
- Q: Rule names? → A: Two rules, `confidence-placement` and `confidence-level`.
- Q: Which placements are valid? → A: Recordings only (command branches, policy rules, the `always` edge); an event declaration is reported.
- Q: What does a valid confidence hold? → A: `level` is required and exactly `high`, `medium` or `low` in lower case; unknown keys and a repeated `@confidence` are reported.
- Q: Reconcile the grammar and the examples? → A: Widen the grammar so `asOf` takes any expression or quoted text, and keep the examples.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `check` MUST report `@confidence` written on a command, a boundary, a read model, a policy (event-triggered or timer, named or not) or an event declaration, at that statement's line, naming the statement, as rule `confidence-placement` with severity `warn`.
  An event declaration is not a valid place, because confidence describes one recording, not the event type.
- **FR-002**: `check` MUST NOT report `@confidence` on a recording in a command branch, a policy rule or the `always` edge for its placement.
- **FR-003**: `check` MUST report a recording's `@confidence` whose `level` is missing or is not exactly `high`, `medium` or `low` (lower case), that has a key other than `level`, `reason` and `asOf`, or that is written more than once, at the line of the branch, policy rule or `always` edge, naming the event, as one rule `confidence-level` with severity `warn`, one finding per recording.
- **FR-004**: The checks MUST be validation rules in `lib/rules/core.js`; the parser keeps accepting every placement and level it accepts today.
- **FR-005**: No other annotation is checked or rejected by this feature.
- **FR-006**: The two rules MUST be listed in `lib/rules/catalogue.js` in the `core` profile, category `structure`, severity `warn`, after `source-system`, with a bad and good example, and `docs/RULES.md` regenerated with `node scripts/build-rules-doc.js`.
  The entries are:

  | Rule | Title | Why | Fix | Bad example | Good example |
  |---|---|---|---|---|---|
  | `confidence-placement` | @confidence is not on a recorded event | Confidence says how certain one recording of an event is, so it belongs on the event where a command or policy records it. Anywhere else it is kept and means nothing. | Move @confidence to the event in the branch that records it. | `user -> place(id) @confidence(level="low")\n  --[default]--> [order-placed { id }]` | `user -> place(id)\n  --[default]--> [order-placed { id } @confidence(level="low")]` |
  | `confidence-level` | A @confidence that cannot be read | A confidence has one level, high, medium or low, and may add reason and asOf. Any other level or key says nothing a reader or tool can rely on. | Write @confidence(level="low") once, with an optional reason="..." and asOf=... | `user -> place(id)\n  --[default]--> [order-placed { id } @confidence(level="banana")]` | `user -> place(id)\n  --[default]--> [order-placed { id } @confidence(level="low")]` |
- **FR-006a**: The messages MUST be these, where `<what>` names the statement as `command "actor -> name"`, `boundary "Name"`, `read model "Name"`, `policy <who>`, where `<who>` is what `policyWho` in `lib/rules/core.js` gives, as existing policy findings use it (`on "order-placed"` or `on "every 5 minutes"` for an unnamed policy, the bare name such as `Ship` for a named one, so `policy Ship`), or `event declaration "name"`, and `<problems>` lists, joined by `; `, in this order: `a value without a key` (once, for any positional or angle-bracket value), `the level is missing`, `level "<value>" is not high, medium or low`, `unknown key <k>` (one per key, in written order), and `@confidence is written more than once` (which replaces every other problem):
  - `confidence-placement`: `@confidence on <what> means nothing there; confidence belongs on an event where it is recorded, as in [event { ... } @confidence(level="low")].`
  - `confidence-level`: `@confidence on event "<event>" cannot be read: <problems>. Write @confidence(level="high" | "medium" | "low") with an optional reason and asOf.`
- **FR-007**: docs/LANGUAGE.md MUST change as follows, one sentence per line with no em dashes:
  - The grammar's `confidence_fields` becomes the text below, and `time_expr` is removed, because `confidence_fields` was its only user:

    ```text
    confidence_fields = "level=\"" ("high"|"medium"|"low") "\""
                        [ ",reason=\"" text "\"" ]
                        [ ",asOf=" ( expression | "\"" text "\"" ) ]
    ```

    followed by the sentence: `asOf` takes any expression up to the next top-level comma or closing parenthesis, or quoted text.
  - The fragment at docs/LANGUAGE.md line 374, `event-name { payload } @confidence(level="low", reason="stale_read")`, is rewritten as a recording in brackets, `--[guard]--> [event-name { payload } @confidence(level="low", reason="stale_read")]`, so the docs never show a placement `confidence-placement` reports.
  - The docs/GLOSSARY.md fragment near line 408 (`request-logged { userId, requestMinute, requestAt }` with `@confidence(...)` on the next line) is rewritten as a recording in brackets, `--[guard]--> [request-logged { userId, requestMinute, requestAt } @confidence(level="low", reason="stale_quota", asOf=cache.timestamp)]`.
  - The intent: no docs fragment shows `@confidence` in a placement `confidence-placement` reports.
  - Normative rule 4 becomes: `@confidence(...)` MUST be attached to an event where it is recorded, in a command branch, a policy rule or an always edge; it MUST NOT be written on a command, a boundary, a read model, a policy or an event declaration.
  - The `asOf` values in docs/GLOSSARY.md, docs/EXAMPLES.md, docs/INTERVIEW_SIMULATION.md, `examples/rate-limiter.dsl` and `site/examples/rate-limiter.dsl` stay as written, since the widened grammar accepts them.
- **FR-008**: Existing findings, the board, Mermaid, DOT and SVG output MUST NOT change, and the guarantee goldens MUST NOT change.
  Because `lib/` changes, `node scripts/build-site.js` MUST be run and the rebuilt `site/eventline.js` committed; the docs-steward refresh of `.documentation/project.json` is deferred to #97.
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

## Overlap with other open work

- #66 (boundary invocation arity) likely adds a `core` rule in `lib/rules/core.js` and `lib/rules/catalogue.js` and regenerates `docs/RULES.md`; the overlap is a text merge in those files and no shared logic. A boundary's own `@confidence` is checked here; #66 checks only `in Name(args)`.
- #145 (notes in Mermaid and DOT) and #146 (escaping in Mermaid labels) change export labels; no export reads `@confidence`, so this feature shares no code or goldens with them.
