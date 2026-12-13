# Feature Specification: Document services and keep editor keywords in step with the language

**Feature Directory**: `specs/005-service-docs-keyword-source`

**Created**: 2026-12-13

**Status**: Draft

**Input**: User description: "Follow-ups left out of the service intellisense fix (PR #80): (1) service is not yet documented in docs/LANGUAGE.md or docs/ACTORS.md; (2) the editor keyword lists are four separate literals (site/app/complete.js, site/playground.js HEAD, docs-site/src/code/eventline.tmLanguage.json, docs-site/src/code/eventline-source.mjs); deriving them from one list would stop the next drift."

## Clarifications

### Session 2026-12-13

- Q: Should this work also make the CLI `actors` and `parse` outputs and the model summary list services? → A: No, defer it to a later change.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Learn the service declaration from the docs (Priority: P1)

A modeler who sees `service` in an example, or hears it exists, can find in the docs what it declares, how to write it, and how it differs from `actor`.

**Why this priority**: the language already accepts `service`, so every reader who meets it today has no reference; this is the gap users hit first.

**Independent Test**: read the actor docs and the language reference on the docs site, then write a model with a service that parses, issues a command and is drawn as a service.

**Acceptance Scenarios**:

1. **Given** the actor documentation page, **When** a reader looks for how to declare an internal service, **Then** the page shows the `service Name { ... }` form, at least one example, and when to choose `service` instead of `actor`.
2. **Given** the language reference, **When** a reader scans the section on actors and system context, **Then** it names `service` alongside `actor` and links to the full description.
3. **Given** a documented service example, **When** it is pasted into the playground, **Then** it parses without errors, and a command issued by the service is not reported as an unknown actor.
4. **Given** the documentation of a policy worker whose name matches a declared service, **When** a reader compares it with the system diagrams, **Then** the docs state that the worker is drawn as that service rather than as an anonymous worker, matching what the diagrams show.

---

### User Story 2 - New keywords reach every editor at once (Priority: P2)

A maintainer who adds a statement keyword to the language gets completion, highlighting and code-block recognition for it on both the playground and the docs site without editing four separate places, and is told by the test suite if any place is missed.

**Why this priority**: it prevents the next repeat of the `service` bug, but no user is blocked today once PR #80 lands.

**Independent Test**: temporarily remove one statement keyword from one editor surface, or add a keyword to the language without updating the editors, and see the test suite fail with a message naming the keyword and the surface.

**Acceptance Scenarios**:

1. **Given** the current language, **When** the test suite runs, **Then** every statement keyword the parser accepts at the start of a declaration is known to the playground completion, the playground highlighter, the docs-site highlighter and the docs-site code-block recognizer.
2. **Given** a maintainer adds a statement keyword to the language, **When** they have not made it known to every editor surface, **Then** the test suite fails and names the missing keyword and surface.
3. **Given** a keyword is only a keyword in a specific shape (such as `service Name {`, `policy Name =` or `event name`), **When** the same word is used as an ordinary name (for example `service -> go()`), **Then** no editor surface treats it as a keyword, exactly as today.
4. **Given** the change is complete, **When** a person uses the playground and docs site, **Then** completion suggestions, highlighting and code-block recognition behave exactly as they do after PR #80.

### Edge Cases

- A keyword the parser accepts only in a guarded shape (`service`, `policy`, `event`) keeps its guard on every surface.
- Words that act as keywords only inside a statement (`on`, `from`, `in`, `default`, `reject`) are not statement keywords and stay out of this list.
- `view` and `readmodel` are synonyms; both remain known everywhere.
- The command and policy snippets offered by completion are not keywords and are not required to come from the keyword list.
- A model that names an actor `Service` (as the current actor docs example does) keeps working and is not confused with the `service` declaration.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The actor documentation MUST describe the `service` declaration: its form, its free-form attributes, an example, and guidance on choosing `service` versus `actor`.
- **FR-002**: The language reference MUST mention `service` where it introduces actors and system context and link to the full description.
- **FR-003**: The docs MUST state the observable effects of declaring a service: a command it issues is attributed to a service rather than reported as an unknown actor, it appears as a service in the system diagrams, and a policy worker with the same name is drawn as that service.
- **FR-004**: Every documented `service` example MUST parse without errors.
- **FR-005**: The set of statement keywords MUST be defined in one place that the playground completion, playground highlighter, docs-site highlighter and docs-site code-block recognizer all follow.
- **FR-006**: The test suite MUST fail, naming the keyword and the surface, when a statement keyword the parser accepts is unknown to any editor surface.
- **FR-007**: Each guarded keyword MUST keep its guard on every surface, so the same word used as a name is not highlighted or recognized as a keyword.
- **FR-008**: User-visible editor behavior after the change MUST match the behavior after PR #80 for every existing keyword and for `service`.
- **FR-009**: Docs changes MUST follow the project's doc rules: one sentence per line and no em dashes.

### Key Entities

- **Statement keyword**: a word that starts a top-level declaration (`system`, `actor`, `service`, `context`, `boundary`, `view`, `readmodel`, `scenario`, `policy`, `event`), with an optional guard describing the shape that must follow it.
- **Editor surface**: one of the four places that need the keywords: playground completion, playground highlighter, docs-site highlighter, docs-site code-block recognizer.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reader can find the `service` form and an example from the actor docs page in one click from the language reference.
- **SC-002**: 100% of `service` examples in the docs parse cleanly in an automated check.
- **SC-003**: Adding a statement keyword requires changing the keyword definition in exactly one place for all four editor surfaces to know it.
- **SC-004**: Removing any single keyword from any single editor surface makes the test suite fail.
- **SC-005**: All existing tests, including the PR #80 regression tests, pass unchanged in meaning.

## Assumptions

- This work starts from `main` after PR #80 merges, or from a branch that includes it; the `service` editor support from PR #80 is the baseline.
- The `service` docs live as a section of the existing actor page rather than a new page, so no new docs-site page entry is needed.
- Service attributes are free-form key-value pairs with no defined meaning yet; the docs say so instead of inventing attribute semantics.
- The CLI `actors` and `parse` outputs and the summary counts do not list services today; changing that is out of scope for this feature and deferred to a later change.
- Statement keywords are the words the parser accepts at the start of a top-level declaration; in-statement words are excluded.
- The docs-site syntax grammar may be produced from the shared keyword definition at build time, or checked against it by a test; either satisfies FR-005 and FR-006 as long as a missed keyword fails the suite.
