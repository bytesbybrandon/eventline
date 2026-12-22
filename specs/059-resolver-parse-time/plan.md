# Implementation Plan: Recover the parse time the name resolver added

**Branch**: `perf/resolver-208` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

## Summary

The name index in `lib/scopes.js` keeps one array per name, created at its final size, with an entry per scope.
Entries are created with element lists of their final size, and loops over model lists are indexed.
A resolved reference gets no `[target]` array, and `lost` is written only when a context is missing.
While the index is built, it records each entry one scope defines twice in the hidden `model.repeated`, and sets qualified box names when a second scope appears.
`repeats()` in `lib/parser.js` reads `model.repeated` and the index instead of building its own string-keyed Maps.
Output does not change; parse comes back within about 2% of the pre-#51 baseline and allocates about 400 kB less than main per 50x parse.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`; the guarantee goldens, `test/context-names.test.js`, and a scripted `parse -f json` comparison against main.
**Target Platform**: Node CLI and the browser bundle `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: faster than main on the separate-process microbench, with the ratio to the pre-#51 baseline recorded (SC-001); at least 300 kB less allocation than main per 50x parse (SC-002).
**Constraints**: `lib/` stays pure; no output change; `site/eventline.js` grows by at most the 114 bytes gzip the owner approved; docs one sentence per line, no em dashes.
**Scale/Scope**: `lib/scopes.js`, `lib/parser.js`, three one-line reader changes, one test regex, `PERFORMANCE-STANDARDS.md`.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `lib/scopes.js` and `lib/parser.js` stay pure | pass |
| II. Model is the source of truth | same resolution, same errors | pass |
| III. One implementation | the repeat checks reuse the index instead of a second pass | pass |
| IV. Performance | P0 change with bench before and after; budget blocks current; bundle under 62,500 | pass; the #51 parse exception narrows and stays open, and the owner approved 114 bundle bytes |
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
products/eventline/lib/scopes.js        # index shape, add and pick helpers, matches and lost, model.repeated, budget blocks, doc comments
products/eventline/lib/parser.js        # repeats() from model.repeated and the index; budget block
products/eventline/lib/flows.js         # pairs reads target
products/eventline/lib/rules/flows.js   # flowIssues reads target
products/eventline/lib/rules/core.js    # awaitIssues: matches.length
products/eventline/test/context-names.test.js  # LEAK matches repeated; index shape and repeat-order tests
products/eventline/PERFORMANCE-STANDARDS.md    # parse row narrows the exception; bundle row records the bytes
products/eventline/site/eventline.js    # rebuilt
```

**Structure Decision**: `pick` is exported from `lib/scopes.js` for `repeats()`; parser.js already depends on model.js, which requires scopes.js, so there is no new cycle.

## Complexity Tracking

| Item | Why | Simpler option rejected |
|---|---|---|
| `model.repeated` recorded while indexing | `repeats()` would otherwise index the same elements again with string keys | a second pass: about 245 kB per 50x parse |
