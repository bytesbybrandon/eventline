# Tasks: Block comments that span several lines

**Input**: `specs/036-block-comments/`
**Tests**: test-first, in `test/block-comments.test.js` (new), plus the existing suites.

## Phase 1: Setup

- [X] T001 Run `npm test` on the branch before changes and record the count; the five before-bench runs are in the lane scratchpad (spec SC-003)

## Phase 2: Foundational

- [X] T002 Tests for `blockComments(text)` in `test/block-comments.test.js`: token regime (after a name, after `)`), bracket regime guard (`src/*.dsl` kept, `( /* x */` opens), strings never, `//` before `/*`, no nesting, unclosed offset, scenario prose kept with an odd `"`, typed step brackets, context attribute values (value start, after whitespace, past the line end, quoted value), per `data-model.md` Scan result `spans` and `unclosed`
- [X] T003 Implement `blockComments` and `maskComments` in `lib/comments.js` with one small function per regime and P0 budget blocks, per `data-model.md` Block comment span `start`/`end` and Masked text
- [X] T004 Export `blockComments` from `lib/index.js` (not `maskComments`)

## Phase 3: User Story 1 - Write a note that spans several lines (P1)

- [X] T005 [US1] Tests in `test/block-comments.test.js`: a block between statements, wrapping a command, inside `[ ]`, `( )`, `{ }`, between keyword and name for every lookahead form in FR-002, `/*` in a string, and a model without `/*` parsing identically, each compared with the hand-written model without the block (JSON, whitespace runs in strings squashed)
- [X] T006 [US1] In `lib/parser.js` `parse()`, parse `maskComments(text, spans)` when the text contains `/*`; read context attribute values through the line where a block closes with whitespace collapsed at the join; store scenario `text` from the original; quote the original in `fail()`; update the header comment

## Phase 4: User Story 2 - Line numbers stay right (P1)

- [X] T007 [US2] Tests in `test/block-comments.test.js`: error after a five-line block, error inside a list naming the command's line, finding lines, trailing block outside `endLine` for command, read model and policy, `linkMap` ranges, folder model file and line
- [X] T008 [US2] SC-001 test in `test/block-comments.test.js`: the fixture set (examples/, site/examples/, test/fixtures/ except parse-errors.json texts, catalogue examples, docs model blocks, inline sources in test/guarantee.test.js) with blocks inserted at the SC-001 points parses with every `line` and `endLine` shifted exactly; fix `lib/parser.js` for any gap found

## Phase 5: User Story 3 - Unclosed block (P1)

- [X] T009 [US3] Tests in `test/block-comments.test.js`: `Unclosed "/*"` at the opener's line before any other error, stray `*/` keeps today's error, folder model names the file
- [X] T010 [US3] Throw `Unclosed "/*"` from `parse()` in `lib/parser.js` using `data-model.md` Scan result `unclosed`

## Phase 6: User Story 4 - Editors and docs (P2)

- [X] T011 [US4] Tests: playground painting in a `node:vm` sandbox (three-line block, unclosed paints to the end, `src/*.dsl` not painted, painted spans equal `blockComments` on the fixture set), `rangesOf`, completion quiet in a block in `test/app-complete.test.js`, auto-pairing quiet in a block in `test/app-editing.test.js`
- [X] T012 [US4] `site/playground.js`: one-entry memo over `eventline.blockComments`, `paintMirror` paints spans, `hlLine` on masked lines, `rangesOf` on masked lines (memo per `data-model.md` Memo)
- [X] T013 [P] [US4] `site/app/complete.js`: memo and quiet `suggest` inside a span; update the budget block
- [X] T014 [P] [US4] `site/app/editing.js`: take `blockComments` from the bundle or `lib/comments.js`, memo, `plain`/`isCode` quiet inside a span; update budget blocks
- [X] T015 [P] [US4] `lib/keywords.js`: the `event` `after` pattern accepts `/*` where it accepts `//`
- [X] T016 [P] [US4] `docs-site/src/code/eventline.tmLanguage.json`: `comment.block.eventline` rule before `string`; test in `test/docs-site.test.js` that a sample with a block comment is scoped and recognized by `eventline-source.mjs`
- [X] T017 [P] [US4] `docs/LANGUAGE.md`: comments section with the early-close warning and the section 8 grammar; `docs/ARCHITECTURE.md`: a row for `lib/comments.js`

## Phase 7: User Story 5 - Node version for the docs site (P3)

- [X] T018 [P] [US5] Test reading `docs-site/package.json` and the lockfile root `engines` in `test/block-comments.test.js`
- [X] T019 [P] [US5] `engines` in `docs-site/package.json` and `docs-site/package-lock.json` root; one line in `CONTRIBUTING.md`

## Phase 8: Polish

- [X] T020 Run `node scripts/build-site.js`; report the gzip size of `site/eventline.js`
- [X] T021 Five runs of `node scripts/bench.js` after, medians against before, and the one-off block-comment timing (one header block within 10%, under 1 ms extra at 30 kB)
- [X] T022 `npm test`, `node scripts/measure.js lib --max-cc 30 --no-coverage`, and the quickstart

## Dependencies

- T003 before every later phase; T004 before T012 to T014.
- Tests before their implementation in each story; US1 before US2 (both edit `parse()`), US3 after US1.
- US4 and US5 depend only on Phase 2.
- Polish last.

## Parallel examples

- US4: T013, T014, T015, T016 and T017 touch different files.
- US5: T018 and T019 alongside US4.

## Strategy

MVP is Phase 2 plus US1 (blocks parse); US2 and US3 complete the parser; US4 and US5 follow.

Totals: 22 tasks; setup 1, foundational 3, US1 2, US2 2, US3 2, US4 7, US5 2, polish 3.
