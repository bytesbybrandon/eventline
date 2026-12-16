# Feature Specification: Declare tags on events for dynamic consistency boundaries

**Feature Directory**: `specs/012-event-tags`

**Created**: 2026-12-14

**Status**: Approved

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
The parsed model holds each tag's name, its value expression and the names the value reads.

**Why this priority**: This is the feature; #84 and #85 cannot be written without it.

**Independent Test**: Parse the issue's `swiped-right` declaration and confirm the declaration has two tags, `pair` reading `swiperId` and `targetId`, and `swiper` reading `swiperId`.

**Acceptance Scenarios**:

1. **Given** `event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)`, **When** the model is parsed, **Then** the event has the tags `pair` and `swiper`, in that order, each with its expression and the names it reads.
2. **Given** an event declaration with no `@tags`, **When** the model is parsed, **Then** the event has no tags and every output is byte for byte the same as today.
3. **Given** a declaration that names the same tag twice, **When** the model is parsed, **Then** parsing fails on the declaration's line, saying a tag is named once per event.
4. **Given** a tag value that is neither one name nor `sorted(...)` of names, such as `concat(a, b)`, **When** the model is parsed, **Then** parsing fails on the declaration's line, naming the allowed forms.
5. **Given** `@tags(swiperId)`, **When** the model is parsed, **Then** the event has the tag `swiperId` with the value `swiperId`.
6. **Given** the `@tags(...)` on the line after the field list, **When** the model is parsed, **Then** the result is the same as with it on the same line.

---

### User Story 2 - Be told when a tag value has no source (Priority: P1)

A modeler writes a tag whose value reads a name the event does not carry, such as `@tags(pair: sorted(swiperId, matchId))` on an event with fields `{ swiperId, targetId }`.
`validate` reports it on the declaration's line, the way `unsourced-event-field` reports a payload field nothing supplies.

**Why this priority**: A tag computed from something the event does not hold cannot be computed by the store, so the decision that queries it would read nothing.

**Independent Test**: Validate the model above and confirm one finding naming `matchId`, the tag `pair` and the event.

**Acceptance Scenarios**:

1. **Given** a tag value reading a name that is not one of the event's declared fields, **When** the model is validated, **Then** one `unsourced-tag-value` warning per missing name names the tag, the event and the missing name, on the declaration's line.
2. **Given** tags whose values read only declared fields, **When** the model is validated, **Then** no tag finding appears.
3. **Given** a declaration with tags and no field list, such as `event cart-abandoned @tags(cart: cartId)`, **When** the model is parsed, **Then** parsing fails on that line, saying tags need the event's field list.

---

### User Story 3 - See an event's tags in the command line outputs (Priority: P2)

An agent or modeler runs `eventline-axi parse` or `eventline-axi events` and sees which tags each event carries.

**Why this priority**: The tags are a statement in the model, and a reader must be able to see it without reading the source.

**Independent Test**: Run `parse` and `events` in TOON, text and JSON on the dating model and on a model with no tags.

**Acceptance Scenarios**:

1. **Given** the dating model, **When** `parse -f json` runs, **Then** each tagged event's `declared.tags` lists its tags as `{ name, expr, fields }`.
2. **Given** the dating model, **When** `events` runs, **Then** a `tags` column shows `pair: sorted(swiperId, targetId), swiper: swiperId` for `swiped-right` and is blank for an untagged event, in TOON, text and JSON.
3. **Given** `parse` in TOON or text, **When** it runs on the dating model, **Then** a `tags` table with columns `event, tags` lists each tagged event, after the boundaries table.
4. **Given** a model with no tags, **When** `parse` or `events` runs in any format, **Then** the output is byte for byte the same as today: no `tags` column, no `tags` table and no `tags` key.
5. **Given** the board and the other diagrams, **When** they are drawn for the dating model, **Then** they are the same as for the model without tags.

---

### User Story 4 - Be told to move tags written on a recording (Priority: P2)

A modeler writes `[swiped-right { swiperId, targetId } @tags(swiper: swiperId)]` on a recording.
The model still parses, and `validate` warns that tags belong on the event's declaration.

**Why this priority**: Such a model parses today, and must keep parsing, but its tags are not read.

**Independent Test**: Validate a model with `@tags` on a recording and confirm one warning on the recording's line.

**Acceptance Scenarios**:

1. **Given** a recording with `@tags(...)` of a declared event, **When** the model is validated, **Then** one `tags-on-recording` warning on the line of the branch or policy rule that records it says to move the tags to the event's declaration, and the recording's tags are not added to the event.
2. **Given** a recording with `@tags(...)` of an event that is not declared, **When** the model is validated, **Then** the warning says to declare the event with the tags.

