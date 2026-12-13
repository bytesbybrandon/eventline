# Tasks: Document services and keep editor keywords in step with the language

**Input**: design documents in `specs/005-service-docs-keyword-source/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/keywords.md, quickstart.md

**Tests**: requested by the spec (FR-004, FR-006, SC-002, SC-004).

## Phase 1: Setup

- [ ] T001 Record a baseline with `node scripts/bench.js` and keep the table for the pull request (plan Constitution Check IV)

## Phase 2: Foundational

No shared prerequisites: User Story 1 touches only docs and User Story 2 only code, so each starts directly.

## Phase 3: User Story 1 - Learn the service declaration from the docs (Priority: P1)

**Goal**: a reader finds the `service` form, an example, choice guidance and its effects from the actor page and the language reference.

**Independent Test**: every `service` example in the docs parses, and a command issued by a documented service raises no `unknown-actor` finding.

- [ ] T002 [US1] Add a test in `test/docs-site.test.js` that extracts every fenced example containing a `service Name {` line from `docs/ACTORS.md` and `docs/LANGUAGE.md`, parses each with `lib/index.js`, and asserts no parse error and no `unknown-actor` finding for commands issued by a declared service (FR-004, SC-002)
- [ ] T003 [US1] Add a "Services" section to `docs/ACTORS.md` after "Examples": the `service Name { key: value }` form, attributes as free-form key-value pairs with no defined meaning, one example with a service issuing a command and one naming a policy worker, a rule for choosing `service` (internal software the system runs) versus `actor` (people and outside callers), and the three effects listed in research.md R6 (FR-001, FR-003, FR-009)
- [ ] T004 [US1] Add one sentence naming `service` with a link to the new section in `docs/LANGUAGE.md` section 6 (FR-002, SC-001)
- [ ] T005 [US1] Run `npm test` and confirm T002 passes

## Phase 4: User Story 2 - New keywords reach every editor at once (Priority: P2)

**Goal**: one keyword list in `lib/keywords.js`; completion and the docs code recognizer build from it; the playground highlighter, the docs grammar and the parser are checked against it.

**Independent Test**: quickstart.md steps 2 and 3 make the suite fail with the keyword and the feature named.

- [ ] T006 [US2] Write `test/keywords.test.js` first: (a) words in `KEYWORDS` equal the `w === '<word>'` words in `FORMS` of `lib/parser.js` minus `every`, `cron`, `from`; (b) for each keyword, `sample` starts with the keyword on all four features and `notKeyword`, when set, does not, with failure messages naming keyword and feature (data-model.md `StatementKeyword.sample`, `StatementKeyword.notKeyword`, FR-006, FR-007); run it and record that it fails because `lib/keywords.js` does not exist
- [ ] T007 [US2] Create `lib/keywords.js`: a frozen array of the 10 keywords with `word`, `after`, `sample`, `notKeyword`, with `after` mirroring the parser guards in research.md R4 (data-model.md `StatementKeyword.word`, `StatementKeyword.after`; contracts/keywords.md)
- [ ] T008 [US2] Export `KEYWORDS` from `lib/index.js`
- [ ] T009 [P] [US2] In `site/app/complete.js`, read `KEYWORDS` (`require('../../lib/keywords.js')` in Node, `root.eventline.KEYWORDS` in the browser) and, once at load, append `snip(word, word + ' ', word.length + 1)` for each keyword with no custom snippet; update the budget block if CC changes (research.md R5)
- [ ] T010 [P] [US2] In `docs-site/src/code/eventline-source.mjs`, replace the hand-written declaration, named-policy and event-declaration shapes with one shape built from `lib.KEYWORDS` (`^\s*(word(?=after)|...)` per keyword), keeping the other shapes unchanged
- [ ] T011 [US2] Run `node scripts/build-site.js` to rebuild `site/eventline.js`
- [ ] T012 [US2] Run `npm test`: `test/keywords.test.js` and all PR #80 regression tests pass (FR-008, SC-005)

## Phase 5: Polish

- [ ] T013 Run quickstart.md steps 2 and 3 by hand and restore the files (SC-004)
- [ ] T014 Run `node scripts/bench.js` and compare with T001; check `site/eventline.js` gzip size stays at or under 60 kB
- [ ] T015 Run the `docs-steward` skill in maintain mode to refresh `.documentation/project.json` (AGENTS.md)

## Dependencies

- T001 before T009.
- US1 (T002 to T005) and US2 (T006 to T012) are independent.
- T006 before T007; T007 before T008; T008 before T009 and T010; T009 and T010 before T011; T011 before T012.
- Polish after both stories.

## Parallel Examples

- US1 and US2 can run side by side.
- Within US2, T009 and T010 touch different files and both wait only on T008.

## Implementation Strategy

MVP is User Story 1: the docs close the gap readers hit today.
User Story 2 follows as its own increment in the same pull request.

Totals: 15 tasks; US1 4, US2 7, setup and polish 4; parallel pair T009 and T010.
