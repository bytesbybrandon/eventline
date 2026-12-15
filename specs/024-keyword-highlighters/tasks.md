# Tasks: Build the playground highlighter and docs grammar from the keyword list

**Input**: `specs/024-keyword-highlighters/`
**Tests**: in `test/keywords.test.js` and `test/docs-site.test.js`.

## Phase 1: Setup

- [X] T001 Run `npm test` before changes

## Phase 2: Foundational

- [X] T002 Test: `declarationPattern` with an injected list holding a fake keyword matches its sample and not its name form, in `test/keywords.test.js`
- [X] T003 Add `declarationPattern(list = KEYWORDS)` in `lib/keywords.js` and re-export it from `lib/index.js`

## Phase 3: User Story 1 - Add a keyword in one place (P1)

- [X] T004 [US1] Test: the committed `HEAD` line equals the one `declarationPattern` builds, in `test/keywords.test.js`
- [X] T005 [US1] Rewrite the `HEAD` line in `site/playground.js` from `declarationPattern` in `scripts/build-site.js`
- [X] T006 [US1] Tests: the docs grammar checks load the grammar from `eventline-grammar.mjs` in `test/keywords.test.js` and `test/docs-site.test.js`; the recognizer check reads group 2
- [X] T007 [US1] Add `docs-site/src/code/eventline-grammar.mjs`, drop the two `match` values from `eventline.tmLanguage.json`, load the grammar from the module in `docs-site/ec.config.mjs`
- [X] T008 [US1] Build `DECLARATION` from `declarationPattern` with flag `m` in `docs-site/src/code/eventline-source.mjs`

## Phase 4: User Story 2 - Coloring looks the same (P1)

- [X] T009 [US2] Test: `readmodel from [Cart]` and `event from [x]` leave the leading word uncolored and color `from` as a clause in the playground and docs grammar, in `test/keywords.test.js`

## Phase 5: Polish

- [X] T010 Say in `CONTRIBUTING.md` that a new keyword goes in `lib/keywords.js` only and `node scripts/build-site.js` carries it to the playground
- [X] T011 Run `node scripts/build-site.js`, `npm test`, the docs-site build, `node scripts/bench.js | tail -1` and the quickstart; check coloring in a browser