---

### User Story 5 - Read about tags in the docs (Priority: P3)

The docs explain how to declare tags, what the check reports, and where tags show in the outputs.

**Why this priority**: The language reference is how people learn the notation; it follows the behavior.

**Independent Test**: Read the sections and run their examples through the docs examples check.

**Acceptance Scenarios**:

1. **Given** the language reference, **When** a reader looks up predefined events, **Then** `@tags` is explained with a working example that parses and checks with no errors.

---

### Edge Cases

- A tag value is one field, such as `swiper: swiperId`.
- A tag value combines fields regardless of order, such as `pair: sorted(swiperId, targetId)`, so the pair (a, b) and the pair (b, a) carry the same tag value.
- A tag may share a field's name, such as `@tags(swiperId: swiperId)`, and `@tags(swiperId)` is its shorthand.
- A tag named `window`, which #84 already uses as a fact argument: parsing fails on the declaration's line, saying `window` is reserved.
- `@tags()` with nothing inside, and a second `@tags(...)` on one declaration: each is a parse error on the declaration's line.
- `@tags` beside other annotations on a declaration, such as `@note("...") @tags(swiper: swiperId)`: the tags are read in any order, and the other annotations are kept as written and not read, as on a recording.
- An event that is recorded but never declared has no tags; a `@tags` on its recording gets the User Story 4 warning.
- A recording such as `[swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId))]` parses today and keeps parsing; a declaration with any annotation is a parse error today, so declaring tags changes no model that parses now.

## Clarifications

### Session 2026-12-14

- Q: How are tags written on a declaration? → A: `@tags(name: value, ...)` with colons, as in the issue, plus a bare-name shorthand `@tags(swiperId)` meaning `swiperId: swiperId`; the parser reads `@tags` with the field parser, not the `key=value` annotation parser.
- Q: Which expressions may a tag value use? → A: A closed set: one field, or `sorted(field, field, ...)`; anything else is a parse error.
- Q: Where may tags be written? → A: On the declaration only; a `@tags` on a recording is a `validate` warning, not a parse error, so no model that parses today stops parsing, and the warning says to move the tags to the declaration.
- Q: What does a declaration with tags and no field list mean? → A: A parse error saying tags need the event's field list.
- Q: What does `validate` check, and at which level? → A: A new rule `unsourced-tag-value` in the core profile at warn, so every profile runs it; a tag value must read only fields in the declaration's field list, and a computed field that only a recording adds does not count.
- Q: How do tags relate to boundaries? → A: Not in #83; tags stand alone on events, `in Name(key)` behaves as today, and #84 decides whether a boundary can name a tag query.
- Q: Where are tags shown? → A: `parse -f json` carries the tags, `events` gains a `tags` column, and `parse` in TOON and text gains a `tags` table, because it has no events table to hold a column; the board and the diagrams draw nothing new until #84.
- Q: May a tag share a field's name, and does the shorthand stay? → A: Yes to both; #84 must give tag references in a query an explicit marker so a tag and a field of the same name stay apart, and #84 decides that marker.
- Q: What does an untagged model print? → A: Exactly what it prints today in every output: `tags` is omitted when empty, in the parsed model, the JSON and the guarantee goldens, and the `events` column and the `parse` table appear only when some event has tags.
- Q: What is the rule for tags on a recording? → A: `tags-on-recording`, core profile, warn, on the line of the branch or policy rule that records the event.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The notation MUST accept an optional `@tags(entry, ...)` on an event declaration, after its field list, on the same line or a following line, in any order with other annotations. Each entry is `name: value`, or a bare `name` meaning `name: name`. Other annotations on a declaration are kept in the declaration's `annotations` and not read.
- **FR-002**: A tag name MUST match `[A-Za-z_][A-Za-z0-9_]*` and be unique within its event, because #85 refers to tags by name, as in `@append(pair)`. Parsing MUST fail on the declaration's line for a tag name of another form, a repeated tag name, an empty `@tags()`, and a second `@tags` on one declaration.
- **FR-003**: The tag name `window` MUST be a parse error on the declaration's line, saying `window` is reserved, because #84 uses `window:` as a fact argument.
- **FR-004**: A tag value MUST be one name, or `sorted(name, name, ...)` of two or more names, where a name matches `[A-Za-z_][A-Za-z0-9_]*`. Any other form is a parse error on the declaration's line, naming the allowed forms. `unsourced-tag-value` checks the names against the field list.
- **FR-005**: `sorted(...)` MUST mean the listed values in a fixed order, so the value does not depend on the order of its arguments.
- **FR-006**: Tags MUST be read only from the declaration. A `@tags` on a recording MUST still parse and MUST NOT add tags to the event. `validate` MUST report it with the new rule `tags-on-recording`, core profile, warn, on the line of the command branch, `always` edge or policy rule that records the event. The message says to move the tags to the event's declaration, or, for an undeclared event, to declare the event with the tags.
- **FR-007**: The parser's statement match for a declaration MUST widen to accept `event name` followed by `@`, so `event name @tags(...)` with no field list reaches the declaration parser and fails there, on its line, saying tags need the event's field list. `event name` followed by an annotation other than `@tags` and no field list is not a declaration today and is not changed.
- **FR-008**: `validate` MUST report, with the new rule `unsourced-tag-value`, core profile, warn, each name a tag value reads that is not in the declaration's field list, once per tag and missing name, on the declaration's line. A computed field that only a recording adds does not count.
- **FR-009**: The parsed declaration and the event's `declared` record MUST hold `tags` as a list of `{ name, expr, fields }` in written order, where `expr` is the value as written (`sorted(swiperId, targetId)`) and `fields` is every name the value reads, declared or not, without repeats, in the order written. `tags` MUST be omitted when the declaration has none.
- **FR-010**: In `parse -f json`, tags MUST live at `events[].declared.tags` in the `{ name, expr, fields }` form, and nowhere else. `events` MUST add a `tags` column in TOON, text and JSON when some event in the model has tags, holding the tags as `name: expr` joined by `, `, blank for an untagged event. `parse` in TOON and text MUST print a `tags` table with columns `event, tags` in the same joined form, after the boundaries table and before the policies table, when some event has tags. The board and the diagrams MUST NOT change in #83.
- **FR-011**: A model with no tags MUST produce byte for byte today's output in every command, format and guarantee golden.
- **FR-012**: The docs MUST add, one sentence per line and with no em dashes:
  - `docs/LANGUAGE.md`: a "Tags" part under Predefined events with the syntax, shorthand, allowed values, reserved `window`, the field list requirement, both warnings and a working example; the tag list in the Normative Extension Grammar.
  - `docs/GLOSSARY.md`: a "Tag" entry that says what a tag is and that boundaries do not use tags yet.
  - `docs/EVENT-MODELING.md`: a sentence in the DCB part that events carry tags and that tag queries come with #84.
  - `EVENTLINE-AXI.md`: the `events` `tags` column and the `parse` `tags` table, both shown only when a model has tags.
  - `docs/RULES.md`: regenerated with `node scripts/build-rules-doc.js`.
