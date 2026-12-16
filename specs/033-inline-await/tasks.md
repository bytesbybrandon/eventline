# Tasks: Report a position wait on an inline read model

**Input**: `specs/033-inline-await/` (spec.md, plan.md, research.md, data-model.md, quickstart.md)
**Tests**: requested by SC-001 to SC-003; new ones go in `test/inline-await.test.js`, counting only `inline-await` findings unless a test is about another rule.

## Phase 1: Setup

- [X] T001 Run `npm test` and `node scripts/bench.js` on the branch before changes, and record the gzip bytes of `site/eventline.js`

## Phase 2: User Story 1 - Be told when a read model waits for a write it already holds (P1)

- [X] T002 [US1] Tests: the User Story 1 model warns once on the read model line with the exact FR-002 message; two awaited commands give one warning naming `@awaits(swipeRight, likeProfile)`; the short form `view` warns the same; `@accept` accepts it with no `accept-unused`; an unknown awaited name gives `inline-await` then `unknown-await`; an unrelated one gives `inline-await` then `unrelated-await`; an inline read model folding a foreign event gets both `inline-foreign-event` and `inline-await`; two read model lines of one name warn each on its own line, in `test/inline-await.test.js`
- [X] T003 [US1] Implement the `inline-await` finding first per read model in `awaitIssues` in `lib/rules/core.js`, updating its doc comment and budget block
- [X] T004 [US1] Add the `inline-await` entry with the FR-002 title, reason and fix and the FR-006 bad and good examples after `unrelated-await` in `lib/rules/catalogue.js`; test that the good example has no finding under core and the bad one exactly one, `inline-await`

## Phase 3: User Story 2 - Waits on async or undeclared read models stay quiet (P1)

- [X] T005 [US2] Tests: `@update(async)`, no `@update`, and `@update(inline)` with no `@awaits` are quiet; no example and no docs block other than `// fragment` and `// counterexample` gives an `inline-await` finding, in `test/inline-await.test.js`

## Phase 4: Polish

- [X] T006 One sentence after the `unrelated-await` sentence in "Read your own writes" in `docs/LANGUAGE.md`, and one after the wait-checks sentence in "Reading your own write" in `docs/CONSISTENCY.md`
- [X] T007 Run `node scripts/build-rules-doc.js` and `node scripts/build-site.js`, and confirm no golden, example or docs model block changed
- [X] T008 Run `npm test`, the quickstart, `node scripts/bench.js`, and measure the gzip bytes of `site/eventline.js`

## Dependencies

- T002 before T003; T004 after T003.
- T005 after T003.
- Polish runs last.

## Parallel Examples

- T005 adds tests to the same file as T002 but touches no shared code and can be written with it.

## Strategy

MVP is US1 plus US2 together, since the warning is only useful if waits on async or undeclared read models stay quiet.

Totals: 8 tasks; US1 3, US2 1, setup and polish 4.
