# Feature Specification: Teach decisions that depend on an event not having happened

**Feature Directory**: `specs/007-absence-checks`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "Issue #82 (https://github.com/bytesbybrandon/eventline/issues/82), narrowed to option A: document absence checks with a `*` fact and a count guard, and reword `optional-on`."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Learn how to write an absence check (Priority: P1)

A modeler needs a decision that depends on something not having happened yet, such as claiming a username nobody has claimed.
They open the language reference and find a section that explains what a `*` fact reads, that it may be empty, and how a guard branches on its count, with a working example.

**Why this priority**: The notation already supports this; the gap is that nobody can find out.

**Independent Test**: Open `docs/LANGUAGE.md`, find the section from the command primitive, and run its example through the docs examples check.

**Acceptance Scenarios**:

1. **Given** the language reference, **When** a reader looks under the command primitive, **Then** a section titled for absence checks explains that a plain fact must have happened and a `*` fact reads zero or more matching events.
2. **Given** that section's example, **When** it is parsed and checked under every rule set, **Then** it raises no errors or warnings.
3. **Given** the example, **When** a reader looks for the refusal, **Then** the example refuses with `reject` when the count is above zero and records the claim on the default branch.

---

### User Story 2 - Get a finding that points to the right pattern (Priority: P2)

A modeler who writes `@optional` on an `on [...]` fact, trying to say "this may not have happened", gets a finding that says a plain fact must have happened and shows the `*` and count pattern instead of only saying to move the fact to `from [...]`.

**Why this priority**: The current wording sends people to read models, which lag, for exactly the checks that must read events.

**Independent Test**: Check a command with `on [x(id) @optional]` and read the finding.

**Acceptance Scenarios**:

1. **Given** a command with `on [username-claimed(username) @optional]`, **When** it is checked, **Then** `optional-on` warns, names the fact, and suggests `username-claimed*(username)` with a `count(username-claimed)` guard.
2. **Given** the rules reference page, **When** a reader looks up `optional-on`, **Then** its description says a plain fact must have happened and its fix offers both the `*` pattern and `from [...]`.

---

### Edge Cases

- A command with both a `*` fact and the same plain fact: unchanged behavior; no new finding.
- `@optional` on a `*` fact: still warned by `optional-on`, since a `*` fact can already be empty.
- A `*` fact that a guard never counts: unchanged; no new finding.

## Clarifications

### Session 2026-12-14

- Q: How should #82 be done? → A: Teach the pattern that already works (docs and `optional-on` wording); no new syntax.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `docs/LANGUAGE.md` MUST have a section under the command primitive that explains plain facts versus `*` facts and shows an absence check with `count(...)` and `reject`.
- **FR-002**: The section's example MUST parse and check with no errors or warnings under the core, eventmodeling and slicerm rule sets, and MUST pass the docs examples check.
- **FR-003**: The `optional-on` catalogue entry MUST say that a plain fact in `on [...]` must have happened, and its fix MUST offer the `*` and count pattern as well as `from [...]`.
- **FR-004**: The `optional-on` finding message MUST name the marked fact and suggest its `*` form with a `count(...)` guard.
- **FR-005**: `docs/RULES.md` MUST be regenerated from the catalogue.
- **FR-006**: No parsing, drawing or other rule behavior MUST change.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The new docs example produces zero errors and zero warnings under all three rule sets.
- **SC-002**: The `optional-on` finding for `on [username-claimed(username) @optional]` contains `username-claimed*(username)` and `count(username-claimed)`.
- **SC-003**: All existing tests pass, with only the tests that quote the old `optional-on` wording updated.

## Assumptions

- The glossary already says `*` means zero or more; the language reference links to it rather than repeating it in full.
- Tag-based queries for absence checks are #84 and stay out of scope.
