# Feature Specification: State a command's append condition and what happens on a conflict

**Feature Directory**: `specs/016-append-condition`

**Created**: 2026-12-14

**Status**: Clarified

**Input**: User description: "Issue #85 (https://github.com/bytesbybrandon/eventline/issues/85): State a command's append condition and what happens on a conflict."
The DCB guarantee comes from the append condition: the write fails if an event matching the decision's query was appended after the decision read.
When two people swipe on each other at the same moment, one write fails, retries, sees the other swipe, and records the match exactly once.
A model cannot state this today, so it cannot claim the guarantee or show where it holds.
#84 (merged) lets a command read events by tag in `on [...]`; each fact is one query item, and the tag queries a decision reads are its consistency boundary.
This ticket adds the write side: an optional append condition on a command, with a default, and what the command does when the condition fails.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - State the append condition of a decision (Priority: P1)

A modeler of a dating app says the swipe decision's write is checked against the pair's swipes only, so the swiper's daily-limit query does not make concurrent swipes on other people conflict.
The parsed command holds which query items the append condition covers.

**Why this priority**: This is the feature; without it a model cannot claim the DCB guarantee.

**Independent Test**: Parse the dating model below and confirm the command's append condition covers the `pair` item and not the `today` item.

```text
// fragment: dating swipe
event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)

user -> swipeRight(swiperId, targetId) @append(#pair) @conflict(retry=3)
  @accept(rule="guard-outside-append", reason="The daily limit may overshoot by a few swipes")
  on [swiped-right*(#pair: sorted(swiperId, targetId)) as pairSwipes, swiped-right*(#swiper: swiperId, window: 1d) as today]
  --[count(today) >= 100]--> reject DAILY_LIMIT
  --[liked(pairSwipes, targetId)]--> [swiped-right { swiperId, targetId }, pair-matched { swiperId, targetId }]
  --[default]--> [swiped-right { swiperId, targetId }]
```

**Acceptance Scenarios**:

1. **Given** the model above, **When** it is parsed, **Then** the command's append condition covers the first `on` fact and not the second.
2. **Given** a command with tag queries and no append annotation, **When** it is parsed and validated, **Then** its append condition is the default of FR-002 and every output is byte for byte the same as today.
3. **Given** an append condition that names nothing the command reads, **When** the model is validated, **Then** one `unknown-append-item` error on the command's line names the unknown name and the names it can use.
4. **Given** `@append` or `@conflict` on a command that reads nothing (no `on [...]` and no `in Name(key)`), **When** the model is validated, **Then** one `unknown-append-item` error on the command's line says the command reads nothing to protect.

---

### User Story 2 - State what happens on a conflict (Priority: P1)

A modeler says the swipe retries up to three times when its append condition fails, and a payment fails straight back to the caller.

**Why this priority**: The issue's guarantee, "records the match exactly once", depends on the retry.

**Independent Test**: Parse one command with a bounded retry and one that fails to the caller; confirm each holds its conflict handling.

**Acceptance Scenarios**:

1. **Given** `@conflict(retry=3)`, **When** it is parsed, **Then** the command's conflict handling is retry with a bound of 3.
2. **Given** `@conflict(fail)`, **When** it is parsed, **Then** the command's conflict handling is fail to the caller.
3. **Given** a retry with no bound, a bound that is not a positive whole number, or an unknown action, **When** the model is parsed, **Then** parsing fails on the command's line, naming the allowed forms.
4. **Given** a command with no conflict annotation, **When** it is parsed, **Then** its conflict handling is not stated and nothing is drawn for it.

---

### User Story 3 - Keep classic single-stream decisions meaningful (Priority: P1)

A modeler keeps writing `in Name(key)` for stream-per-aggregate decisions.
Whether that implies an expected-version check on the stream decides what a classic decision's default append condition is.

**Why this priority**: The issue asks for this decision, and #84 requires the default append condition of a command with both `in Name(key)` and tag queries to cover both.

**Independent Test**: Validate an existing example with `in Name(key)` and a model that mixes both styles.

**Acceptance Scenarios**:

1. **Given** any existing example, **When** it is parsed, validated and drawn, **Then** every output is unchanged, except the reworded docs and rules output FR-009 lists.
2. **Given** a command with both `in Name(key)` and tag queries and no append annotation, **When** it is parsed, **Then** its default append condition covers the boundary's events and every tag query item.
3. **Given** a command with `in Name(key)` only, **When** it is parsed, **Then** its default append condition is the boundary's events for that key, an expected-version check on the stream.

---

### User Story 4 - Be told when a guard relies on a read the write does not check (Priority: P1)

A modeler narrows the append condition and leaves out a query a guard reads.
`validate` reports the guard, because two concurrent requests can both pass it.

**Why this priority**: The issue asks for this check; it is how a model shows where the guarantee does not hold.

**Independent Test**: Validate the dating model without its `@accept` and confirm one finding for the `today` guard.

**Acceptance Scenarios**:

