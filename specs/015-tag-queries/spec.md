# Feature Specification: Query events by tag in a decision, with several queries per decision

**Feature Directory**: `specs/015-tag-queries`

**Created**: 2026-12-14

**Status**: Approved

**Input**: User description: "Issue #84 (https://github.com/bytesbybrandon/eventline/issues/84): Query events by tag in a decision, with several queries per decision."
Today a command reads one boundary, `in Name(key)`, and `on [...]` lists events by name with arguments the checker does not tie to that key.
A DCB decision instead reads one or more tag queries, and the store checks exactly those on append.
A dating app's swipe needs two at once: the pair's swipes to detect a match, and the swiper's swipes today for the daily limit.
#83 (merged) lets an event declaration carry tags, such as `event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)`.
This ticket lets `on [...]` query events by those tags.
#85 (append conditions, such as `@append(pair)`) builds on this query and is out of scope, but the query shape must leave room for it.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Query events by tag in a decision (Priority: P1)

A modeler of a dating app writes the swipe decision with two tag queries: the pair's right swipes, to detect a match, and the swiper's right swipes in the last day, for the daily limit.
The parsed command holds each query's event, its tags with their values, and its window.

**Why this priority**: This is the feature; #85 cannot be written without it.

**Independent Test**: Parse the dating model below and confirm the command's two `on` facts each carry the tags they query.

```text
// fragment: dating swipe
event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)

user -> swipeRight(swiperId, targetId)
  on [swiped-right*(#pair: sorted(swiperId, targetId)), swiped-right*(#swiper: swiperId, window: 1d) as today]
  --[count(today) >= 100]--> reject DAILY_LIMIT
  --[default]--> [swiped-right { swiperId, targetId }]
```

**Acceptance Scenarios**:

1. **Given** the model above, **When** it is parsed, **Then** the first `on` fact has the tag `pair` with the value `sorted(swiperId, targetId)`, and the second has the tag `swiper` with the value `swiperId`, the window `1d` and the alias `today`.
2. **Given** a fact with no tag reference, such as `request-logged*(userId, window: 60s)`, **When** it is parsed, **Then** it has no tags and every output is byte for byte the same as today.
3. **Given** a fact that references the same tag twice, **When** the model is parsed, **Then** parsing fails on the command's line, saying a tag is queried once per fact.
4. **Given** a tag value in a query that is neither one name nor `sorted(...)` of names, **When** the model is parsed, **Then** parsing fails on the command's line, naming the allowed forms.
5. **Given** a fact that queries a tag together with plain arguments, such as `swiped-right*(#swiper: swiperId, targetId)`, **When** it is parsed, **Then** the tag is read as a tag and `targetId` stays a plain argument, as today.
6. **Given** a tag marker in a read model's sources or a policy's `from [...]`, such as `readmodel Swipes(u) = [swiped-right*(#swiper: u)] => { n }`, **When** the model is parsed, **Then** parsing fails on that line, saying tags are queried only in a command's `on [...]`.

---

### User Story 2 - Keep classic single-stream decisions valid (Priority: P1)

A modeler keeps writing `in Name(key)` for stream-per-aggregate decisions, and may model some decisions with tag queries in the same model.

**Why this priority**: The issue requires both styles to stay valid.

**Independent Test**: Validate an existing example with `in Name(key)` and a model that mixes both styles; confirm no new findings for the classic commands.

**Acceptance Scenarios**:

1. **Given** any existing example, **When** it is parsed, validated and drawn, **Then** every output is unchanged except the reworded `boundaries` and `command-boundary` messages (FR-009).
2. **Given** a command with tag queries and no `in Name(key)`, in a model that declares boundaries, **When** the model is validated, **Then** `command-boundary` does not ask it to add one, because its tag queries are its consistency boundary.
4. **Given** a model with commands but no `boundary` declaration, where some command has a tag query, **When** the model is validated, **Then** the `boundaries` finding ("No boundary declared") does not appear.
3. **Given** a command with both `in Name(key)` and tag queries, **When** the model is validated, **Then** both are kept and no finding is added: the decision reads the boundary's events and the tag query items together.

---

### User Story 3 - Be told when a tag query cannot work (Priority: P1)

