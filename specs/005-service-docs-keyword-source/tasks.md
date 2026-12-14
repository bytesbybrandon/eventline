# Tasks: Document services, one rule per keyword, and docs examples that work

**Input**: design documents in `specs/005-service-docs-keyword-source/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/keywords.md, quickstart.md

**Tests**: requested by the spec (FR-006, FR-009, FR-010, SC-002, SC-004).

## Phase 1: Setup

- [X] T001 Record a baseline with `node scripts/bench.js` and keep the table for the pull request (plan Constitution Check IV)

## Phase 2: Foundational

- [X] T002 Create `lib/keywords.js` with the 13 words and their `after`, `sample`, `declares` and `asName` fields from the spec Keyword rules table and research.md R4 (data-model.md `StatementKeyword.word`, `StatementKeyword.after`, `StatementKeyword.sample`, `StatementKeyword.declares`, `StatementKeyword.asName`; contracts/keywords.md), and export `KEYWORDS` from `lib/index.js`

US1 docs use the brace-less form, and US3 needs the parser to agree with the docs, so T002 and the parser change in US2 come before the docs are finalized.

## Phase 3: User Story 2 - One rule per keyword everywhere (Priority: P2, built first because US1 and US3 depend on the parser change)

**Goal**: the parser and all four editor features follow `KEYWORDS`.

**Independent Test**: quickstart.md steps 2 and 3.

- [X] T003 [US2] Write `test/keywords.test.js`: word set equals `FORMS` words in `lib/parser.js`; each `sample` parses and adds to `declares`; each `asName` parses as a command issued by the word; each `sample` starts with the keyword and each `asName` does not on the playground `HEAD` (from `site/playground.js` source), the grammar `declaration` or `eventDeclaration` rule (`docs-site/src/code/eventline.tmLanguage.json`), the docs recognizer (`looksLikeEventline`) and completion (a snippet labelled with the word exists); messages name keyword and feature; run it and record the failures
- [X] T004 [US2] In `lib/parser.js`, make the `actor` and `service` `FORMS` guards accept a name without `{`, and read attributes in `parseActor` and `parseService` only when `{` follows (FR-004, research.md R3); update the parse error message's list of statement starts
- [X] T005 [P] [US2] In `site/app/complete.js`, read `KEYWORDS` (`require('../../lib/keywords.js')` in Node, `root.eventline.KEYWORDS` in the browser), add a plain snippet for each keyword without a custom one, and change the `service` snippet to `service ` (FR-007, research.md R5); update `test/app-complete.test.js` for the new snippet
- [X] T006 [P] [US2] In `site/playground.js`, rewrite `HEAD` to the list's shapes (research.md R4)
- [X] T007 [P] [US2] In `docs-site/src/code/eventline.tmLanguage.json`, rewrite `declaration` and `eventDeclaration` to the list's shapes, keeping `event` in its own rule
- [X] T008 [P] [US2] In `docs-site/src/code/eventline-source.mjs`, replace the declaration, named-policy and event-declaration shapes with one shape built from `lib.KEYWORDS`
- [X] T009 [US2] Update existing tests in `test/playground.test.js` and `test/docs-site.test.js` only where a Keyword rules change requires it (SC-005)
- [X] T010 [US2] Run `node scripts/build-site.js`, then `npm test`

## Phase 4: User Story 1 - Learn services and when to use them (Priority: P1)

**Goal**: the actor page and language reference document `service` and the decision rule.

**Independent Test**: the US3 docs test passes for both pages, and a documented service raises no `unknown-actor` finding.

- [X] T011 [US1] In `docs/ACTORS.md`, reword the introduction, replace or remove the internal-component actor examples, and add a "Services" section with the form with and without attributes, free-form attributes, an example issuing a command, an example named as a policy worker, the decision rule, and the FR-003 effects (FR-001, FR-002, FR-003)
- [X] T012 [US1] In `docs/LANGUAGE.md` section 6, state the actor, service and external rule in one sentence each with a link to the Services section (FR-002, SC-001)

## Phase 5: User Story 3 - Docs examples that follow the guidelines (Priority: P3)

**Goal**: every complete docs example parses, fragments are marked, and every page follows the writing rules.

**Independent Test**: quickstart.md step 4.

- [X] T013 [US3] Write `test/docs-examples.test.js`: for each block in `docs/*.md` that `tagEventline` would tag (data-model.md `DocsExample.kind`), skip `// fragment` and `// counterexample` blocks, otherwise require parse and no `error` findings with file and line in the message; fail on any em dash and on prose lines matching `[.!?] [A-Z]` outside code and tables, with an abbreviation allowlist (FR-009, FR-010, research.md R7 and R8); run it and record the failures
- [X] T014 [US3] Fix each flagged example in `docs/*.md` by correcting it or adding the marker, keeping each page's teaching intent
- [X] T015 [US3] Fix each flagged em dash and two-sentence line in `docs/*.md`
- [X] T016 [US3] Run `npm test`

## Phase 6: Polish

- [X] T017 Run quickstart.md steps 2 to 4 by hand and restore the files (SC-004)
- [X] T018 Run `node scripts/bench.js`, compare with T001, and check `site/eventline.js` gzip stays at or under 60 kB
- [X] T019 Deferred by the captain: run the `docs-steward` skill in maintain mode from a stable local copy after merge, so `.documentation/project.json` does not record a temporary path (queued as eventline-docs-steward-refresh-q5)

## Dependencies

- T001 before T004 and T005.
- T002 before T003; T003 before T004 to T008; T004 to T008 before T009; T009 before T010.
- US1 (T011, T012) after T004, because the docs use brace-less declarations.
- T013 after T010; T014 and T015 after T013, and T014 after T011 and T012 so the new docs are checked too; T016 last in US3.
- Polish after all stories.

## Parallel Examples

- T005, T006, T007 and T008 touch different files and wait only on T003.
- T011 and T012 can run alongside T013.

## Implementation Strategy

Build order is US2, then US1, then US3, because the docs depend on the parser change.
MVP for readers is US1; it ships in the same pull request.

Totals: 19 tasks; US2 8, US1 2, US3 4, setup, foundational and polish 5; parallel group T005 to T008.