1. **Given** the dating model without `@accept`, **When** it is validated, **Then** one finding on the command's line names the guard `count(today) >= 100`, the item `today` and the append condition.
2. **Given** the dating model as written, **When** it is validated, **Then** the finding is listed as accepted with its reason, as `@accept` does today.
3. **Given** a command with no append annotation, **When** it is validated, **Then** this rule reports nothing, because the default covers the whole read.
4. **Given** a guard that names an event read by two facts, one inside the condition and one outside, **When** the model is validated, **Then** the guard is reported, because the event name reads both facts.

---

### User Story 5 - See a protected decision on the board (Priority: P2)

A reader opens the board and sees which decisions state an append condition and how they handle a conflict, without reading the source.

**Why this priority**: The issue asks how a diagram or the board marks a protected decision.

**Independent Test**: Draw the board for the dating model and inspect the swipe command box and its decides-from arrows.

**Acceptance Scenarios**:

1. **Given** the dating model, **When** the board is drawn, **Then** the swipe command has the note `append #pair; retry 3`, and the decides-from arrow from `swiped-right` reads `*, #pair, as pairSwipes; *, #swiper, window 1d, as today, not in append`.
2. **Given** a model with no append or conflict annotation, **When** any diagram is drawn, **Then** it is byte for byte the same as today, because default protection is not drawn.
3. **Given** the dating model, **When** `parse -f json` runs, **Then** the command carries its append condition and conflict handling as FR-005 states.

---

### User Story 6 - Read about append conditions in the docs (Priority: P3)

The docs explain the append condition, its default, how to narrow it, conflict handling, and the new check.

**Why this priority**: The language reference is how people learn the notation; it follows the behavior.

**Independent Test**: Read the sections and run their examples through the docs examples check.

**Acceptance Scenarios**:

1. **Given** the language reference, **When** a reader looks up Boundaries and Tag queries, **Then** the append condition and conflict handling are explained with a working example that parses and checks.

---

### Edge Cases

- A shared tag: `on [swiped-right*(#pair: p), swiped-left*(#pair: p)]` with `@append(#pair)` covers both facts, because both query `pair`.
- Two facts query the same event with different tags, as in the dating model: each is its own item, so the condition can cover one and not the other.
- A plain fact with no tag and no alias: it can be named only by its event name, which selects every fact of that event.
- An alias that equals a tag name: no collision, because a tag is always written `#name`. A bare name that is both the boundary name and an alias or event name selects the boundary; one that is both an alias and an event name selects the aliased fact.
- A guard that names no item at all, such as `liked(pairSwipes, targetId)` read as free text: only the names the guard contains are checked, as `lagging-guard` reads guards today, so a guard written as a bare word is not caught.
- A guard that reads a read model in `from [...]`: out of scope for this rule; `lagging-guard` already covers it.
- A command that only reads `from [...]` read models and states `@append`: nothing the command reads can be named, so `unknown-append-item` reports it.
- `@conflict` with no `@append` on a command with tag queries: allowed; the conflict handling applies to the default condition.
- `@conflict` on a command that reads nothing: `unknown-append-item` reports it.
- Widening: the issue says a condition "may be narrowed or widened". A condition names only what the command reads; to widen it, read the extra item in `on [...]`.
- A command repeated across several lines, which the board joins into one box: the box shows the condition of each line that states one.

## Clarifications

### Session 2026-12-14