A modeler queries a tag the event does not declare, or computes a tag value from something the command does not have.
`validate` reports it on the command's line.

**Why this priority**: The issue asks for both checks; a query on a tag the store does not hold, or with a value the command cannot compute, reads nothing.

**Independent Test**: Validate one model per mistake and confirm one finding each.

**Acceptance Scenarios**:

1. **Given** `swiped-right*(#match: matchId)` where `swiped-right` declares no tag `match`, **When** the model is validated, **Then** one finding names the tag, the event and the tags it does declare.
2. **Given** `swiped-right*(#pair: sorted(swiperId, otherId))` in a command whose inputs do not include `otherId`, **When** the model is validated, **Then** one finding names `otherId`, the tag and the command.
3. **Given** a tag query on an event that is never declared, **When** the model is validated, **Then** one finding says to declare the event with its tags.
4. **Given** the dating model above, **When** it is validated, **Then** no tag query finding appears.

The findings are `unknown-tag-query` (scenarios 1 and 3) and `unsourced-tag-query` (scenario 2), core profile, warn.
Command inputs are its parameters, its `in` boundary arguments and its annotation keys, meaning the names its `@dedupe` and `@correlate` annotations give, as `unsourced-event-field` counts them; names read from `on [...]` or `from [...]` do not count, because a query is computed before anything is read.

---

### User Story 4 - See tag queries on the board and in the outputs (Priority: P2)

A modeler opens the board for the dating model and sees which tags each decision reads.
An agent runs `parse -f json` and reads the tags of each `on` fact.

**Why this priority**: A decision's consistency scope is the point of the board; a reader must see it without reading the source.

**Independent Test**: Draw the board for the dating model and inspect the decides-from arrows; run `parse -f json` and inspect `commands[].on[]`.

**Acceptance Scenarios**:

1. **Given** the dating model, **When** `parse -f json` runs, **Then** each tag-querying `on` fact has `tags` as a list of `{ name, expr, fields }`, the same shape as a declaration's tags.
2. **Given** the dating model, **When** the board is drawn, **Then** the decides-from arrow from `swiped-right` to `swipeRight` is labelled `*, #pair; *, #swiper, window 1d, as today`, and no new group or bracket is drawn.
3. **Given** the dating model, **When** any other diagram is drawn, **Then** it is the same as for the model without tag queries.
4. **Given** the board exported as Mermaid, **When** a decides-from label holds `#pair`, **Then** the `#` is escaped so Mermaid shows it as written and does not read `#pair;` as an entity.
5. **Given** a model with no tag queries, **When** any output is produced, **Then** it is byte for byte the same as today, except as FR-009 lists.

---

### User Story 5 - Read about tag queries in the docs (Priority: P3)

The docs explain how to query by tag, how several queries combine, what the checks report, and how `in Name(key)` relates.

**Why this priority**: The language reference is how people learn the notation; it follows the behavior.

**Independent Test**: Read the sections and run their examples through the docs examples check.

**Acceptance Scenarios**:

1. **Given** the language reference, **When** a reader looks up Absence checks and Boundaries, **Then** tag queries are explained with a working example that parses and checks with no errors.

---

### Edge Cases

