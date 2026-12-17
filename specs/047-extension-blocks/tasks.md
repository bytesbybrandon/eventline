# Tasks: Extension blocks

**Input**: `specs/047-extension-blocks/`
**Tests**: `products/eventline/test/extension-blocks.test.js`, `test/block-comments.test.js`, `test/keywords.test.js`, `test/site.test.js`, `test/guarantee.test.js`.

## Phase 1: Setup

- [ ] T001 Record `node scripts/bench.js` before (done in plan.md) and run `npm test` on the unchanged branch

## Phase 2: Foundational

- [ ] T002 Tests: `balanced()` unchanged for `( )`, `{ }` and `[ ]` regions (existing parser, block comment and namespaced annotation tests), and `raw()` on a namespaced annotation keeps its output
- [ ] T003 `balanced(braces)` and `raw(braces)` in `lib/parser.js`; `namespacedAnnotation()` uses `raw()` and sets the non-enumerable `at`; shared `notNs` message

## Phase 3: User Story 1 - Blocks in the parse output (P1)

- [ ] T004 [US1] Tests: text as written with `//`, block comments, strings holding `}`, blank lines, `\r\n`; `line` and `endLine`; empty block; written order across namespaces; hyphenated namespaces; stray `)`, `]`, `(`; `http://x/}`; odd `"`; `{` on the next line; a scenario after a block; no `extensionBlocks` key without a block, in `test/extension-blocks.test.js`
- [ ] T005 [US1] The `extension` form and `parseExtension` in `lib/parser.js`; `extensionBlocks` and its JSON key in `lib/model.js`
- [ ] T006 [US1] Tests: braces-only blocks in the comment scanner (stray `)`, stray `(` before a later block comment, a block comment holding `}`, a context attribute `extension:`), in `test/block-comments.test.js`
- [ ] T007 [US1] The extension head, `BRACE` and `brackets(st, limit, re)` in `lib/comments.js`

## Phase 4: User Story 2 - The keyword rule (P1)

- [ ] T008 [US2] Tests: one per row of the issue's keyword table and `extension -> go()` with a branch, in `test/extension-blocks.test.js`
- [ ] T009 [US2] The `extension` entry in `lib/keywords.js` and its snippet in `site/app/complete.js`; `keywords.test.js` passes

## Phase 5: User Story 3 - Parse errors (P1)

- [ ] T010 [US3] Tests: inside a context, `Arch`, `1arch`, `eventline`, unclosed, and a context block holding `note 1) a/*b`, each message and line
- [ ] T011 [US3] Make them pass in `lib/parser.js`

## Phase 6: User Story 5 - unchecked-namespace counts blocks (P2)

- [ ] T012 [US5] Tests: blocks only, annotations only (message unchanged), both, the earliest line, a loaded namespace not reported
- [ ] T013 [US5] The tally helper in `lib/rules/annotations.js`; title and why in `lib/rules/catalogue.js`; `node scripts/build-rules-doc.js`

## Phase 7: User Story 4 - A loaded extension reads its blocks (P1)

- [ ] T014 [US4] Tests with the kernel's example: a clean block and its overlay with sources inside the block; a bad line; an unknown element; two blocks in order with their start lines; inline and block facts in one overlay in written order across two elements; copies with no block parser, a non-list return, and a parser that throws after reporting; another namespace's block still read; `workshop` keeps errors
- [ ] T015 [US4] `inline`, `blocks` and the overlays in `lib/rules/extensions.js`, returning `{ loaded, findings, overlays, factSources }`

## Phase 8: Polish

- [ ] T016 `docs/LANGUAGE.md`: "Extension blocks" section, grammar line, `unchecked-namespace` paragraph
- [ ] T017 `node scripts/build-site.js`; measure `site/eventline.js`; update the bundle row of `PERFORMANCE-STANDARDS.md`
- [ ] T018 Budget blocks for every changed P0 function
- [ ] T019 `parse -f json` of every example equals main; guarantee goldens unchanged
- [ ] T020 `npm test` from the root; `node scripts/bench.js` after, alternating with main
