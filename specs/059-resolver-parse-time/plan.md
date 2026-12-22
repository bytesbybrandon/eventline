# Implementation Plan: Recover the parse time the name resolver added

**Branch**: `perf/resolver-208` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

## Summary

The name index in `lib/scopes.js` stores a name's one entry directly, and an array only when several scopes define the name.
Entries are created with element lists of their final size, one descriptor is reused for every hidden write, and loops over model lists are indexed.
A resolved reference gets no `[target]` array, and `lost` is written only when a context is missing.
While the index is built, it records each entry one scope defines twice in the hidden `model.repeated`, and sets qualified box names when a second scope appears.
`repeats()` in `lib/parser.js` reads `model.repeated` and the index instead of building its own string-keyed Maps.
Output does not change; the gain is about 740 kB less allocation per 50x parse.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`; the guarantee goldens, `test/context-names.test.js`, and a scripted `parse -f json` comparison against main.
**Target Platform**: Node CLI and the browser bundle `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: no slower than main on the paired separate-process microbench (SC-001); at least 500 kB less allocation per 50x parse (SC-002).
**Constraints**: `lib/` stays pure; no output change; `site/eventline.js` aims for 0 bytes of gzip growth, and any growth is a stop for the owner; docs one sentence per line, no em dashes.
**Scale/Scope**: `lib/scopes.js`, `lib/parser.js`, three one-line reader changes, one test regex, `PERFORMANCE-STANDARDS.md`.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `lib/scopes.js` and `lib/parser.js` stay pure | pass |
| II. Model is the source of truth | same resolution, same errors | pass |
| III. One implementation | the repeat checks reuse the index instead of a second pass | pass |
| IV. Performance | P0 change with bench before and after; budget blocks current; bundle under 62,500 | pass, the #207 exception stays open (Clarification Q1) |
| V. Generated docs | no generated doc changes | pass |
| VI. Verified changes | tests, site build, bench | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/059-resolver-parse-time/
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
products/eventline/lib/scopes.js        # index shape, add and pick helpers, shared descriptor, matches and lost, model.repeated, budget blocks, doc comments
products/eventline/lib/parser.js        # repeats() from model.repeated and the index; budget block
products/eventline/lib/flows.js         # pairs reads target
products/eventline/lib/rules/flows.js   # flowIssues reads target
products/eventline/lib/rules/core.js    # awaitIssues: matches.length
products/eventline/test/context-names.test.js  # LEAK matches repeated; index shape and repeat-order tests
products/eventline/PERFORMANCE-STANDARDS.md    # parse row with the exception and new figures
products/eventline/site/eventline.js    # rebuilt
```

**Structure Decision**: `pick` is exported from `lib/scopes.js` for `repeats()`; parser.js already depends on model.js, which requires scopes.js, so there is no new cycle.

## Complexity Tracking

| Item | Why | Simpler option rejected |
|---|---|---|
| Index value is an entry or an array | a per-name array or Map costs about 150 to 400 bytes per element | always an array: the measured allocation was the bulk of the resolver's |
