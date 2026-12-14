# Feature Specification: Declare tags on events for dynamic consistency boundaries

**Feature Directory**: `specs/012-event-tags`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "Issue #83 (https://github.com/bytesbybrandon/eventline/issues/83): Declare tags on events for dynamic consistency boundaries."
In a DCB store an event belongs to no single stream.
It carries tags, and each decision queries the tags it needs.
The issue proposes `event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)`, with tags optional and a check that every tag value comes from the event's own fields.
This is the first of three DCB tickets: #84 queries events by tag in `on [...]`, and #85 states a command's append condition, such as `@append(pair)`.
Both are out of scope here, but the tag syntax must leave room for them.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Declare an event's tags (Priority: P1)

A modeler of a dating app declares that a `swiped-right` event carries two tags: `pair`, which matters to the match decision, and `swiper`, which matters to the daily swipe limit.
They write the tags on the event declaration, with values computed from the event's fields.
The parsed model holds each tag's name, its value expression and the fields the value reads.

**Why this priority**: This is the feature; #84 and #85 cannot be written without it.

**Independent Test**: Parse the issue's `swiped-right` declaration and confirm the declaration has two tags, `pair` reading `swiperId` and `targetId`, and `swiper` reading `swiperId`.

**Acceptance Scenarios**:

1. **Given** `event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)`, **When** the model is parsed, **Then** the event has the tags `pair` and `swiper`, in that order, each with its expression and the fields it reads.
2. **Given** an event declaration with no `@tags`, **When** the model is parsed, **Then** the event has no tags and every output is the same as today.
3. **Given** a declaration that names the same tag twice, **When** the model is parsed, **Then** parsing fails on that line, saying a tag is named once per event.
4. **Given** a tag value that uses an expression outside the allowed set, **When** the model is parsed, **Then** parsing fails on that line, naming the allowed forms. [NEEDS CLARIFICATION: Q2, which expressions a tag value may use.]

---

### User Story 2 - Be told when a tag value has no source (Priority: P1)

A modeler writes a tag whose value reads a name the event does not carry, such as `@tags(pair: sorted(swiperId, matchId))` on an event with fields `{ swiperId, targetId }`.
`validate` reports it on the declaration's line, the way `unsourced-event-field` reports a payload field nothing supplies.

**Why this priority**: A tag computed from something the event does not hold cannot be computed by the store, so the decision that queries it would read nothing.

**Independent Test**: Validate the model above and confirm one finding naming `matchId`, the tag `pair` and the event.

**Acceptance Scenarios**:

1. **Given** a tag value reading a name that is not one of the event's declared fields, **When** the model is validated, **Then** one finding names the tag, the event and the missing name, on the declaration's line. [NEEDS CLARIFICATION: Q5, the rule's id, profile and severity.]
2. **Given** tags whose values read only declared fields, **When** the model is validated, **Then** no tag finding appears.
3. **Given** a declaration with tags and no field list, such as `event cart-abandoned @tags(cart: cartId)`, **When** the model is parsed or validated, **Then** the outcome follows Q4. [NEEDS CLARIFICATION: Q4, tags on a declaration with no field list.]

---

### User Story 3 - See an event's tags in the command line outputs (Priority: P2)

An agent or modeler runs `eventline-axi parse` or `eventline-axi events` and sees which tags each event carries.

**Why this priority**: The tags are a statement in the model, and a reader must be able to see it without reading the source.

**Independent Test**: Run `parse -f json` and `events` in TOON, text and JSON on the dating model.

**Acceptance Scenarios**:

1. **Given** the dating model, **When** `parse -f json` runs, **Then** each declared event's tags appear with name, expression and fields read.
2. **Given** the dating model, **When** `events` runs, **Then** a `tags` column shows `pair: sorted(swiperId, targetId), swiper: swiperId` for `swiped-right` and is blank for an untagged event.
3. **Given** the board and the other diagrams, **When** they are drawn, **Then** tags appear as Q7 decides. [NEEDS CLARIFICATION: Q7, how tags appear in the outputs, the board and the diagrams.]

---

### User Story 4 - Read about tags in the docs (Priority: P3)

`docs/LANGUAGE.md` documents `@tags` beside predefined events, `docs/GLOSSARY.md` defines a tag, and `docs/EVENT-MODELING.md` explains how tags relate to `in Boundary(key)`.

**Why this priority**: The language reference is how people learn the notation; it follows the behavior.

**Independent Test**: Read the sections and run their examples through the docs examples check.

**Acceptance Scenarios**:

1. **Given** the language reference, **When** a reader looks up predefined events, **Then** `@tags` is explained with a working example that parses and checks with no errors.

---

### Edge Cases

- A tag value is one field, such as `swiper: swiperId`.
- A tag value combines fields regardless of order, such as `pair: sorted(swiperId, targetId)`, so the pair (a, b) and the pair (b, a) carry the same tag value.
- A tag named like one of the event's fields, such as `@tags(swiperId: swiperId)`. [NEEDS CLARIFICATION: Q1, whether a bare-name shorthand `@tags(swiperId)` exists and whether a tag may share a field's name.]
- A tag named `window`, which #84 already uses as a fact argument in `swiped-right*(swiper: swiperId, window: 1d)`: parsing fails, saying `window` is reserved.
- An event that is recorded but never declared, and a recording written with `@tags(...)`. [NEEDS CLARIFICATION: Q3, where tags may be written.]
- Today a recording such as `[swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId))]` already parses, because a recording accepts any annotation; the tags are kept as unread text. A declaration with `@tags` is a parse error today, so declaring tags changes no model that parses now.
- A model with no tags anywhere: every parse, validate, board and diagram output is byte for byte the same as before.

