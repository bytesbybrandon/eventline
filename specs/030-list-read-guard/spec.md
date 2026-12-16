# Feature Specification: Warn when a guard reads a field off a list read model

**Feature Directory**: `specs/030-list-read-guard`

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "Issue #129 (https://github.com/bytesbybrandon/eventline/issues/129): warn when a guard reads a field through the alias of a read model declared `@query(returns=list)` or `@query(returns=page)`, because the guard treats a set of rows as one record; leave read models with no `@query` unchecked; keep output unchanged for models without such reads."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Be warned when a guard treats a set of rows as one record (Priority: P1)

A modeler declares `readmodel Matches(swiperId) = [...] => { targetId } @query(returns=list)`, reads it with `from [Matches(swiperId) as m]` and guards on `m.targetId != targetId`.
One key finds a set of matches, so `m.targetId` has no single value, and the guard means nothing the model can show.
`validate` warns, names the command, the read model, its `list` or `page` cardinality and the guard, and points to reading a `one` read model keyed by both values, or deciding from the events instead.

**Why this priority**: This is the defect the ticket is about: a guard that looks precise and cannot be.

**Independent Test**: Check the issue's `Matches` model and read the warning.

**Acceptance Scenarios**:

1. **Given** a command that reads a `@query(returns=list)` read model as `m` and has a guard `m.targetId != targetId`, **When** it is checked, **Then** a `list-read-guard` warning names the command, `Matches`, `list` and the guard, and gives the fix.
2. **Given** the same read model declared `@query(returns=page)`, **When** it is checked, **Then** the warning fires and names `page`.
3. **Given** a read with no alias, **When** a guard reads `Matches.targetId`, **Then** the guard counts as reading a field, as the read model name stands for the read when there is no alias.
4. **Given** a command with `@accept(rule="list-read-guard", reason="...")`, **When** it is checked, **Then** the warning is accepted as for any rule.

---

### User Story 2 - Reads that state one record, or no size, stay quiet (Priority: P1)

A modeler reads a `@query(returns=one)` read model, or a read model with no `@query`, and guards on one of its fields, as in `--[existing.target]--> reject TAKEN`.
No `list-read-guard` warning fires, because the model states one record or states no size at all.

**Why this priority**: The check rests only on what the model states; a warning on unstated size would be a guess.

**Independent Test**: Check every shipped example and docs code block and confirm no `list-read-guard` warning.

**Acceptance Scenarios**:

1. **Given** a guard reading a field of a `@query(returns=one)` read model, **When** it is checked, **Then** no `list-read-guard` warning fires.
2. **Given** a guard reading a field of a read model with no `@query`, **When** it is checked, **Then** no `list-read-guard` warning fires.
3. **Given** a model with no `list` or `page` read in any guard, **When** it is checked, **Then** its findings are the same as before this change.

---

### User Story 3 - Whole-set forms stay quiet (Priority: P2)

A modeler asks a question of the whole set, such as `count(m) > 0` or `liked(m, targetId)`, rather than reading a field of one row.
No `list-read-guard` warning fires, because the guard does not pretend the set is one record.

**Why this priority**: The fix text sends people to these forms or to a `one` read model, so they must be quiet.

**Independent Test**: Check a command whose guard is `count(m) > 0` on a `list` read.

**Acceptance Scenarios**:

1. **Given** a guard `count(m) > 0` on a `list` read aliased `m`, **When** it is checked, **Then** no `list-read-guard` warning fires.
2. **Given** a guard that passes the alias whole to a function, such as `liked(m, targetId)`, **When** it is checked, **Then** no `list-read-guard` warning fires.

---

### Edge Cases

- A `--[default]-->` branch has no condition and never counts; an `always` edge is not a guard and never counts.
- Several guards read fields of the same `list` read: one warning for the read, naming the first such guard.
- One guard reads fields of two `list` reads: one warning for each read.
- An alias inside a longer word, such as `m` inside `mm.targetId` or `room.targetId`, does not count.
- A guard that uses the alias with no dot after it, such as `m == targetId` or `m != null`, stays quiet; this is a limit of this rule; `lagging-guard` counts any use of the alias.
- A policy's `from [...]` reads are not checked, because a policy processes a list read model row by row (see Clarifications).
- A `from [...]` read of a name no read model declares already gets `from-facts` and is not checked here.
- A `@query` whose `returns` is neither `one`, `list` nor `page` already gets `query-returns` and is not checked here.
- A field of a `list` read used only in an event's fields, not in a guard, is out of scope.
- Any word after the dot counts, including `length` or a word the shape does not declare, such as a misspelled field.
- A read that also triggers `lagging-guard` gets both warnings, because a `one` read model keyed by both values fixes this one and can still lag.

