# Implementation Plan: A consistency guide with swipe right, username uniqueness and a daily limit

**Branch**: `feat/consistency-guide-90` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

## Summary

A new page, `docs/CONSISTENCY.md`, walks three models through Reads, Guarantee and Caller.
The three models are new files in `examples/`, and the page quotes each one verbatim.
A board marker, an HTML comment such as `<!-- board: swipe-right -->` on the line after a model block, tells `sync-docs.mjs` where to put that example's light and dark board when the docs site builds; GitHub shows nothing for the comment.
`sync-docs.mjs` gains a `boards()` step that draws the event model board of each example a page marks, and a `placeBoards()` step that replaces each marker with the image pair; the billing diagrams stay as they are.
A new test checks the three files and every model block on the page under all four profiles, and checks that each marked block equals its example file.
Four existing tests are scoped to the original four examples, and the three guarantee goldens are generated on purpose.

## Technical Context

**Language/Version**: JavaScript, Node 22 (CommonJS tests, ES module `sync-docs.mjs`).
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test` (new `test/consistency-guide.test.js`, `test/docs-site.test.js`, `test/docs-examples.test.js`, `test/guarantee.test.js`, the four scoped tests).
**Target Platform**: docs site (Astro Starlight) and the CLI on the example files.
**Project Type**: library plus CLI plus static site; this change touches docs, examples, the docs-site build script and tests.
**Performance Goals**: `sync-docs.mjs` is P2 (< 2 s); three more renders add milliseconds.
**Constraints**: `lib/`, `site/` and `scripts/build-site.js` unchanged; bundle byte for byte the same; docs one sentence per line, no em dashes.
**Scale/Scope**: one page, three examples, one build script, one new test, five edited tests, three goldens, four docs edits.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `lib/` not touched; file access stays in `sync-docs.mjs` and tests | pass |
| II. Model is the source of truth | boards are drawn from the example files, never by hand | pass |
| III. One implementation | boards use the same `render` as the CLI and playground | pass |
| IV. Performance | `boards()` is O(E · render), E = marked examples; its budget block is written | pass |
| V. Generated docs | boards generated at build, not committed; no rules doc change | pass |
| VI. Verified changes | new and updated tests, goldens on purpose, docs-site sync run | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/026-consistency-guide/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/guide.md
```

### Source Code (repository root)

```text
docs/CONSISTENCY.md                 # new page: Reads, Guarantee, Caller; three model blocks with board markers, the strict snippet, the lagging-guard console block, the comparison table
examples/swipe-right.dsl            # DCB tags, relaxed daily limit, @returns, @position, Matches @update(async) @awaits
examples/swipe-right-pair-stream.dsl  # boundary Pair(pairId), swipeRight in Pair(pairId)
examples/username.dsl               # boundary Username(username), claimUsername, reject TAKEN
docs-site/scripts/sync-docs.mjs     # PAGES and LABELS entries, description; boards() and placeBoards(); log line counts diagrams
docs-site/astro.config.mjs          # "consistency" after "twitter-translation" in "Model a system"
docs/README.md                      # index row
docs/EXAMPLES.md                    # lists the three files
docs/ARCHITECTURE.md                # sync-docs also draws the boards a page marks
test/consistency-guide.test.js      # new: clean under four profiles; marked blocks equal their files
test/docs-site.test.js              # new SVGs written; each board follows its model; no marker left
test/append-condition.test.js       # US5 scoped to the original four examples
test/read-your-writes.test.js       # FR-010 scoped
test/command-returns.test.js        # FR-009 scoped
test/parser.test.js                 # declared-null test scoped
test/fixtures/guarantee/*.json      # three new goldens (UPDATE_GOLDENS=1)
```

**Structure Decision**: the board placement lives in `sync-docs.mjs` beside the billing diagrams; the original four example names are one shared list in a small test helper only if more than one test needs it, else written inline in each test.

## Complexity Tracking

None.
