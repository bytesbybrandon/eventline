# Feature Specification: Reject readmodel from [...] with a hint

**Feature Directory**: `specs/051-readmodel-from-error`

**Created**: 2026-12-19

**Status**: Clarified

**Input**: User description: "Issue #180 (https://github.com/bytesbybrandon/eventline/issues/180): archline found that `readmodel from [ItemCount(listId)]` followed by `-> counter -> recount(listId)` parses as a policy whose trigger event is named `readmodel`, while `every 1 hours` / `from [...]` parses as a scheduled policy that reads a read model. What should `readmodel from [...]` mean? Owner decision: a parse error with a hint to write `from [...]` after a trigger event or a schedule; a plain `readmodel -> ...` keeps working, as `extension` stayed usable as an event name in #158. A policy triggered by read model changes is out of scope."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Get told that readmodel from [...] is not a statement (Priority: P1)

A modeler writes `readmodel from [ItemCount(listId)]` and `-> counter -> recount(listId)` on the next line, meaning "a policy that reads ItemCount".
Today eventline reads it silently as a policy on an event called `readmodel`, and the model shows an event nobody records.
After this change the parse fails at that line, and the message says how to write what they meant.

**Why this priority**: a silent misreading is worse than an error; this is the whole issue.

**Independent Test**: parse the issue's repro and read the error.

**Acceptance Scenarios**:

1. **Given** `readmodel from [ItemCount(listId)] -> counter -> recount(listId)`, **When** parsed, **Then** parsing fails with a parse error at the line of `readmodel`.
2. **Given** the same text with `-> counter -> recount(listId)` on the next line, **When** parsed, **Then** the same error at the line of `readmodel`.
3. **Given** `readmodel` and `from [ItemCount(listId)]` on separate lines, **When** parsed, **Then** the same error at the line of `readmodel`.
4. **Given** the error, **When** read, **Then** it says that `readmodel` declares a read model, then shows first the policy that starts from read models alone, `from [ItemCount(listId)] -> ...`, which runs whenever they change, and then `from [...]` written after a trigger event (`item-added from [ItemCount(listId)] -> ...`) and after a schedule (`every 1 hours from [ItemCount(listId)] -> ...`) (Q2).
5. **Given** `policy Recount = readmodel from [ItemCount(listId)] -> counter -> recount(listId)` or the same text inside a `context`, **When** parsed, **Then** the same error.
6. **Given** `eventline-axi validate` or the playground on such a model, **When** run, **Then** the error shows as any other parse error does.
7. **Given** `view from [ItemCount(listId)] -> counter -> recount(listId)`, **When** parsed, **Then** the same hint, naming `view` instead of `readmodel`, at the line of `view` (Q1).

---

### User Story 2 - Keep an event called readmodel (Priority: P1)

A model that uses `readmodel` as an event or actor name in any other form keeps parsing as it does today.

**Why this priority**: the change must reject only the confusing pattern, as #158 did for `extension`.

**Independent Test**: parse each of the forms below and compare with main.

**Acceptance Scenarios**:

1. **Given** `readmodel -> w -> go(id)`, `readmodel { id } -> w -> go(id)`, `readmodel --[g]--> w -> go(id)` or `readmodel @note("x") -> w -> go(id)`, **When** parsed, **Then** each is a policy on an event called `readmodel`, as on main.
2. **Given** `readmodel { id } from [X] -> w -> go(id)`, **When** parsed, **Then** it is a policy on the event `readmodel` that reads `X`, as on main.
3. **Given** `readmodel -> refresh(id)` with a branch, **When** parsed, **Then** it is a command issued by the actor `readmodel`, as on main.
4. **Given** `readmodel Totals(id) = [...] => { ... }`, **When** parsed, **Then** it declares a read model, as on main.
5. **Given** `view -> w -> go(id)` or `view { id } -> w -> go(id)`, **When** parsed, **Then** each is a policy on an event called `view`, as on main.

---

### Edge Cases

- The pattern is `readmodel`, then any whitespace including line breaks and comments, then `from`, then optional whitespace, then `[`; this is exactly the text main reads as a policy on `readmodel` today, so no other text changes meaning.
- `readmodel from[X]` with no space before `[` is the same error.
- `readmodel fromage` or `readmodel From [X]` is not the pattern; it stays what it is today (a read model declaration attempt with its own error).
- `view from [X] -> w -> go()` is an error today with the misleading message `Expected "=" after the read model name`; it gets the same hint, since `view` is the short form of `readmodel` (Q1).
  `view` used as an event or actor name in any other form keeps its meaning.