- **FR-013**: Both new rules MUST be in `lib/rules/catalogue.js` with a title, a reason, a fix and a bad and good example.
- **FR-014**: The playground highlighter, the modeling app editor and the docs site grammar MUST color `@tags` the way they color other annotations, if they do not already.

### Key Entities

- **Tag**: `{ name, expr, fields }` on an event declaration: a name unique within the event, its value as written, and every name the value reads.
- **Event declaration**: today `{ name, fields, line, context }`; gains `tags` and `annotations`, each present only when written.

### Constraints for later tickets

- #84: a query must reference a tag with an explicit marker, because a tag may share a field's name; #84 decides the marker.
- #85: how `@append(pair)` resolves when several queried events carry a tag named `pair` is decided in #85.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The issue's `swiped-right` declaration parses with two tags, and the dating model validates with no tag findings.
- **SC-002**: Each misuse in FR-002, FR-003, FR-004 and FR-007 produces a parse error on the declaration's line.
- **SC-003**: A tag reading one name the event does not carry produces exactly one `unsourced-tag-value` warning, on the declaration's line; a tag reading two such names produces two.
- **SC-004**: A recording with `@tags` produces exactly one `tags-on-recording` warning, on the recording branch's line, for a declared and for an undeclared event.
- **SC-005**: All existing tests, examples and guarantee goldens pass unchanged; parse and check times stay within the performance budget for the changed functions.

## Assumptions

- #84 (tag queries in `on [...]`) and #85 (append conditions) are out of scope; this spec only keeps tag names and values in a shape they can refer to.
- Tag values are computed by the store from the event's payload when the event is appended; the model states how, not what the store does.
- An event's tags are the same for every recording of it, so a tag is part of the event type, not of one recording.
- Tags stand alone in #83; `in Name(key)` and `boundary` are unchanged.
- The version is set at merge, and the release note goes in the PR body.
