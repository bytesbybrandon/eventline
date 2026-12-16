# Implementation Plan: Show every route that records a shared event

**Branch**: `fix/shared-event-guards-63` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

## Summary

Before any event box is placed, `hangEvents` gathers each command box's routes to each event it records, across every actor and declaration that shares the box.
`hangBranch` then takes the event box condition and the arrow label from that gathered route set, instead of from the branch that happens to run first.
One small pure helper turns a route set into text: `always` alone, blank for a default-only set, `if <guard>` or `<guard>` for one guard as today, and otherwise the guards joined by ` · ` with `default` last, capped at 60 characters on a box and 48 on an arrow.
Because every arrow from one command box to one event now carries the same label, the existing duplicate-arrow check folds a box's routes into one arrow, so no change to `addEdge` is needed.
A model with one route per box and event produces exactly today's text, so its output stays byte for byte the same.
The two swipe-right goldens are regenerated, `docs/LANGUAGE.md` gains a short section, and the site is rebuilt.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`; new cases in `test/board-crossings.test.js`; goldens in `test/guarantee.test.js`.
**Target Platform**: Node CLI and the browser bundle `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: P0, board under 50 ms at 30 kB; the gathering pass is O(c·β·m), the same order as `hangEvents` today.
**Constraints**: `lib/` stays pure; bundle at or under 60,000 bytes gzip (51.0 kB today); docs one sentence per line, no em dashes; no version bump.
**Scale/Scope**: one source file, one doc section, one test file, two goldens, the rebuilt site.

## Bench before

`node scripts/bench.js` on this branch at base 09a5957, 2026-12-16:

```text
scale      bytes    parse ms  check ms  board ms  loop ms   deploy ms
1x         2646     0.67      0.55      1.69      1.65      1.23
10x        26019    1.64      1.80      14.63     11.95     6.55
50x        132419   5.81      8.07      127.59    127.51    47.88
50x+@link  132501   4.85      10.89     130.68    124.92    43.66
50x+@board 132501   5.91      14.39     133.20    127.09    41.09
50x-shared 131177   5.12      6.84      49.43     56.37     185.99
site/eventline.js: 164.5 kB raw, 51.0 kB gzip
```

The after table is run the same way at the end of implementation, and both go in the PR.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | the helper and the gathering pass live in `lib/diagram/board.js` and touch no files | pass |
| II. Model is the source of truth | the board shows every route the model states, where today it shows one | pass |
| III. One implementation | board, SVG, Mermaid and DOT all read the same board edges and box conditions; site rebuilt | pass |
| IV. Performance | P0 change with bench before and after; same complexity order; bundle grows by a few hundred bytes at most | pass |
| V. Generated docs | no rule changes; the new doc section is one sentence per line, no em dashes; no new docs file | pass |
| VI. Verified changes | `npm test`, `node scripts/build-site.js`, bench tables in the PR | pass |

After design: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/035-shared-event-guards/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
lib/diagram/board.js        # routesByBox gathering in hangEvents; routeText helper; hangBranch reads both; budget blocks updated
test/board-crossings.test.js # issue model, two-command model, same-name blocks, cross-actor box, always plus guard, caps, clipped-equal guards, unchanged single-route output
test/fixtures/guarantee/example-swipe-right.json              # regenerated on purpose
test/fixtures/guarantee/example-swipe-right-pair-stream.json  # regenerated on purpose
docs/LANGUAGE.md            # "Several routes to one event" under Primitive 1: Commands
site/                       # rebuilt by node scripts/build-site.js (bundle, docs boards incl. CONSISTENCY swipe boards)
```

**Structure Decision**: all logic stays in `lib/diagram/board.js` beside `hangBranch`, because the routes are a board-drawing concern and nothing else reads them.

## Complexity Tracking

None.
