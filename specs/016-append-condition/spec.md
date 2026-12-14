# Feature Specification: State a command's append condition and what happens on a conflict

**Feature Directory**: `specs/016-append-condition`

**Created**: 2026-12-14

**Status**: Draft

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
// fragment: dating swipe, syntax per the recommended answers to Q1 and Q4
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
3. **Given** an append condition that names nothing the command reads, **When** the model is parsed or validated, **Then** it is reported on the command's line, naming the unknown name and the names it can use [NEEDS CLARIFICATION: parse error or validate finding; see Q5].
4. **Given** an append annotation on a command that reads nothing (no `on [...]` and no `in Name(key)`), **When** the model is parsed or validated, **Then** it is reported on the command's line [NEEDS CLARIFICATION: parse error or validate finding; see Q5].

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
3. **Given** a command with `in Name(key)` only, **When** it is parsed, **Then** its default append condition is [NEEDS CLARIFICATION: the boundary's events for that key, which is an expected-version check on the stream, or none; see Q2].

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

1. **Given** the dating model, **When** the board is drawn, **Then** the swipe command is marked as protected [NEEDS CLARIFICATION: how; see Q3].
2. **Given** a model with no append or conflict annotation, **When** any diagram is drawn, **Then** it is byte for byte the same as today [NEEDS CLARIFICATION: holds for the recommended Q3 answer only].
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

- A shared tag: `on [swiped-right*(#pair: p), swiped-left*(#pair: p)]` with `@append(#pair)` covers both facts, because both query `pair` [NEEDS CLARIFICATION: Q4].
- Two facts query the same event with different tags, as in the dating model: each is its own item, so the condition can cover one and not the other.
- A plain fact with no tag and no alias: it can be named only by its event name [NEEDS CLARIFICATION: Q4].
- An alias that equals a tag name: resolved as Q4 decides.
- A guard that names no item at all, such as `liked(pairSwipes, targetId)` read as free text: only the names the guard contains are checked, as `lagging-guard` reads guards today, so a guard written as a bare word is not caught.
- A guard that reads a read model in `from [...]`: out of scope for this rule; `lagging-guard` already covers it.
- A command that only reads `from [...]` read models and states `@append`: nothing the command reads can be named, so the append annotation is reported as Q5 decides.
- `@conflict` with no `@append` on a command with tag queries: allowed; the conflict handling applies to the default condition.
- `@conflict` on a command that reads nothing: reported as Q5 decides.
- Widening: the issue says a condition "may be narrowed or widened". This spec lets a condition name only what the command reads; to widen it, read the extra item in `on [...]` [NEEDS CLARIFICATION: Q4].
- A command repeated across several lines, which the board joins into one box: the box shows the condition of each line that states one.

## Clarifications

### Session 2026-12-14

Open questions for the owner, each with options and a recommendation first; answers will be recorded here.

**Q1: What is the syntax for the append condition and for conflict handling?**

- A (recommended): two command annotations, `@append(...)` for the condition and `@conflict(retry=3)` or `@conflict(fail)` for conflict handling. Either may be written without the other. They reuse the annotation parser, sit with `@dedupe` and `@correlate`, and leave the `on [...]` grammar alone.
  `user -> swipeRight(swiperId, targetId) @append(#pair) @conflict(retry=3)`
- B: one annotation carries both: `@append(#pair, retry=3)` or `@append(fail)`. Shorter, but conflict handling on a default condition then needs `@append(retry=3)` with no names, which reads as "an empty condition".
- C: a new clause after `on [...]`: `append [#pair] retry 3`. Reads like a sentence, but adds grammar, highlighter and docs grammar work for no new meaning.

**Q2: Does a classic `in Name(key)` decision imply an expected-version condition on its stream?**

- A (recommended): yes. `in Name(key)` implies a condition over the boundary's events for that key, the classic expected-version check. A command with a tag query or `in Name(key)` is protected by default, and its default covers both, as #84 requires. A command that states neither has no default condition.
  `user -> claimUsername(username, userId) in Username(username)` is protected with no annotation.
- B: yes for `in Name(key)`, and every command with any `on [...]` fact is protected by default, even with no boundary or tag query. Then `request-logged*(userId, window: 60s)` alone counts as a consistency boundary, which contradicts `command-boundary`.
- C: no. `in Name(key)` stays a bracket for the board only; only tag queries are protected by default, and a classic decision is protected only when it writes `@append(Name)`.

**Q3: How does the board or a diagram mark a protected decision?**

- A (recommended): only what the model writes is drawn. A command that states `@append` or `@conflict` gets a note beside today's `checks` and `rejects` notes, such as `append #pair; retry 3`, and the decides-from arrow of an item left out of a narrowed condition gains `not in append` in its label, such as `*, #swiper, window 1d, as today, not in append`. Default protection is not drawn, so models without the annotations draw byte for byte as today. Other diagrams do not change.
- B: as A, and every protected decision, default included, gets a note such as `append: whole read`. Shows the guarantee everywhere it holds, but changes the board for every example with a boundary or tag query and regenerates those goldens.
- C: a new arrow style: decides-from arrows inside the condition are drawn solid, outside dotted. Very visible, but every renderer and the Mermaid, SVG and PNG exports change.
- D: nothing on the board; the condition shows only in `parse -f json` and `validate`.

**Q4: How does an append condition name query items, and what happens when a tag name is shared by several items?**

- A (recommended): `#name` selects every `on` fact that queries that tag, so a shared tag selects all of them, which is what "the pair's swipes" means; a bare name selects the command's `in` boundary when it matches the boundary's name, else the fact with that alias, else every fact of that event. The `#` mirrors the #84 query marker, so a tag and an alias of the same name never collide. The condition names only what the command reads; to widen it, read the extra item in `on [...]`.
  `@append(#pair)`; `@append(#pair, today)`; `@append(Username, #pair)` keeps the boundary and the pair query.
- B: the issue's literal form, `@append(pair)`, bare names only: a name is the boundary name, else an alias, else a tag name selecting every fact that queries it, else an event name. Matches the issue text, but an alias or event that shares a tag's name silently wins.
- C: aliases and the boundary name only: every fact named in a condition needs `as name`. Simplest to resolve, but `@append(pair)` then needs `... as pair` on the fact, and a shared tag must be listed alias by alias.
- D: as A, and a condition may also widen by naming a fact the command does not read, written as a full fact: `@append(#pair, swiped-left*(#pair: sorted(swiperId, targetId)))`. Covers "widened" in the issue literally, at the cost of a second fact parser inside an annotation.

**Q5: What does `validate` check?**

- A (recommended): two new core rules. `guard-outside-append` at warn: a guard that names, by alias or event name, an item outside a written condition, once per guard and item; a deliberate narrowing, such as the issue's daily limit, is acknowledged with `@accept(rule="guard-outside-append", reason="...")`, as any finding is today. `unknown-append-item` at error: a condition name that selects nothing, or `@append` or `@conflict` on a command that reads nothing, as `unknown-boundary` reports an undeclared boundary.
- B: as A, but `guard-outside-append` at info, because narrowing is usually deliberate; the issue's example stays quiet at the default threshold, but a real mistake is easy to miss.
- C: only `unknown-append-item`; no guard check, because writing `@append` is itself the modeler's statement of what is protected. Quietest, but the issue asks to report a guard that reads a query outside the condition.
- D: as A, but unknown names and an `@append` on a command that reads nothing are parse errors on the command's line, as a repeated tag in #84 is. Fails faster, but one bad name then hides every other finding in the model.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The notation MUST accept an append condition on a command, naming which of its read items the write is checked against, including the `in Name(key)` boundary when the command states one. [NEEDS CLARIFICATION: syntax, Q1; how items are named and which name wins on a collision, Q4. Recommended: `@append(#pair, today, Pair)`, where `#name` selects every `on` fact that queries that tag, and a bare name selects the boundary when it is the command's boundary name, else the fact with that alias, else every fact of that event.]
- **FR-002**: A command with no append annotation MUST have a default append condition [NEEDS CLARIFICATION: Q2]. Recommended: a command that states a tag query or `in Name(key)` is protected, and its default covers every `on [...]` fact plus, with `in Name(key)`, the boundary's events for that key (an expected-version check on the stream); a command that states neither, such as the rate limiter's `request-logged*(userId, window: 60s)` read alone, states no consistency scope and has no default condition.
- **FR-003**: The notation MUST accept conflict handling on a command: retry with a positive whole-number bound, or fail to the caller. A retry with no bound, a bound that is not a positive whole number, and any other action MUST be parse errors on the command's line. [NEEDS CLARIFICATION: syntax, Q1; recommended: `@conflict(retry=3)` and `@conflict(fail)`.]
- **FR-004**: A name in the append condition that selects nothing the command reads MUST be reported on the command's line, naming the unknown name and listing the aliases, tags, event names and boundary the command can use [NEEDS CLARIFICATION: Q5; recommended: a validate error `unknown-append-item`, as `unknown-boundary` is, rather than a parse error].
- **FR-005**: The parsed command MUST hold `append` and `conflict` only when they are written: `append` as the list of selected names as written, and `conflict` as `{ action: 'retry', limit }` or `{ action: 'fail' }`. `parse -f json` MUST carry both at `commands[].append` and `commands[].conflict`. A command without them MUST have neither key, so `parse` output is unchanged; the default condition is described in the docs, not added to the output.
- **FR-006**: `validate` MUST report a guard that names an item outside the command's append condition, by its alias or its event name, with a new core rule [NEEDS CLARIFICATION: Q5; severity and how a deliberate narrowing is acknowledged; recommended: warn, acknowledged with `@accept`; working name `guard-outside-append`], once per guard and item, on the command's line. It reads guards as `lagging-guard` does today. It reports nothing for a command with no append annotation.
- **FR-007**: The board MUST mark a command that states an append condition or conflict handling [NEEDS CLARIFICATION: Q3; recommended: a command note such as `append #pair; retry 3`, beside today's `checks` and `rejects` notes, and the decides-from arrow of an item left out of a narrowed condition gains `not in append` in its label]. Other diagrams do not change.
- **FR-008**: The `optional-on` suggestion and the tag query rules of #84 MUST keep working on a command with an append condition.
- **FR-009**: A model with no append or conflict annotation MUST produce byte for byte today's output in every command, format and guarantee golden, except that the `rules` command output and `docs/RULES.md` gain the new rule.
- **FR-010**: Each new rule MUST be in `lib/rules/catalogue.js` with a title, a reason, a fix and a bad and good example, and `docs/RULES.md` MUST be regenerated.
- **FR-011**: The docs MUST add, one sentence per line and with no em dashes: in `docs/LANGUAGE.md`, an "Append conditions" part after Tag queries, the replacement of "A model states the query a decision reads; the append condition that guards its write is not yet part of the notation" in Boundaries, both annotations in the Normative Extension Grammar, and a line in Notes and annotations; in `docs/GLOSSARY.md`, an "Append condition" entry and a link from the boundary and tag query entries; in `docs/EVENT-MODELING.md`, the DCB paragraph and the DCB row of the "Where eventline fits" table name the append condition; in `EVENTLINE-AXI.md`, nothing unless a command's output changes beyond JSON.
- **FR-012**: The playground highlighter, the modeling app editor and the docs site grammar MUST color the new annotations, if they do not already color every annotation.

### Key Entities

- **Append condition**: the query items a command's write is checked against; the write fails when an event matching any of them was appended after the decision read. Default: every item the command reads, per FR-002. Written: a list of names, per Q4.
- **Conflict handling**: `{ action: 'retry', limit }` or `{ action: 'fail' }`; what the command does when its append condition fails.
- **Command**: today's command gains `append` and `conflict`, present only when written.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The dating decision parses with an append condition over `pair` and a bounded retry, and validates with only the accepted `guard-outside-append` finding.
- **SC-002**: Each misuse in FR-003 produces a parse error, and each in FR-004 a finding or parse error as Q5 decides, on the command's line.
- **SC-003**: Each mistake in User Story 4 produces exactly one finding on the command's line.
- **SC-004**: All existing tests and examples pass, and guarantee goldens are unchanged; parse, check and board times stay within the performance budget for the changed functions.

## Assumptions

- The model states the condition; how a store evaluates it (positions, the "after" marker) is not modeled.
- A retry re-runs the whole decision: read, guards and write.
- The version is set at merge, and the release note goes in the PR body.