- Q: What is the syntax for the append condition and for conflict handling? → A: Two command annotations, `@append(...)` for the condition and `@conflict(retry=N)` or `@conflict(fail)` for conflict handling; either may be written without the other.
- Q: Does a classic `in Name(key)` decision imply an expected-version condition on its stream? → A: Yes. A command with a tag query or `in Name(key)` is protected by default, over every `on` fact plus the boundary's events for that key. A command with neither has no default condition.
- Q: How does the board or a diagram mark a protected decision? → A: Only what is written is drawn: a command note such as `append #pair; retry 3`, and `not in append` on the decides-from label of each fact left out of a written condition. Default protection is not drawn, so existing boards stay byte for byte the same; other diagrams do not change.
- Q: How does an append condition name query items, and what about a shared tag name? → A: `#name` selects every fact that queries that tag, so a shared tag covers all of them. A bare name resolves to the boundary name, then an alias, then every fact of that event. A condition names only what the command reads; to widen it, read the extra item in `on [...]`.
- Q: What does `validate` check? → A: Two core rules: `guard-outside-append` at warn, a guard that names an item outside a written condition, acknowledged with `@accept` when deliberate; and `unknown-append-item` at error, a condition name that selects nothing, or `@append` or `@conflict` on a command that reads nothing.
- Q: Smaller calls made in drafting, confirmed by the owner → A: A retry re-runs the whole decision; how a store checks "appended after the read" is not modeled; a read model in `from [...]` stays the job of `lagging-guard`; a guard written as a bare word is not caught, as with `lagging-guard`.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The notation MUST accept an append condition on a command as the annotation `@append(name, ...)`, naming which of its read items the write is checked against. `#name` selects every `on` fact that queries that tag. A bare name selects the command's `in` boundary when it equals the boundary's name, else the fact with that alias, else every fact of that event. Example: `@append(#pair, today)`, `@append(Username, #pair)`. A condition names only items the command reads. `@append` with no names is a parse error on the command's line.
- **FR-002**: A command that states a tag query or `in Name(key)` MUST be protected by default: with no `@append`, its append condition covers every `on [...]` fact plus, with `in Name(key)`, the boundary's events for that key, which is an expected-version check on the stream. A command that states neither, such as one reading only `request-logged*(userId, window: 60s)`, states no consistency scope and has no default condition.
- **FR-003**: The notation MUST accept conflict handling on a command as `@conflict(retry=N)`, retry with a positive whole-number bound, or `@conflict(fail)`, fail to the caller. Either annotation may be written without the other; `@conflict` without `@append` applies to the default condition. A retry with no bound, a bound that is not a positive whole number, any other action, and more than one `@append` or `@conflict` on one command MUST be parse errors on the command's line.
- **FR-004**: `validate` MUST report, with a new core rule `unknown-append-item` at error, on the command's line: once per name in `@append` that selects nothing the command reads, naming it and listing the aliases, tags, event names and boundary the command can use; and once for `@append` or `@conflict` on a command that reads nothing, meaning no `on [...]` fact and no `in Name(key)`.
- **FR-005**: The parsed command MUST hold `append` and `conflict` only when they are written: `append` as the list of selected names as written, and `conflict` as `{ action: 'retry', limit }` or `{ action: 'fail' }`. `parse -f json` MUST carry both at `commands[].append` and `commands[].conflict`. A command without them MUST have neither key, so `parse` output is unchanged; the default condition is described in the docs, not added to the output.
- **FR-006**: `validate` MUST report a guard that names an item outside the command's written append condition, by its alias or its event name, with a new core rule `guard-outside-append` at warn, once per guard and item, on the command's line. A guard that names an event read by facts both inside and outside the condition is reported. It reads guards as `lagging-guard` does today. It reports nothing for a command with no `@append`. A deliberate narrowing is acknowledged with `@accept(rule="guard-outside-append", reason="...")`.
- **FR-007**: The board MUST draw only what is written. A command that states `@append` or `@conflict` gets a note beside today's `checks` and `rejects` notes: `append` followed by its names as written, joined with `, `, when `@append` is written, and `retry N` or `fail` when `@conflict` is written, the two joined with `; `, such as `append #pair; retry 3`, or `retry 3` alone. The decides-from label of each `on` fact left out of a written condition ends with `not in append`. Default protection is not drawn. Other diagrams do not change.
- **FR-008**: The `optional-on` suggestion and the tag query rules of #84 MUST keep working on a command with an append condition.
- **FR-009**: A model with no append or conflict annotation MUST produce byte for byte today's output in every command, format and guarantee golden, except that the `rules` command output and `docs/RULES.md` gain the new rule.
- **FR-010**: Each new rule MUST be in `lib/rules/catalogue.js` with a title, a reason, a fix and a bad and good example, and `docs/RULES.md` MUST be regenerated.
- **FR-011**: The docs MUST add, one sentence per line and with no em dashes: in `docs/LANGUAGE.md`, an "Append conditions" part after Tag queries, the replacement of "A model states the query a decision reads; the append condition that guards its write is not yet part of the notation" in Boundaries, both annotations in the Normative Extension Grammar, and a line in Notes and annotations; in `docs/GLOSSARY.md`, an "Append condition" entry and a link from the boundary and tag query entries; in `docs/EVENT-MODELING.md`, the DCB paragraph and the DCB row of the "Where eventline fits" table name the append condition; in `EVENTLINE-AXI.md`, nothing unless a command's output changes beyond JSON.
- **FR-012**: The playground highlighter, the modeling app editor and the docs site grammar MUST color the new annotations, if they do not already color every annotation.

### Key Entities

- **Append condition**: the query items a command's write is checked against; the write fails when an event matching any of them was appended after the decision read. Default: every item the command reads, per FR-002. Written: a list of names, resolved as FR-001 states.
- **Conflict handling**: `{ action: 'retry', limit }` or `{ action: 'fail' }`; what the command does when its append condition fails.
- **Command**: today's command gains `append` and `conflict`, present only when written.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The dating decision parses with an append condition over `pair` and a bounded retry, and validates with only the accepted `guard-outside-append` finding.
- **SC-002**: Each misuse in FR-001 and FR-003 produces a parse error, and each in FR-004 one `unknown-append-item` error, on the command's line.
- **SC-003**: Each mistake in User Story 4 produces exactly one finding on the command's line.
- **SC-004**: All existing tests and examples pass, and guarantee goldens are unchanged; parse, check and board times stay within the performance budget for the changed functions.

## Assumptions

- The model states the condition; how a store evaluates it (positions, the "after" marker) is not modeled.
- A retry re-runs the whole decision: read, guards and write.
- The version is set at merge, and the release note goes in the PR body.
