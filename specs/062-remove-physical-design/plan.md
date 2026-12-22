# Implementation Plan: Remove the physical design annotations and the containers and data flow diagrams

**Branch**: `feat/remove-physical-202-203` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

## Summary

The five annotation names leave `ANNOTATIONS`, and the three readers of them go: the `shardKey` column in `boundaries`, the board's "shard by" bracket line, and the deployment diagram's "by <key>" and "cache ttl" parts (with `cacheOf` and `cacheText`).
`containers` and `dataflow` leave `KINDS` and `NAMES`, and their builders and the helpers only they use leave `lib/diagram/system.js`.
`lib/diagram/links.js` loses `fromContainers`, `fromDataflow` and every derived target into them, and the `containers` and `dataflow` boxes of each element.
The CLI help, the site split list, the playground and app tabs, the practice UI, the examples, the fixtures and the docs follow.
Nothing is special-cased: removed syntax gets what eventline already does for unknown syntax.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`; guarantee goldens regenerated on purpose; a scratch before-and-after drawing comparison for FR-012.
**Target Platform**: Node CLI; `lib/` is also bundled into `site/eventline.js` and `site/diagrams.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: no P0 function gets slower; the changed P0 functions (`linkMap` helpers, `shardSub`, `regionReaders`, board `shardNote` callers, `elements`) only lose work. Bench before and after.
**Constraints**: `lib/` stays pure; docs one sentence per line, no em dashes; `site/eventline.js` at or under 62,500 bytes gzip.
**Scale/Scope**: about 10 library files, 5 site files, 4 examples, about 20 test files, about 15 docs.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | only deletions in `lib/` | pass |
| II. Model is the source of truth | diagrams lose facts the model no longer states; nothing is inferred in their place | pass |
| III. One implementation | site bundles rebuilt from `lib/` | pass |
| IV. Performance | only removed work; bench before and after; `site/diagrams.js` budget lowered by a MINOR amendment | pass |
| V. Generated docs | `docs/RULES.md` regenerated; docs site synced | pass |
| VI. Verified changes | tests, goldens, site build, byte-identical comparison | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/062-remove-physical-design/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── tasks.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
products/eventline/lib/keywords.js            # five names out of ANNOTATIONS
products/eventline/lib/commands/boundaries.js # no shardKey column
products/eventline/lib/diagram/board.js       # no shardNote
products/eventline/lib/diagram/system.js      # containers, dataflow, workerBox, recorderIndex, inlineFeeds, cacheOf, cacheText out; shardSub and regionReaders stop reading the annotations
products/eventline/lib/diagram/kinds.js       # two kinds out
products/eventline/lib/diagram/links.js       # fromContainers, fromDataflow and every target into them out
products/eventline/bin/eventline-axi          # diagram help
products/eventline/scripts/build-site.js      # split list and kind names
products/eventline/site/index.html, site/app/index.html, site/playground.js, site/app/practice-ui.js, site/app/complete.js
products/eventline/examples/*.dsl             # annotations out
products/eventline/test/...                   # fixtures retargeted; removed-diagram tests out; goldens regenerated
products/eventline/docs/*.md, EVENTLINE-AXI.md, PERFORMANCE-STANDARDS.md; docs-site synced
specs/constitution.md                         # Principle IV states the site/diagrams.js budget (MINOR)
```

**Structure Decision**: deletion only; no new module or helper.

## Complexity Tracking

None.