## Clarifications

Open questions for the owner. Each lists options with the recommendation first.

### Q1. Tag syntax on a declaration

[NEEDS CLARIFICATION: how tags are written on `event name { fields }`.]

- **A (recommended)**: `@tags(name: value, ...)` with colons, as in the issue, plus a bare-name shorthand `@tags(swiperId)` meaning `swiperId: swiperId`, as a bare payload field means itself. Colons match field syntax (`addedAt: clock.wall()`) and #84's query `swiped-right*(pair: ...)`. The parser reads `@tags` with the field parser, not the `key=value` annotation parser.
  `event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)`
- **B**: Colons as in A, with no shorthand; every tag is `name: value`.
  `event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiperId: swiperId)`
- **C**: `name=value`, like every other annotation (`@partition(shardKey="userId")`), and #84 queries would then read `swiped-right*(pair=...)`.
  `event swiped-right { swiperId, targetId } @tags(pair=sorted(swiperId, targetId), swiper=swiperId)`

### Q2. Which expressions a tag value may use

[NEEDS CLARIFICATION: the allowed forms of a tag value.]

- **A (recommended)**: A closed set: one field, or `sorted(field, field, ...)`. Anything else is a parse error. A closed set lets #84 check mechanically that a decision computes the same value from the command's inputs.
  `@tags(pair: sorted(swiperId, targetId), swiper: swiperId)`
- **B**: A plus concatenation of fields and quoted text, such as `concat(tenantId, ":", userId)`.
  `@tags(tenantUser: concat(tenantId, ":", userId))`
- **C**: Any expression; the check only looks at the field names it reads.
  `@tags(day: window.floor(swipedAt, 1d))`

### Q3. Where tags may be written

[NEEDS CLARIFICATION: declaration only, or also where an event is recorded.]

- **A (recommended)**: On the declaration only. A tag is part of the event's contract, stated once. To tag an event that is only recorded, declare it. A `@tags` on a recording becomes a parse error that says to move it to the declaration; such a model parses today and would stop parsing, which the release notes call out.
  `event swiped-right { swiperId, targetId } @tags(swiper: swiperId)`
- **B**: As A, but a `@tags` on a recording is a `validate` warning instead of a parse error, so no model that parses today stops parsing.
- **C**: On the declaration or on a recording; tags on recordings of the same event must agree, and a check reports a mismatch.
  `--[default]--> [swiped-right { swiperId, targetId } @tags(swiper: swiperId)]`

### Q4. Tags on a declaration with no field list

[NEEDS CLARIFICATION: what `event cart-abandoned @tags(cart: cartId)` means.]

- **A (recommended)**: A parse error saying tags need the event's field list, because without one there is nothing to check a tag against.
- **B**: Allowed, and the tag check skips the event, as the contract check skips a declaration with no field list.
- **C**: Allowed, and every field a tag reads joins the event's declared fields.

### Q5. What `validate` checks, and at which level

