# Feature Specification: Document services, one rule per keyword, and docs examples that work

**Feature Directory**: `specs/005-service-docs-keyword-source`

**Created**: 2026-12-13

**Revised**: 2026-12-13 (after independent checklist review and captain feedback)

**Status**: Draft

**Input**: User description: "Follow-ups left out of the service intellisense fix (PR #80): (1) service is not yet documented in docs/LANGUAGE.md or docs/ACTORS.md; (2) the editor keyword lists are four separate literals (site/app/complete.js, site/playground.js HEAD, docs-site/src/code/eventline.tmLanguage.json, docs-site/src/code/eventline-source.mjs); deriving them from one list would stop the next drift."
Revision feedback: draft one rule per keyword (for example `actor` with and without braces); state the approved two-of-four deviation; reconcile the actor page and explain service versus actor and internal versus external; name the right diagrams; decide on `every`, `cron` and `from`; put the decision rule in the spec; add work to bring docs examples in line with the guidelines.

## Clarifications

### Session 2026-12-13

- Q: Should this work also make the CLI `actors` and `parse` outputs and the model summary list services? → A: No, defer it to a later change.
- Q: Should all four editor features be built from the one keyword list? → A: Two are built from it and two are checked against it by tests; building all four is queued as a later change.
- Q: Should `every`, `cron` and `from` be statement keywords? → A: Draft says yes, because each starts a top-level statement; pending captain review.

## Keyword rules (draft for captain review)

A statement keyword is a keyword only when the text after it has the shape below.
Anywhere else the word is an ordinary name, for example an actor called `service` in `service -> go()`.
The parser and every editor feature MUST use these same shapes.

| Keyword | Is a keyword when followed by | Keyword example | Same word as a name |
|---|---|---|---|
| `system` | a name | `system Shop {` | `system -> go()` |
| `context` | a name | `context Billing {` | `context -> go()` |
| `actor` | a name, with or without `{ attributes }` | `actor User` or `actor User { auth: session }` | `actor -> go()` |
| `service` | a name, with or without `{ attributes }` | `service Mailer` or `service Mailer { team: growth }` | `service -> go()` |
| `boundary` | a name | `boundary Cart(cartId)` | `boundary -> go()` |
| `view`, `readmodel` | a name; `readmodel from [` stays a policy on an event named `readmodel` | `readmodel CartSummary(cartId) = ...` | `readmodel from [A] -> w -> go()` |
| `scenario` | a quoted title | `scenario "checkout" {` | `scenario -> go()` |
| `policy` | a name and `=` | `policy Fan = x-done -> w -> go()` | `policy -> go()` |
| `event` | an event name other than `from`, then `{`, a comment or the end of the line | `event item-added { id }` | `event -> go()`, `event from [A] -> w -> go()` |
| `every` | a number and a time unit | `every 5 minutes -> w -> go()` | `every -> go()` |
| `cron` | a quoted schedule | `cron "0 * * * *" -> w -> go()` | `cron -> go()` |
| `from` | `[` | `from [Cart] -> w -> go()` | `from -> go()` |

Changes from today's parser: `actor` and `service` no longer require braces.
Changes from today's editors: `every` and `cron` become keywords, and all four editor features use the shapes above instead of today's slightly different ones (for example the docs code recognizer accepts `actor User` with no braces today, and will keep doing so because the parser now accepts it).

## Actor, service and system external (decision rule)