- The `automation-reads-event` rule suggests `"<event> from [Pending...] -> ..."` or `"from [Pending...] -> ..."`; for an event named `readmodel` or `view` the first suggestion is the rejected pattern, so for those events it suggests only `"from [Pending...] -> ..."` (Q3).
- The playground highlighter and the docs grammar already leave `readmodel` uncolored before `from [` (spec 024); they stay as they are, so the error line reads as plain text up to `from`.
- Editor completion offers only the `readmodel Name(id) = ...` snippet and needs no change.
- The guarantee fixture `test/fixtures/guarantee/forms.dsl` writes `readmodel from [CartView] -> lister -> list(cartId)` as a form main accepts; that line moves to the fixture of forms that fail to parse, or is rewritten as `readmodel { cartId } from [CartView] -> ...`, and the regenerated goldens are explained in the PR.

## Clarifications

### Session 2026-12-19

- Q1: Does `view from [` get the same hint, since it is already an error with a misleading message? → A: Yes, the same hint, naming `view`.
- Q2: Does the hint also name the existing policy that starts from read models alone? → A: Yes, and it leads the hint: first `from [...] -> ...`, then `from [...]` after a trigger event and after a schedule.
- Q3: What does `automation-reads-event` suggest for an event named `readmodel`, whose `<event> from [...]` suggestion is now an error? → A: Only the `from [Pending...] -> ...` form.
- Q4: Which version level? → A: Minor, with a release-note line in the PR body naming the removed form and its replacement.
- The drafted calls (the pattern reads through whitespace, line breaks and comments; every other `readmodel` form keeps its meaning; highlighters and completion unchanged; the guarantee fixture line rewritten or moved, with goldens explained) are accepted.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The parser MUST reject a statement that starts with the word `readmodel` or `view` followed by `from` and `[` (the edge-case pattern) with a parse error at the line of that word, wherever a statement may start: top level, inside a `context`, and after `policy Name =`.
- **FR-002**: The error message MUST name the word written (`readmodel` or `view`), say that it declares a read model, and show, in this order, `from [...] -> ...` alone (whenever the read models change), `from [...]` after a trigger event, and `from [...]` after a schedule, using `ItemCount(listId)`-style placeholders taken from no particular model.
- **FR-003**: Every other text that main reads as a policy on, or a command by, `readmodel` MUST parse to the same model as on main (User Story 2).
- **FR-004**: The parser test `an event called readmodel still starts a policy, as on main` MUST drop the rejected form and keep the others; a new test MUST pin FR-001 and FR-002 for one-line, two-line, `policy Name =` and `view` input.
- **FR-004a**: For an event named `readmodel` or `view`, the `automation-reads-event` message MUST suggest only `"from [Pending...] -> ..."` (with `policy Name = ` before it for a named policy); for every other event it is unchanged.
- **FR-005**: `docs/LANGUAGE.md` MUST say, next to the `worker` table of forms that keep their old meaning or next to the policy section on reading through a read model, that `readmodel from [...]` is a parse error and what to write instead; docs stay one sentence per line with no em dashes.
- **FR-006**: The keyword entry for `readmodel` in `lib/keywords.js` keeps its shape, so the highlighters and completion do not change; the parser comment and the FORMS entry that carried the old exception MUST be updated to the new meaning.
- **FR-007**: The release note in the PR MUST name the removed form and its replacement; it ships as a minor version, set at merge.
- **FR-008**: `site/eventline.js` stays under the 64,000-byte gzip budget, and the parser change, a P0 function, is benched against main.

### Key Entities

- **ParseError**: the existing error with a message and a line; no new entity.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The issue's repro, `readmodel from [ItemCount(listId)]` then `-> counter -> recount(listId)`, fails to parse with the hint, in the library, `validate` and the playground.
- **SC-002**: Every example under `examples/`, every docs sample and every test that does not use the rejected form parses to the same model as on main.
- **SC-003**: `parseOne` bench cells stay within 5% of main.