[NEEDS CLARIFICATION: the rule's id, profile and severity, and whether it is new or part of `unsourced-event-field`.]

- **A (recommended)**: A new rule `unsourced-tag-value` in the core profile at warn, so every profile runs it: tags are opt-in, and a model that writes them wants them checked. The tag value must read only fields in the declaration's field list; a computed field that only a recording adds does not count.
  Finding: `Tag "pair" on event "swiped-right" reads "matchId", which the event does not carry. Add it to the event's fields or change the tag.`
- **B**: The same new rule in the `eventmodeling` profile at warn, beside `unsourced-event-field`.
- **C**: Part of `unsourced-event-field`, with a different message, so no new rule id appears.

### Q6. How tags relate to boundaries

[NEEDS CLARIFICATION: whether #83 ties tags to `boundary` or `in Name(key)`.]

- **A (recommended)**: Not in #83. Tags stand alone on events; #84 asks whether a boundary can name its tag query, and decides it there. `in Name(key)` behaves as today.
- **B**: A boundary may list the tags it covers now, such as `boundary Pair(pair) @tags(pair)`, with a check that some event carries a tag of that name.
- **C**: A boundary's key implies a tag of the same name on every event its commands record, with no new syntax.

### Q7. How tags appear in the outputs, the board and the diagrams

[NEEDS CLARIFICATION: where tags are shown in #83.]

- **A (recommended)**: `parse -f json` carries the tags on each declaration and event; `parse` text and TOON and `events` gain a `tags` column. The board and the diagrams draw nothing new in #83, and gain tags with #84, where a decision's tag queries give the bracket something to draw.
  `events`: `swiped-right  swipeRight  ...  tags: pair: sorted(swiperId, targetId), swiper: swiperId`
- **B**: As A, plus the board writes the tag names under a declared event's name, such as `#pair #swiper`.
- **C**: As A, plus the board's details for an event, where the playground shows them, list the tags with their values.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The notation MUST accept an optional tag list on an event declaration, after its field list, in the syntax Q1 decides.
- **FR-002**: Each tag MUST have a name that is an identifier, unique within its event, because #85 refers to tags by name, as in `@append(pair)`. A repeated tag name is a parse error naming the line.
- **FR-003**: The tag name `window` MUST be a parse error, because #84 uses `window:` as a fact argument.
- **FR-004**: A tag value MUST be one of the forms Q2 allows; any other form is a parse error naming the line and the allowed forms.
- **FR-005**: `sorted(...)` MUST mean the listed values in a fixed order, so the value does not depend on the order of its arguments.
- **FR-006**: Tags MUST be accepted only where Q3 decides, and the outcome for tags written elsewhere MUST follow Q3.
- **FR-007**: A declaration with tags and no field list MUST be handled as Q4 decides.
- **FR-008**: `validate` MUST report a tag value that reads a name not in the event's declared fields, on the declaration's line, with the rule Q5 decides, and the rule MUST be in `lib/rules/catalogue.js` with `docs/RULES.md` regenerated.
- **FR-009**: The parsed model MUST hold, for each tagged event, its tags in written order as `{ name, expr, fields }`, where `fields` are the field names the value reads.
- **FR-010**: `parse` and `events` MUST show tags as Q7 decides, in TOON, text and JSON. The board and the diagrams MUST follow Q7 and the "One rule" in `docs/ARCHITECTURE.md`.
- **FR-011**: An event with no tags MUST behave as today in every output and check.
- **FR-012**: `docs/LANGUAGE.md`, `docs/GLOSSARY.md` and `docs/EVENT-MODELING.md` MUST document tags with examples that pass the docs examples check, and the Normative Extension Grammar MUST show the tag list. Docs stay one sentence per line with no em dashes.
- **FR-013**: The playground highlighter, the modeling app editor and the docs site grammar MUST color `@tags` the way they color other annotations, if they do not already.

### Key Entities

- **Tag**: `{ name, expr, fields }` on an event declaration: a name unique within the event, its value expression as written, and the declared fields that value reads.
- **Event declaration**: today `{ name, fields, line, context }`; gains `tags`, empty when none are written.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The issue's `swiped-right` declaration parses with two tags, and a model that queries nothing by tag validates with no tag findings.
- **SC-002**: Each misuse in FR-002, FR-003 and FR-004 produces a parse error on the expected line.
- **SC-003**: A tag reading a name the event does not carry produces exactly one finding, on the declaration's line.
- **SC-004**: All existing tests, examples and guarantee goldens pass unchanged, because no existing model writes tags on a declaration; parse and check times stay within the performance budget for the changed functions.

## Assumptions

- #84 (tag queries in `on [...]`) and #85 (append conditions) are out of scope; this spec only keeps tag names and values in a shape they can refer to.
- Tag values are computed by the store from the event's payload when the event is appended; the model states how, not what the store does.
- An event's tags are the same for every recording of it, so a tag is part of the event type, not of one recording.
- The version is set at merge, and the release note goes in the PR body.
