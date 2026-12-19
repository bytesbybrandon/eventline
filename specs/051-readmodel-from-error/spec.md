# Feature Specification: Reject readmodel from [...] with a hint

**Feature Directory**: `specs/051-readmodel-from-error`

**Created**: 2026-12-19

**Status**: Draft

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
4. **Given** the error, **When** read, **Then** it says that `readmodel` declares a read model, and shows `from [...]` written after a trigger event (`item-added from [ItemCount(listId)] -> ...`) and after a schedule (`every 1 hours from [ItemCount(listId)] -> ...`). [NEEDS CLARIFICATION: Q2, should the hint also name the policy that starts from read models alone, `from [ItemCount(listId)] -> ...`?]
5. **Given** `policy Recount = readmodel from [ItemCount(listId)] -> counter -> recount(listId)` or the same text inside a `context`, **When** parsed, **Then** the same error.
6. **Given** `eventline-axi validate` or the playground on such a model, **When** run, **Then** the error shows as any other parse error does.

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

---

### Edge Cases

- The pattern is `readmodel`, then any whitespace including line breaks and comments, then `from`, then optional whitespace, then `[`; this is exactly the text main reads as a policy on `readmodel` today, so no other text changes meaning.
- `readmodel from[X]` with no space before `[` is the same error.
- `readmodel fromage` or `readmodel From [X]` is not the pattern; it stays what it is today (a read model declaration attempt with its own error).
- `view from [X] -> w -> go()` is an error today with the message `Expected "=" after the read model name`, because `view` is not covered by the old exception. [NEEDS CLARIFICATION: Q1, should `view from [` give the same hint?]
- The `automation-reads-event` rule suggests `"<event> from [Pending...] -> ..."`; for an event named `readmodel` that suggestion becomes the rejected pattern. [NEEDS CLARIFICATION: Q3, what should it suggest for an event named readmodel?]
- The playground highlighter and the docs grammar already leave `readmodel` uncolored before `from [` (spec 024); they stay as they are, so the error line reads as plain text up to `from`.
- Editor completion offers only the `readmodel Name(id) = ...` snippet and needs no change.
- The guarantee fixture `test/fixtures/guarantee/forms.dsl` writes `readmodel from [CartView] -> lister -> list(cartId)` as a form main accepts; that line moves to the fixture of forms that fail to parse, or is rewritten as `readmodel { cartId } from [CartView] -> ...`, and the regenerated goldens are explained in the PR.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The parser MUST reject a statement that starts with the word `readmodel` followed by `from` and `[` (the edge-case pattern) with a parse error at the line of `readmodel`, wherever a statement may start: top level, inside a `context`, and after `policy Name =`.
- **FR-002**: The error message MUST say that `readmodel` declares a read model and MUST show `from [...]` after a trigger event and after a schedule, using `ItemCount(listId)`-style placeholders taken from no particular model.
- **FR-003**: Every other text that main reads as a policy on, or a command by, `readmodel` MUST parse to the same model as on main (User Story 2).
- **FR-004**: The parser test `an event called readmodel still starts a policy, as on main` MUST drop the rejected form and keep the others; a new test MUST pin FR-001 and FR-002 for one-line, two-line and `policy Name =` input.
- **FR-005**: `docs/LANGUAGE.md` MUST say, next to the `worker` table of forms that keep their old meaning or next to the policy section on reading through a read model, that `readmodel from [...]` is a parse error and what to write instead; docs stay one sentence per line with no em dashes.
- **FR-006**: The keyword entry for `readmodel` in `lib/keywords.js` keeps its shape, so the highlighters and completion do not change; the parser comment and the FORMS entry that carried the old exception MUST be updated to the new meaning.
- **FR-007**: The release note in the PR MUST name the removed form and its replacement; the version is set at merge. [NEEDS CLARIFICATION: Q4, which version level?]
- **FR-008**: `site/eventline.js` stays under the 64,000-byte gzip budget, and the parser change, a P0 function, is benched against main.

### Key Entities

- **ParseError**: the existing error with a message and a line; no new entity.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The issue's repro, `readmodel from [ItemCount(listId)]` then `-> counter -> recount(listId)`, fails to parse with the hint, in the library, `validate` and the playground.
- **SC-002**: Every example under `examples/`, every docs sample and every test that does not use the rejected form parses to the same model as on main.
- **SC-003**: `parseOne` bench cells stay within 5% of main.
