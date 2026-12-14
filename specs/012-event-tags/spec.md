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
4. **Given** a tag value that is neither one field nor `sorted(...)` of fields, such as `concat(a, b)`, **When** the model is parsed, **Then** parsing fails on that line, naming the allowed forms.
5. **Given** `@tags(swiperId)`, **When** the model is parsed, **Then** the event has the tag `swiperId` with the value `swiperId`.

---

### User Story 2 - Be told when a tag value has no source (Priority: P1)

A modeler writes a tag whose value reads a name the event does not carry, such as `@tags(pair: sorted(swiperId, matchId))` on an event with fields `{ swiperId, targetId }`.
`validate` reports it on the declaration's line, the way `unsourced-event-field` reports a payload field nothing supplies.

**Why this priority**: A tag computed from something the event does not hold cannot be computed by the store, so the decision that queries it would read nothing.

**Independent Test**: Validate the model above and confirm one finding naming `matchId`, the tag `pair` and the event.

**Acceptance Scenarios**:

1. **Given** a tag value reading a name that is not one of the event's declared fields, **When** the model is validated, **Then** one finding names the tag, the event and the missing name, on the declaration's line.
   The rule is `unsourced-tag-value`, in the core profile at warn.
2. **Given** tags whose values read only declared fields, **When** the model is validated, **Then** no tag finding appears.
3. **Given** a declaration with tags and no field list, such as `event cart-abandoned @tags(cart: cartId)`, **When** the model is parsed or validated, **Then** parsing fails on that line, saying tags need the event's field list.

---

### User Story 3 - See an event's tags in the command line outputs (Priority: P2)

An agent or modeler runs `eventline-axi parse` or `eventline-axi events` and sees which tags each event carries.

**Why this priority**: The tags are a statement in the model, and a reader must be able to see it without reading the source.

**Independent Test**: Run `parse -f json` and `events` in TOON, text and JSON on the dating model.

**Acceptance Scenarios**:

1. **Given** the dating model, **When** `parse -f json` runs, **Then** each declared event's tags appear with name, expression and fields read.
2. **Given** the dating model, **When** `events` runs, **Then** a `tags` column shows `pair: sorted(swiperId, targetId), swiper: swiperId` for `swiped-right` and is blank for an untagged event.
3. **Given** `parse` in TOON or text, **When** it runs on the dating model, **Then** a `tags` table with columns `event, tags` lists each tagged event, after the boundaries table; a model with no tags prints no `tags` table.
4. **Given** the board and the other diagrams, **When** they are drawn for the dating model, **Then** they are the same as for the model without tags.

---

### User Story 4 - Be told to move tags written on a recording (Priority: P2)

A modeler writes `[swiped-right { swiperId, targetId } @tags(swiper: swiperId)]` on a recording.
The model still parses, and `validate` warns that tags belong on the event's declaration.

**Why this priority**: Such a model parses today, and must keep parsing, but its tags are not read.

**Independent Test**: Validate a model with `@tags` on a recording and confirm one warning on the recording's line.

**Acceptance Scenarios**:

1. **Given** a recording with `@tags(...)`, **When** the model is validated, **Then** one warning on the recording's line says to move the tags to the event's declaration, and the recording's tags are not added to the event.
2. **Given** a recording with `@tags(...)` of an event that is not declared, **When** the model is validated, **Then** the warning says to declare the event with the tags.

---

### User Story 5 - Read about tags in the docs (Priority: P3)

`docs/LANGUAGE.md` documents `@tags` beside predefined events, `docs/GLOSSARY.md` defines a tag, and `docs/EVENT-MODELING.md` explains how tags relate to `in Boundary(key)`.

**Why this priority**: The language reference is how people learn the notation; it follows the behavior.

**Independent Test**: Read the sections and run their examples through the docs examples check.

**Acceptance Scenarios**:

1. **Given** the language reference, **When** a reader looks up predefined events, **Then** `@tags` is explained with a working example that parses and checks with no errors.

---

### Edge Cases

