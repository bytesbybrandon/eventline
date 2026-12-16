# Tasks: A consistency guide with swipe right, username uniqueness and a daily limit

**Input**: `specs/026-consistency-guide/`
**Tests**: new `test/consistency-guide.test.js`; `test/docs-site.test.js`, `test/guarantee.test.js` and four scoped tests.

## Phase 1: Setup

- [X] T001 Run `npm test` before changes and note the count and the bundle size of `site/eventline.js`

## Phase 2: Foundational

- [X] T002 Scope `test/append-condition.test.js` (US5), `test/read-your-writes.test.js` (FR-010), `test/command-returns.test.js` (FR-009) and `test/parser.test.js` (declared null) to `billing`, `payment-webhook`, `rate-limiter`, `twitter-pure` (FR-015)
- [X] T003 Tests first: `test/consistency-guide.test.js` checks the three example files and every model block in `docs/CONSISTENCY.md` under the four profiles (no `error`, no `warn`), and that each block followed by `<!-- board: NAME -->` equals `examples/NAME.dsl` (FR-005, D2)

## Phase 3: User Story 3 - Username uniqueness (P2, smallest model first)

- [X] T004 [US3] Write `examples/username.dsl` (FR-004)

## Phase 4: User Stories 1 and 2 - Swipe right, pair stream vs DCB (P1)

- [X] T005 [US1] Write `examples/swipe-right.dsl` with the relaxed daily limit (FR-004, FR-006)
- [X] T006 [US2] Write `examples/swipe-right-pair-stream.dsl` (FR-004)

## Phase 5: The page (all stories)

- [X] T007 Write `docs/CONSISTENCY.md`: Reads, Guarantee, Caller; the three files verbatim with board markers; the strict snippet and trade-off; the `lagging-guard` console block; the comparison table; refusal and retry exhaustion; links to LANGUAGE.md and RULES.md; how GitHub readers draw boards (FR-001, FR-003, FR-006 to FR-009, FR-014, D1)

## Phase 6: Docs site (FR-002, FR-007)

- [X] T008 Tests first in `test/docs-site.test.js`: the six new SVGs are written, each image pair follows its model on the synced `consistency` page, no marker is left, and an unknown marker name fails
- [X] T009 Add the `consistency` entry to `PAGES`, `DESCRIPTIONS` and `LABELS`, and `boards()`/`placeBoards()` with their budget blocks, in `docs-site/scripts/sync-docs.mjs`
- [X] T010 Add `consistency` after `twitter-translation` in "Model a system" in `docs-site/astro.config.mjs`

## Phase 7: Polish

- [X] T011 Index row in `docs/README.md`, the files in `docs/EXAMPLES.md`, the sync-docs sentence in `docs/ARCHITECTURE.md` (FR-010)
- [X] T012 Generate the three goldens with `UPDATE_GOLDENS=1 node --test test/guarantee.test.js` and confirm no existing golden changed (FR-016)
- [X] T013 Run `npm test`, the docs-site build, the quickstart, and confirm `lib/`, `site/`, `scripts/build-site.js` are unchanged (FR-012, SC-003)