- Use `actor` for a person, or an outside program that uses the system the way a person would, by calling its commands with its own credentials (for example a partner integration with an API key).
- Use `service` for a component inside the system being modeled, such as a worker or an internal service that issues commands or runs a policy.
- List a system the model depends on, or one that pushes events into it (such as a payment provider's webhook), in the `system` block's `external:` list; commands it issues are translations, not ordinary state changes.
- A `service` is always internal; the language has no external service declaration, and service attributes have no defined meaning.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Learn services and when to use them (Priority: P1)

A modeler can find in the docs what `service` declares, how to write it, and how to choose between `actor`, `service` and a system external.

**Why this priority**: the language already accepts `service`, and the current actor page tells readers to model services as actors.

**Independent Test**: read the actor page and the language reference, then write a model with a service, an actor and an external that parses, checks without unknown-actor findings, and draws each in its documented place.

**Acceptance Scenarios**:

1. **Given** the actor page, **When** a reader looks for internal services, **Then** it shows the `service Name` form with and without attributes, an example, and the decision rule above.
2. **Given** the actor page's introduction and examples, **When** a reader compares them with the decision rule, **Then** none contradicts it: the introduction no longer calls actors "services", and examples of internal components use `service`.
3. **Given** the language reference section on actors and system context, **When** a reader scans it, **Then** it names `actor`, `service` and system externals with the decision rule in one sentence each and links to the details.
4. **Given** a documented service example, **When** it is pasted into the playground, **Then** it parses, and a command issued by the service is not reported as an unknown actor.
5. **Given** a policy worker whose name matches a declared service, **When** a reader compares the docs with the diagrams, **Then** the docs say the containers and dataflow diagrams draw it as that service, and say nothing about the deployment diagram that the diagram does not show.

---

### User Story 2 - One rule per keyword everywhere (Priority: P2)

A maintainer who changes or adds a statement keyword changes its rule in one list, and the test suite fails, naming the keyword and the place, if the parser or any editor feature disagrees.

**Why this priority**: it prevents the next repeat of the `service` bug and removes today's small disagreements between editors.

**Independent Test**: change one keyword's shape in one editor feature, or add a statement word to the parser alone, and see the suite fail with the keyword and the place named.

**Acceptance Scenarios**:

1. **Given** the keyword list, **When** the suite runs, **Then** for every keyword its keyword example is accepted by the parser and treated as the keyword by all four editor features, and its name example is not treated as the keyword by any of them.
2. **Given** a statement word the parser accepts that is not in the list, **When** the suite runs, **Then** it fails and names the word.
3. **Given** a keyword removed from the list, **When** the suite runs, **Then** it fails if the parser or any editor feature still treats it as a keyword.
4. **Given** the change is complete, **When** a person uses the playground and docs site, **Then** completion, highlighting and code-block recognition behave as before, except for the changes listed under Keyword rules.

---

### User Story 3 - Docs examples that follow the guidelines (Priority: P3)

A reader can paste any complete example from the docs into the playground and it works, and every doc page follows the project's writing rules.

**Why this priority**: 38 of the 103 example blocks in `docs/` fail to parse today; some are deliberate fragments, many are mistakes that teach wrong syntax.

**Independent Test**: an automated check parses every complete example in `docs/` and reports none failing, and flags doc lines that break the writing rules.

**Acceptance Scenarios**:

1. **Given** any example in `docs/` marked as a complete model, **When** it is parsed and checked, **Then** it parses and has no error-level findings.
2. **Given** an example that is deliberately a fragment or shows wrong syntax on purpose, **When** a reader sees it, **Then** it is visibly marked as a fragment or a counterexample and the automated check skips it.
3. **Given** any page in `docs/`, **When** the writing check runs, **Then** it finds one sentence per line and no em dashes.

### Edge Cases

- `actor User` on its own line followed by another statement declares an actor with no attributes.
- `actor -> go()` and `service -> go()` remain commands issued by someone named `actor` or `service`.
- `view` and `readmodel` are synonyms; both remain known everywhere.
- In-statement words (`on`, `in`, `as`, `default`, `reject`) are not statement keywords and keep their current highlighting.
- The command and policy snippets offered by completion are not keywords.
- An undeclared issuer named like a service (for example `mailer -> send()` with no `service Mailer`) is still reported as an unknown actor; the docs say to declare it.
- A service that issues no commands and only names a policy worker is documented with its own example.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The actor page MUST describe `service`: its form with and without attributes, that attributes are free-form with no defined meaning, an example of a service issuing a command, an example of a service named as a policy worker, and the decision rule.
- **FR-002**: The actor page's introduction and examples MUST be reconciled with the decision rule, and the language reference MUST state the decision rule and link to the actor page.
- **FR-003**: The docs MUST state these effects of declaring a service: a command it issues is attributed to the service rather than reported as an unknown actor; it appears as a service in the system diagrams' people view; a policy worker with the same name is drawn as that service in the containers and dataflow diagrams.
- **FR-004**: The parser MUST accept `actor Name` and `service Name` without braces, as declarations with no attributes.
- **FR-005**: The statement keywords and their shapes MUST be defined in one list. Playground completion and the docs code recognizer MUST be built from it. The playground highlighter and the docs grammar MUST be checked against it by tests, because the highlighter runs before its library loads and the grammar is a static file read by the docs build.
- **FR-006**: The test suite MUST fail, naming the keyword and the place, when the parser or any editor feature disagrees with the list on a keyword example or a name example, or when the parser accepts a statement word missing from the list.
- **FR-007**: Completion MUST NOT suggest an attribute with no defined meaning in the `service` snippet.
- **FR-008**: Editor behavior MUST match the behavior after PR #80 except for the changes listed under Keyword rules.
- **FR-009**: Every example in `docs/` MUST either parse with no error-level findings or be marked as a fragment or counterexample, and an automated check MUST enforce it.
- **FR-010**: Every page in `docs/` MUST use one sentence per line and no em dashes, and an automated check MUST enforce it.

### Key Entities

- **Statement keyword**: a word that starts a top-level statement, with the shape that must follow it, a keyword example and a name example, as listed under Keyword rules.
- **Editor feature**: playground completion, playground highlighter, docs-site highlighter, docs-site code-block recognizer.
- **Docs example**: a code block in `docs/`, either a complete model, a fragment, or a counterexample.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reader reaches the `service` section from the language reference in one link.
- **SC-002**: 100% of docs examples marked complete parse with no error-level findings, and the check runs in the test suite.
- **SC-003**: Changing a keyword's shape needs one edit to the list plus, at most, edits the test suite names in the playground highlighter and the docs grammar.
- **SC-004**: Changing any single keyword's shape in any single editor feature, or in the parser, makes the suite fail.
- **SC-005**: All existing tests pass, updated only where a listed Keyword rules change requires it.

## Assumptions

- This work starts from `main` after PR #80.
- The `service` docs live as a section of the actor page, so no new docs page is needed.
- The CLI `actors` and `parse` outputs and the summary do not list services; deferred to a later change.
- The deployment diagram draws a policy worker as an async worker even when a service has its name; aligning it is out of scope and recorded as a follow-up.
- Building all four editor features from the list is queued as a later change.
- Fixing a broken docs example may mean correcting the example or marking it as a fragment; the teaching intent of each page is kept.
