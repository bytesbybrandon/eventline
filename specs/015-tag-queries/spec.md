# Feature Specification: Query events by tag in a decision, with several queries per decision

**Feature Directory**: `specs/015-tag-queries`

**Created**: 2026-12-14

**Status**: Draft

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
// fragment: proposed syntax, marker pending Q1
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
5. **Given** a fact that queries a tag together with plain arguments, such as `swiped-right*(#swiper: swiperId, targetId)`, **When** it is parsed, **Then** the tag is read as a tag and `targetId` stays a plain argument, as today. [NEEDS CLARIFICATION: Q1 decides the marker; Q2 decides whether a fact may mix tags and plain arguments.]

---

### User Story 2 - Keep classic single-stream decisions valid (Priority: P1)

A modeler keeps writing `in Name(key)` for stream-per-aggregate decisions, and may model some decisions with tag queries in the same model.

**Why this priority**: The issue requires both styles to stay valid.

**Independent Test**: Validate an existing example with `in Name(key)` and a model that mixes both styles; confirm no new findings for the classic commands.

**Acceptance Scenarios**:

1. **Given** any existing example, **When** it is parsed, validated and drawn, **Then** every output and guarantee golden is unchanged.
2. **Given** a command with tag queries and no `in Name(key)`, in a model that declares boundaries, **When** the model is validated, **Then** `command-boundary` does not ask it to add one, because its tag queries state its consistency scope.
3. **Given** a command with both `in Name(key)` and tag queries, **When** the model is validated, **Then** [NEEDS CLARIFICATION: Q3 decides whether a decision may combine both, and whether a boundary may name a tag query.]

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

[NEEDS CLARIFICATION: Q4 decides which checks exist, what counts as a command input, and their rule ids and levels.]

---

### User Story 4 - See tag queries on the board and in the outputs (Priority: P2)

A modeler opens the board for the dating model and sees which tags each decision reads.
An agent runs `parse -f json` and reads the tags of each `on` fact.

**Why this priority**: A decision's consistency scope is the point of the board; a reader must see it without reading the source.

**Independent Test**: Draw the board for the dating model and inspect the decides-from arrows; run `parse -f json` and inspect `commands[].on[]`.

**Acceptance Scenarios**:

1. **Given** the dating model, **When** `parse -f json` runs, **Then** each tag-querying `on` fact has `tags` as a list of `{ name, expr, fields }`, the same shape as a declaration's tags.
2. **Given** the dating model, **When** the board is drawn, **Then** the decides-from arrow from `swiped-right` to `swipeRight` shows both queries. [NEEDS CLARIFICATION: Q5 decides the label and whether a multi-tag decision is bracketed.]
3. **Given** a model with no tag queries, **When** any output is produced, **Then** it is byte for byte the same as today.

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
- A query uses the tag shorthand, writing only the tag: [NEEDS CLARIFICATION: Q1 option C decides whether `#swiper` alone means "the tag's own expression over the command's inputs of the same names".]
- Two facts query the same event with different tags, as in the dating model: each is its own query, and the board joins their labels on one arrow, as it does today for repeated facts.
- A plain fact (no `*`) with a tag query: it keeps its meaning from Absence checks, at least one matching event must exist.
- A tag query with `window:`: the window narrows the query as today; `window` cannot be a tag name (#83), so it never collides.
- A tag query in a read model's `[...]` sources or a policy's `from [...]`: out of scope; tag markers there are a parse error naming `on [...]` as the only place. [NEEDS CLARIFICATION: confirm with Q2.]
- A `sorted(...)` value whose names come in another order than the declaration's: allowed, because `sorted` does not depend on argument order (#83 FR-005).

## Clarifications

### Session 2026-12-14

Pending.
The questions below are open; each gives options, an example and a recommendation.

- **Q1 - The tag marker in a query.** A tag may share a field's name, so a query must mark tag references (#83 constraint).
  - A (recommended): a `#` prefix, `swiped-right*(#pair: sorted(swiperId, targetId), #swiper: swiperId)`. Short, reads as "tag", and today's argument reader skips it, so `unsourced-event-field` is not fooled into treating `pair` as a supplied name.
  - B: a `@tags(...)` annotation on the fact, mirroring the declaration, `swiped-right*(window: 1d) @tags(swiper: swiperId)`. Consistent with #83, but splits one query across two places and grows the fact.
  - C: A plus a shorthand, `#pair` alone meaning the tag's declared expression over the command's inputs of the same names, so `swiped-right*(#pair, #swiper)` is the whole dating query. Shortest, but hides the value and fails when the command's inputs are named differently from the event's fields.
  - D: a `tag.` prefix, `swiped-right*(tag.pair: sorted(swiperId, targetId))`. Explicit, but long and reads like a field path.
- **Q2 - Several tags and several event types.** A DCB query is a list of items, each a set of event types and a set of tags; the store returns events matching any item.
  - A (recommended): one fact is one item; tags inside one fact all must match (AND); separate facts are separate items (OR); several types repeat the fact, `on [swiped-right*(#pair: p), swiped-left*(#pair: p)]`. No new syntax, and #85 can name items by alias or tag.
  - B: A plus a type union in one fact, `(swiped-right | swiped-left)*(#pair: p)`. One item per real query, but new syntax and the board must split it across event boxes.
  - Sub-question: may one fact mix tags and plain arguments, `swiped-right*(#swiper: swiperId, targetId)`? Recommended yes, plain arguments keep today's unchecked meaning.
- **Q3 - Boundaries and tag queries.** The issue keeps `in Name(key)` as the classic single-stream shorthand.
  - A (recommended): a boundary does not name a tag query in this ticket; a command may use `in Name(key)`, tag queries, or both, and tag queries alone satisfy `command-boundary`. Sharing a query by name can be added later without breaking models.
  - B: a boundary may be defined by a tag query, `boundary Match(a, b) = [swiped-right*(#pair: sorted(a, b))]`, and `in Match(swiperId, targetId)` expands to that query. Several commands share it, but `in` then means two things.
  - C: a separate named query, `query PairSwipes(a, b) = [swiped-right*(#pair: sorted(a, b))]`, read as `on [PairSwipes(swiperId, targetId)]`. Shareable without overloading `in`, but a new statement kind.
- **Q4 - What `validate` checks.**
  - A (recommended): two new core rules at warn, matching #83's levels: `unknown-tag-query`, a queried tag not declared on the queried event (or the event not declared); and `unsourced-tag-query`, a name in a query value that is not a command input. Command inputs are its parameters, its `in` boundary arguments and its annotation keys, not names read from `on` or `from`, because a query is computed before anything is read.
  - B: as A, with `unknown-tag-query` at error, like `unknown-boundary`, since the store cannot serve it.
  - C: A plus a shape check, `tag-query-shape`, warning when a query value's form differs from the declaration's, such as a single name for a tag declared as `sorted(a, b)`.
- **Q5 - How the board shows a tag query.** Today the decides-from arrow is labelled with `*`, the window and the alias; boundary groups bracket `in Name(key)` commands.
  - A (recommended): add each queried tag name to the arrow label, `*, #pair; *, #swiper, window 1d, as today`, and draw no new bracket; the other diagrams do not change.
  - B: A, with each tag's value, `*, #pair = sorted(swiperId, targetId)`, clipped like other long labels.
  - C: A, and bracket a tag-querying decision as a group around the command and its queried events, labelled with its tags, the way an `in` boundary is bracketed. Answers the issue's bracketing question visually, but groups would overlap when two decisions share an event.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The notation MUST accept tag references inside an `on [...]` fact's argument list, each written with an explicit marker and a value. [NEEDS CLARIFICATION: Q1 marker and shorthand.]
- **FR-002**: A query tag value MUST use the closed set from #83: one name, or `sorted(name, name, ...)` of two or more names. Any other form, a repeated tag in one fact, and the tag name `window` MUST be parse errors on the command's line.
- **FR-003**: The parsed `on` fact MUST hold `tags` as a list of `{ name, expr, fields }` in written order, the shape of a declaration's tags, and its `args` MUST hold only the remaining plain arguments and window, so existing argument readers see no tag text. `tags` MUST be omitted when the fact has none.
- **FR-004**: Several tags in one fact MUST mean an event matches all of them; separate facts in one `on [...]` MUST be separate query items of the same decision. [NEEDS CLARIFICATION: Q2.]
- **FR-005**: `in Name(key)` MUST keep its meaning and outputs. A command with at least one tag query MUST NOT get the `command-boundary` finding. [NEEDS CLARIFICATION: Q3 for combining and naming.]
- **FR-006**: `validate` MUST report a queried tag the queried event does not declare, and a name in a query value the command cannot supply, on the command's line. [NEEDS CLARIFICATION: Q4 rule ids, levels and the input set.]
- **FR-007**: `parse -f json` MUST carry each fact's `tags` at `commands[].on[].tags`. `parse` and `commands` in TOON and text are unchanged.
- **FR-008**: The board's decides-from arrow label MUST show the tags each fact queries. [NEEDS CLARIFICATION: Q5 label form and bracketing.]
- **FR-009**: A model with no tag queries MUST produce byte for byte today's output in every command, format and guarantee golden.
- **FR-010**: Each new rule MUST be in `lib/rules/catalogue.js` with a title, a reason, a fix and a bad and good example, and `docs/RULES.md` MUST be regenerated.
- **FR-011**: The docs MUST add, one sentence per line and with no em dashes: in `docs/LANGUAGE.md`, a tag query part under Absence checks, a sentence in Boundaries on how `in Name(key)` and tag queries relate, the query in the Normative Extension Grammar, and an update to the Tags part that removes "commands do not query them yet"; in `docs/GLOSSARY.md`, a "Tag query" entry and an update to "Tag"; in `docs/EVENT-MODELING.md`, the DCB sentence updated.
- **FR-012**: The playground highlighter, the modeling app editor and the docs site grammar MUST color the tag marker, if the chosen marker is not already colored.

### Key Entities

- **Tag query**: `{ name, expr, fields }` on an `on` fact: a tag name the queried event declares, the value as written, and every name the value reads.
- **On fact**: today `{ name, wildcard, args, freshness?, optional?, alias? }`; gains `tags`, present only when written.

### Constraints for later tickets

- #85: `@append(pair)` names a tag. With Q2 A, an append condition can select query items by tag name or by alias; #85 decides which, and how a name shared by several items resolves.
- #85: the default append condition is the whole `on [...]` query, which FR-004 defines.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The issue's dating decision parses with two tag queries and validates with no tag query findings.
- **SC-002**: Each misuse in FR-002 produces a parse error on the command's line.
- **SC-003**: Each mistake in User Story 3 produces exactly one finding on the command's line.
- **SC-004**: All existing tests, examples and guarantee goldens pass unchanged; parse, check and board times stay within the performance budget for the changed functions.

## Assumptions

- #85 (append conditions and conflict handling) is out of scope.
- A query states which events a decision reads; how the store indexes tags is not modeled.
- A tag query's value is computed from the command's inputs before the decision reads anything.
- The version is set at merge, and the release note goes in the PR body.
