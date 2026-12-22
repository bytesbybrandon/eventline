# Implementation Plan: Remove slo, @ops, @cost and region, retire the deployment diagram, keep data-classification

**Branch**: `feat/remove-slo-region-197-198` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

## Summary

Delete the constructs instead of deprecating them.
The system block parser stops reading `slo` and `region`, so they fall to `attrs` like any other key.
`slo`, `ops` and `cost` leave `ANNOTATIONS`, so they draw `unknown-annotation` like any other unknown name.
Every reader goes: `Model.regionCount`, the summary lines, the subtitle parts, the containers group label suffix, and the deployment diagram with its helpers, links, tabs, bench column and docs.
split-guard drops its region count and fires on any `@split(accept)` scope whose command rejects on history it reads.
`lib/rules/deprecations.js` and the `deprecated-construct` rule are deleted.
Examples, fixtures, goldens, the site bundles and the docs follow.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22
**Primary Dependencies**: none new; terser for the site build
**Storage**: N/A
**Testing**: `node --test` through `npm test`; guarantee goldens regenerated with `UPDATE_GOLDENS=1`
**Target Platform**: CLI and the browser bundle `site/eventline.js` plus the lazy `site/diagrams.js`
**Project Type**: library, CLI and static site in the `products/eventline` workspace
**Performance Goals**: P0 edit loop unchanged or faster; the changed P0 functions are `parseSystem` (one branch less), `parseAnnotations` (unchanged code, still listed), `splitIssues` (no region count) and `subtitle` (two parts less)
**Constraints**: `site/eventline.js` at most 62,500 bytes gzip; `site/diagrams.js` lowered to its measured size rounded up to the next 500
**Scale/Scope**: about 25 source files, 15 test files, 12 goldens, 15 docs

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | only deletions in `lib/`; no file access added | pass |
| II. Model is the source of truth | no diagram or rule reads anything the model no longer states; split-guard reads only the stated `@split` | pass |
| III. One implementation | the browser and CLI share every changed module; the playground and app lose the same tab | pass |
| IV. Performance | the changed P0 functions do less work; bench before and after in the PR | pass |
| V. Generated docs | RULES.md regenerated with `node scripts/build-rules-doc.js`; site bundles rebuilt | pass |
| VI. Verified changes | tests updated test-first, goldens regenerated on purpose and listed | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/061-remove-slo-region/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── tasks.md
└── checklists/removal.md
```

### Source Code (repository root)

```text
products/eventline/
├── lib/parser.js              # parseSystem: drop slo and region
├── lib/model.js               # drop Model.regionCount
├── lib/summary.js             # drop slo and region lines
├── lib/keywords.js            # ANNOTATIONS without cost, ops, slo; system sample without slo
├── lib/rules/core.js          # splitIssues and splitFinding without regions
├── lib/rules/catalogue.js     # split-guard text; deprecated-construct entry gone
├── lib/rules/deprecations.js  # deleted
├── lib/rules/host.js          # no deprecatedConstructs
├── lib/rules/index.js         # no carried subject
├── lib/diagram/kinds.js       # no deployment
├── lib/diagram/system.js      # subtitle, containers label, deployment and its helpers gone
├── lib/diagram/links.js       # deployment links and boxes gone
├── bin/eventline-axi          # render description
├── scripts/bench.js           # no deployment column; @link row to context
├── scripts/build-site.js      # no deployment export or kind
├── site/                      # playground, app, index tabs and samples; examples; rebuilt bundles
├── examples/                  # rate-limiter, twitter-pure, payment-webhook, billing
├── docs/                      # LANGUAGE, GLOSSARY, RULES (generated), SYSTEM-CONTEXT, ARCHITECTURE and others
├── test/                      # tests and goldens
└── PERFORMANCE-STANDARDS.md, EVENTLINE-AXI.md
docs-site/scripts/sync-docs.mjs  # system-context page description
```

## Complexity Tracking

None: the change only removes code.