- A query names a tag that shares a field's name, such as `@tags(swiperId)`: the marker keeps the tag and a plain argument named `swiperId` apart.
- A tag marker with no value, such as `#swiper` alone: a parse error on the command's line, saying a tag query is written `#name: value`.
- Several event types with one tag: the fact is repeated per type, `on [swiped-right*(#pair: p), swiped-left*(#pair: p)]`.
- Two facts query the same event with different tags, as in the dating model: each is its own query, and the board joins their labels on one arrow, as it does today for repeated facts.
- A plain fact (no `*`) with a tag query: it keeps its meaning from Absence checks, at least one matching event must exist.
- A tag query with `window:`: the window narrows the query as today; `window` cannot be a tag name (#83), so it never collides.
- A tag query in a read model's `[...]` sources or a policy's `from [...]`: out of scope; tag markers there are a parse error naming `on [...]` as the only place.
- A `sorted(...)` value whose names come in another order than the declaration's: allowed, because `sorted` does not depend on argument order (#83 FR-005).

## Clarifications

### Session 2026-12-14

- Q: How does a query mark a tag reference? → A: A `#` prefix with a value, `#pair: sorted(swiperId, targetId)`; no bare `#name` shorthand. The parser takes tag entries out of `args`, so the existing argument reader, which splits `args` on commas, never sees them and `unsourced-event-field` does not take a tag name or a name inside `sorted(...)` as a supplied name.
- Q: How does a query name several tags and several event types? → A: One fact is one query item; tags inside a fact must all match; separate facts are separate items, matched as any of them; several types repeat the fact. A fact may mix tags with plain arguments, which keep today's meaning. A tag marker in a read model's sources, a policy's `from [...]` or a command's `from [...]` is a parse error.
- Q: Can a boundary declaration name a tag query? → A: Not in this ticket. A command may use `in Name(key)`, tag queries, or both, and tag queries alone satisfy `command-boundary`. Naming a query can be added later without breaking models.
- Q: Does a tag query count as a stated consistency scope? → A: Yes. In DCB there are no fixed streams; a decision's consistency boundary is the query it reads, event types plus tags, enforced at write time by an append condition over that same query. So a tag query is the decision's boundary: `command-boundary` is satisfied by an `in` boundary or a tag query, and `boundaries` fires only when no boundary is declared and no command has a tag query. Until #85 the model states the read but not yet the append check; #85's default append condition is the whole query.
- Q: What does a command with both `in Name(key)` and tag queries read? → A: Both: the boundary's events plus the tag query items.
- Q: What does `validate` check? → A: Two new core rules at warn: `unknown-tag-query`, a tag the queried event does not declare or an undeclared event; and `unsourced-tag-query`, a value name that is not a command input. Inputs are the command's parameters, its `in` boundary arguments and its annotation keys.
- Q: How does the board show a tag query? → A: The decides-from arrow label adds each queried tag name as `#name`; no bracket or group is drawn, and the other diagrams do not change.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The notation MUST accept tag references inside an `on [...]` fact's argument list, each written `#name: value` with no space between `#` and the name. Tag entries MAY appear anywhere in the argument list, in any order with plain arguments and `window:`, such as `swiped-right*(targetId, #swiper: swiperId, window: 1d)`. A `#` marker with no value is a parse error on the command's line. Plain arguments keep today's unchecked meaning. A `#` tag reference in a read model's sources, a policy's `from [...]` or a command's `from [...]` MUST be a parse error on that line, saying tags are queried only in a command's `on [...]`.
- **FR-002**: A query tag value MUST use the closed set from #83: one name, or `sorted(name, name, ...)` of two or more names. Any other form, a repeated tag in one fact, a name after `#` that does not match #83's tag name rule `[A-Za-z_][A-Za-z0-9_]*` (including a space after `#`), and the tag name `window` MUST be parse errors on the command's line.
- **FR-003**: The parsed `on` fact MUST hold `tags` as a list of `{ name, expr, fields }` in written order, the shape of a declaration's tags, and its `args` MUST hold only the remaining plain arguments and window, in written order, rejoined with `, `, so existing argument readers see no tag text; a fact whose arguments are all tags has `args` `''`. `tags` MUST be omitted when the fact has none.
- **FR-004**: Several tags in one fact MUST mean an event matches all of them; separate facts in one `on [...]` MUST be separate query items of the same decision, matched as any of them. Several event types are queried by repeating the fact; there is no type union syntax.
- **FR-005**: `in Name(key)` MUST keep its meaning and outputs. A tag query is a decision's consistency boundary: in DCB there are no fixed streams, and the boundary is the query a decision reads (event types plus tags), enforced at write time by an append condition over that same query. So a command with at least one tag query MUST NOT get the `command-boundary` finding, and the `boundaries` finding MUST fire only when the model declares no boundary and no command has a tag query. The catalogue reason and fix and the message of both rules MUST say "a boundary or a tag query", and `docs/RULES.md` MUST be regenerated. A command MAY combine `in Name(key)` with tag queries, and then reads both: the boundary's events and the tag query items. A boundary declaration does not name a tag query in this ticket.
- **FR-006**: `validate` MUST report a queried tag the queried event does not declare, and a name in a query value the command cannot supply, on the command's line, with two new rules in the core profile at warn: `unknown-tag-query`, once per queried tag the event does not declare, or once per fact when the event is not declared, saying to declare it with its tags; and `unsourced-tag-query`, once per tag and missing name, for a value name that is not one of the command's parameters, `in` boundary arguments or annotation keys (the names its `@dedupe` and `@correlate` annotations give).
- **FR-007**: `parse -f json` MUST carry each fact's `tags` at `commands[].on[].tags`. `parse` and `commands` in TOON and text are unchanged.
- **FR-008**: The board's decides-from arrow label MUST add each queried tag as `#name` after the `*` and before the window and alias, such as `*, #swiper, window 1d, as today`. No group or bracket is added for tag queries, and the other diagrams do not change. The Mermaid export MUST escape `#` in labels in `q()` of `lib/diagram/export.js`, because Mermaid reads `#name;` as an entity.
- **FR-008a**: The `optional-on` suggestion, which rewrites a plain fact as its `*` form, MUST keep the fact's tags, such as `swiped-right*(#pair: sorted(swiperId, targetId))`.
- **FR-009**: A model with no tag queries MUST produce byte for byte today's output in every command, format and guarantee golden, with two exceptions: the `rules` command output and `docs/RULES.md` gain the two new rules and the reworded `boundaries` and `command-boundary` text; and `validate` output and the guarantee goldens that hold a `boundaries` or `command-boundary` message show the reworded message, regenerated on purpose.
- **FR-010**: Each new rule MUST be in `lib/rules/catalogue.js` with a title, a reason, a fix and a bad and good example, and `docs/RULES.md` MUST be regenerated.
- **FR-011**: The docs MUST add, one sentence per line and with no em dashes: in `docs/LANGUAGE.md`, a tag query part under Absence checks, a sentence in Boundaries on how `in Name(key)` and tag queries relate, the query in the Normative Extension Grammar, and an update to the Tags part that removes "The board and the diagrams do not draw tags yet, and commands do not query them yet" (around `docs/LANGUAGE.md:516`); a sentence in Boundaries stating that a tag query is a decision's boundary in DCB, and why; in `docs/GLOSSARY.md`, a "Tag query" entry and an update to "Tag"; in `docs/GLOSSARY.md`, the boundary entry says a tag query is also a decision's boundary; in `docs/EVENT-MODELING.md`, the DCB sentence and the DCB row of the "Where eventline fits" table (around line 93) name tag queries in `on [...]` beside `in Boundary(key)`; in `EVENTLINE-AXI.md`, nothing unless a command's output changes beyond JSON.
- **FR-012**: The playground highlighter, the modeling app editor and the docs site grammar MUST color the `#name` tag marker, if they do not already.

### Key Entities

- **Tag query**: `{ name, expr, fields }` on an `on` fact: a tag name the queried event declares; `expr`, the value normalized as #83's `parseTags` does (one name as written, or `sorted(a, b)` with one space after each comma); and `fields`, every name the value reads, whether or not it is a command input, without repeats, in written order.
- **On fact**: today `{ name, wildcard, args, freshness?, optional?, alias? }`; gains `tags`, present only when written.

### Constraints for later tickets

- #85: `@append(pair)` names a tag. Since each fact is one query item, an append condition can select query items by tag name or by alias; #85 decides which, and how a name shared by several items resolves.
- #85: the default append condition is the whole `on [...]` query, which FR-004 defines.
- #85: for a command with both `in Name(key)` and tag queries, the default append condition MUST cover both the boundary's events and the tag query items.
- Until #85, a model states a decision's read query but not yet its append check.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The issue's dating decision parses with two tag queries and validates with no tag query findings.
- **SC-002**: Each misuse in FR-002 produces a parse error on the command's line.
- **SC-003**: Each mistake in User Story 3 produces exactly one finding on the command's line.
- **SC-004**: All existing tests and examples pass, and guarantee goldens are unchanged except the reworded messages FR-009 lists; parse, check and board times stay within the performance budget for the changed functions.

## Assumptions

- #85 (append conditions and conflict handling) is out of scope.
- A query states which events a decision reads; how the store indexes tags is not modeled.
- A tag query's value is computed from the command's inputs before the decision reads anything.
- The version is set at merge, and the release note goes in the PR body.