- A tag value is one field, such as `swiper: swiperId`.
- A tag value combines fields regardless of order, such as `pair: sorted(swiperId, targetId)`, so the pair (a, b) and the pair (b, a) carry the same tag value.
- A tag named like one of the event's fields, such as `@tags(swiperId: swiperId)`, is allowed, and `@tags(swiperId)` is its shorthand.
- A tag named `window`, which #84 already uses as a fact argument in `swiped-right*(swiper: swiperId, window: 1d)`: parsing fails, saying `window` is reserved.
- An event that is recorded but never declared has no tags; a `@tags` on its recording gets the User Story 4 warning.
- Today a recording such as `[swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId))]` already parses, because a recording accepts any annotation; the tags are kept as unread text. A declaration with `@tags` is a parse error today, so declaring tags changes no model that parses now.
- A model with no tags anywhere: every parse, validate, board and diagram output is byte for byte the same as before.

## Clarifications

### Session 2026-12-14

- Q: How are tags written on a declaration? → A: `@tags(name: value, ...)` with colons, as in the issue, plus a bare-name shorthand `@tags(swiperId)` meaning `swiperId: swiperId`; the parser reads `@tags` with the field parser, not the `key=value` annotation parser.
- Q: Which expressions may a tag value use? → A: A closed set: one field, or `sorted(field, field, ...)`; anything else is a parse error.
- Q: Where may tags be written? → A: On the declaration only; a `@tags` on a recording is a `validate` warning, not a parse error, so no model that parses today stops parsing, and the warning says to move the tags to the declaration.
- Q: What does a declaration with tags and no field list mean? → A: A parse error saying tags need the event's field list.
- Q: What does `validate` check, and at which level? → A: A new rule `unsourced-tag-value` in the core profile at warn, so every profile runs it; a tag value must read only fields in the declaration's field list, and a computed field that only a recording adds does not count.
- Q: How do tags relate to boundaries? → A: Not in #83; tags stand alone on events, `in Name(key)` behaves as today, and #84 decides whether a boundary can name a tag query.
- Q: Where are tags shown? → A: `parse -f json` carries the tags on each declaration and event, and `parse` and `events` gain a `tags` column in TOON and text; the board and the diagrams draw nothing new until #84.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The notation MUST accept an optional tag list `@tags(name: value, ...)` on an event declaration, after its field list, and a bare name `n` in the list MUST mean `n: n`.
- **FR-002**: Each tag MUST have a name that is an identifier, unique within its event, because #85 refers to tags by name, as in `@append(pair)`. A repeated tag name is a parse error naming the line.
- **FR-003**: The tag name `window` MUST be a parse error, because #84 uses `window:` as a fact argument.
- **FR-004**: A tag value MUST be one name or `sorted(name, name, ...)` of two or more names, where `unsourced-tag-value` checks each name against the field list; any other form is a parse error naming the line and the allowed forms.
- **FR-005**: `sorted(...)` MUST mean the listed values in a fixed order, so the value does not depend on the order of its arguments.
- **FR-006**: Tags MUST be read only from the declaration. A `@tags` on a recording MUST still parse, MUST NOT add tags to the event, and MUST get a `validate` warning on the recording's line that says to move the tags to the declaration.
- **FR-007**: A declaration with tags and no field list MUST be a parse error naming the line and saying tags need the event's field list.
- **FR-008**: `validate` MUST report a tag value that reads a name not in the declaration's field list, on the declaration's line, with the new rule `unsourced-tag-value` in the core profile at warn. The rule and the FR-006 warning MUST be in `lib/rules/catalogue.js`, with `docs/RULES.md` regenerated.
- **FR-009**: The parsed model MUST hold, for each tagged event, its tags in written order as `{ name, expr, fields }`, where `fields` are the field names the value reads.
- **FR-010**: `parse -f json` MUST carry the tags on each declaration and event. `events` MUST show a `tags` column in TOON, text and JSON, written as `name: value` pairs joined by `, ` and blank for an untagged event. `parse` in TOON and text has no events table today, so it MUST print a `tags` table with columns `event, tags` after the boundaries table when any event has tags, and no table otherwise. The board and the diagrams MUST NOT change in #83.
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
- The rule id of the FR-006 warning is chosen in the plan; it sits in the core profile at warn, beside `unsourced-tag-value`.
- The `parse` text answer ("a `tags` column") is met by a `tags` table, because `parse` prints no events table; it appears only when a model has tags, as the services table does in `specs/009-services-in-outputs`.
- Tags stand alone in #83; `in Name(key)` and `boundary` are unchanged.
- The version is set at merge, and the release note goes in the PR body.
