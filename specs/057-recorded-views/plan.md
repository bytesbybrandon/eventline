# Implementation Plan: Draw read models nothing reads when their events are live

**Branch**: `feat/recorded-views-212` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

## Summary

A new helper `liveEvents(model)` in `lib/diagram/board.js` collects the live events: `Model.recordedEvents` of each command, each policy rule's events and each policy's trigger event.
`unusedIds` marks a read model used when a command or policy reads it, it has a `@trigger`, or one of its sources is in that set, and judges workers as before.
The playground label becomes "Show loose ends" on both pages; docs, comments and two tests follow.
A throwaway prototype of exactly this change measured `site/eventline.js` at 62,164 bytes gzip (+77 on main's 62,087), and `site/diagrams.js` unchanged at 7,533.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none; the browser storage key `eventline.showUnused` is unchanged.
**Testing**: `npm test` (`test/diagram.test.js`, `test/workers.test.js`, `test/site.test.js`, `test/playground.test.js`, `test/board-crossings.test.js`).
**Target Platform**: browser bundle and Node CLI.
**Performance Goals**: P0; `liveEvents` is O(c·β·m + p·r·m), linear in model size, run once per pruned board.
**Constraints**: `lib/` stays pure; `site/eventline.js` at or under 62,500 bytes gzip; docs one sentence per line, no em dashes.
**Scale/Scope**: one source function changed, one added, two pages, four docs or comments, three test files.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `board.js` stays pure | pass |
| II. The Model Is the Only Source of Truth | the board still draws only what the model states; only the default filter of the playground changes | pass |
| III. One Implementation, Browser and CLI | one helper, shared by every caller of `buildBoard` | pass |
| IV. Performance Is Part of Correctness | P0 bench and a prune micro-bench before and after | pass |
| V. Rules and Docs Are Generated | no rule changes, so `docs/RULES.md` is not regenerated | pass |
| VI. Verified Changes, Public by Default | tests first, site build, docs-steward refresh | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/057-recorded-views/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── tasks.md
└── checklists/loose-ends.md
```

### Source Code (repository root)

```text
products/eventline/lib/diagram/board.js            # liveEvents helper; unusedIds reads it
products/eventline/site/index.html                 # label "Show loose ends"
products/eventline/site/app/index.html             # label "Show loose ends"
products/eventline/site/eventline.js                # rebuilt
products/eventline/docs/LANGUAGE.md                # worker paragraph: loose ends
products/eventline/docs/ARCHITECTURE.md            # crossings test line: loose ends
products/eventline/PERFORMANCE-STANDARDS.md        # board row: loose ends hidden
products/eventline/test/diagram.test.js            # two changed tests, new live-event cases
products/eventline/test/workers.test.js            # test title
products/eventline/test/board-crossings.test.js    # header comment
products/eventline/test/playground.test.js         # label on both pages
.documentation/project.json                        # docs-steward refresh, root kept "."
```

**Structure Decision**: the helper sits beside `unusedIds`, its only caller, because `unusedIds` is already over its CC and CRAP budgets (spec FR-001).
It is not exported and not on `Model`, so the bundle grows only by the helper.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| `unusedIds` stays over its CC 8 and CRAP 10 targets (CC 10 on main measured without coverage, 11 and CRAP 11.1 on the branch; its old block said 12) | the live-event logic goes in `liveEvents` and `addRecorded`, so `unusedIds` gains only one `.some` check | splitting `unusedIds` further is a refactor the issue does not ask for |
| `placeViews` stays over its CC target (11 measured on main and on the branch; its old block said 6 derived) | the US4 placement goes in `triggerBefore`, so `placeViews` gains no branch | splitting `placeViews` is outside the issue |