## Clarifications

### Session 2026-12-16

- Q: What are the rule's name, severity, profile and category? → A: `list-read-guard`, warn, core, references.
- Q: What counts as a field read? → A: Any `alias.word`, with no exemptions; the fix points to `count(alias)`.
- Q: When the same read also triggers `lagging-guard`, what fires? → A: Both rules fire.
- Q: Are policies checked? → A: No, commands only. A policy processes a list read model row by row, as in the to-do pattern of "Reading through a read model" in docs/LANGUAGE.md, in both the form that starts from the read model and the form that starts on an event and then reads it, so a guard on a field of one row is correct there.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A new core rule `list-read-guard` (warn, category `references`) MUST fire once per command `from [...]` read of a read model declared `@query(returns=list)` or `@query(returns=page)` when at least one guard reads a field through that read.
- **FR-002**: A guard MUST count as reading a field when it contains the read's alias, or the read model's name when there is no alias, as a whole word immediately followed by `.` and a word, where letters, digits, `_` and `-` are word characters, as `lagging-guard` matches words. Any word after the dot counts; no word is exempt.
- **FR-003**: A read model with no `@query`, or with `@query(returns=one)`, MUST NOT be checked.
- **FR-004**: The finding MUST be reported on the line of the statement that reads, MUST name the statement, the read model, its cardinality and the first guard that reads a field, and MUST suggest asking about the whole set with `count(alias)`, reading a `one` read model keyed by both values, or deciding from the events with a `*` fact in `on [...]` and `count(...)`.
- **FR-005**: `@accept(rule="list-read-guard", reason="...")` MUST accept the finding like any other rule.
- **FR-006**: Policies MUST NOT be checked, because a policy processes a list read model row by row. The language reference MUST say so, where it describes reading through a read model.
- **FR-007**: `list-read-guard` MUST fire independently of `lagging-guard`, so one read can get both. `lagging-guard` and `freshness` MUST behave as today. For one read, the `list-read-guard` finding MUST come after that read's `strong-async-read`, `lagging-guard` or `freshness` finding.
- **FR-008**: The rule MUST be in `lib/rules/catalogue.js` with a bad and good example, with `docs/RULES.md` regenerated by `node scripts/build-rules-doc.js` and the site rebuilt by `node scripts/build-site.js`. The language reference MUST say, where it describes `@query(returns, spec)`, that a guard reading a field of a `list` or `page` read is warned, and what to write instead.
- **FR-009**: Every shipped example, every docs code block, and the consistency guide models (`examples/swipe-right*.dsl`, `examples/username.dsl`, `docs/CONSISTENCY.md`) MUST produce no `list-read-guard` warning; a docs block that starts with `// counterexample`, such as the rule's own bad example in `docs/RULES.md`, is meant to warn and is skipped, as `test/docs-examples.test.js` skips it.
- **FR-010**: The library path stays pure. After `node scripts/build-site.js`, `site/eventline.js` MUST stay under the 60,000-byte gzip budget that `test/site.test.js` measures, and the PR MUST state its exact gzip size in bytes.

### Key Entities

- **Set read**: a command's `from [...]` read of a read model declared `@query(returns=list)` or `@query(returns=page)`.
- **Field read**: the alias of a read, or the read model name when there is no alias, followed by `.` and a word, inside a guard.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In `test/list-read-guard.test.js`, which counts only findings whose rule is `list-read-guard` (another rule may land in parallel), the issue's `Matches` model produces exactly one `list-read-guard` warning, the same model with `returns=page` produces one naming `page`, and the same model with `returns=one` or no `@query` produces none.
- **SC-002**: In `test/list-read-guard.test.js`, `count(m) > 0`, `liked(m, targetId)` and `m == targetId` guards produce no `list-read-guard` warning, a policy guarded by a field of a `list` read produces none, and `@accept` with a reason accepts the finding.
- **SC-003**: In `test/list-read-guard.test.js`, no shipped example and no docs code block other than a `// counterexample` produces a `list-read-guard` finding; `test/consistency-guide.test.js` passes unchanged; and `npm test` passes with no golden regenerated.
- **SC-004**: The P0 edit loop stays under 50 ms at 30 kB of DSL, as `node scripts/bench.js` measures, run before and after with both tables in the PR.

## Assumptions

- The check reads only what the model states: the `@query(returns=...)` of the read model and the text of the guard.
- Guards are free text, so no new syntax is needed: `count(alias)` and functions that take the alias whole already parse.
- Existing models that guard on a field of a `list` or `page` read gain a warning; the release note says so.
