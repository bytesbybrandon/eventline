# Implementation Plan: Document services, one rule per keyword, and docs examples that work

**Feature Directory**: `specs/005-service-docs-keyword-source` | **Date**: 2026-12-13 (revised) | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/005-service-docs-keyword-source/spec.md`

## Summary

Three increments on one branch.
US1 documents `service` and the actor, service and external decision rule on the actor page and in the language reference.
US2 adds `lib/keywords.js`, one list of statement keywords with the shape that must follow each, a keyword example and a name example; the parser accepts brace-less `actor` and `service`; completion and the docs code recognizer build from the list; the playground highlighter and docs grammar are updated to the same shapes and a table-driven test checks parser and all four editor features against the list.
US3 adds a docs check (complete examples parse with no error findings, fragments and counterexamples are marked, one sentence per line, no em dashes) and fixes the docs it flags.

## Technical Context

**Language/Version**: CommonJS JavaScript on Node 22; browser scripts in `site/`; ES modules in `docs-site/`.

**Primary Dependencies**: none new.

**Storage**: N/A

**Testing**: `node --test` via `npm test`; `node scripts/build-site.js`; `node scripts/bench.js`.

**Target Platform**: Node CLI, the static site and playground, the Astro Starlight docs site.

**Project Type**: library plus CLI plus static sites.

**Performance Goals**: parse, check and render unchanged within noise; completion and `parseOne` keep their P0 budgets.

**Constraints**: `lib/` stays pure; `site/eventline.js` at or under 60 kB gzip; docs rules (one sentence per line, no em dashes).

**Scale/Scope**: 13 keyword words (12 rows), 4 editor features, the parser, 2 doc pages for US1, 103 example blocks across `docs/` for US3.

## Constitution Check

Before research:

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `lib/keywords.js` is data; the docs check lives in `test/` | pass |
| II. Model is the source of truth | brace-less declarations add no drawn content | pass |
| III. One implementation | browser and docs use the library list; site rebuilt | pass |
| IV. Performance | `parseOne` and `suggest` are P0; one optional-brace branch and a load-time snippet merge; bench before and after | pass |
| V. Docs rules | US3 enforces them for all of `docs/`; no new page | pass |
| VI. Verified changes | `npm test`, `build-site.js`, bench, docs-steward maintain | pass |

After design: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/005-service-docs-keyword-source/
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/keywords.md
├── checklists/
└── tasks.md
```

### Source Code (repository root)

```text
lib/keywords.js                                  # new: statement keyword list
lib/index.js                                     # export KEYWORDS
lib/parser.js                                    # brace-less actor and service
site/app/complete.js                             # snippets for keywords without a custom one; service snippet without kind
site/playground.js                               # HEAD updated to the list's shapes
docs-site/src/code/eventline-source.mjs          # declaration shape built from KEYWORDS
docs-site/src/code/eventline.tmLanguage.json     # declaration and eventDeclaration updated to the list's shapes
docs/ACTORS.md, docs/LANGUAGE.md                 # US1
docs/*.md                                        # US3 fixes
test/keywords.test.js                            # new: list vs parser and all four editor features
test/docs-examples.test.js                       # new: docs examples and writing rules
site/eventline.js                                # rebuilt
```

**Structure Decision**: two new library and test modules; everything else is edited in place.

## Complexity Tracking

| Deviation | Why needed | Simpler alternative rejected because |
|---|---|---|
| Two of four editor features are test-checked, not built from the list (spec FR-005, SC-003) | The playground highlights text before its lazily loaded library arrives; the docs grammar is a static file read by the docs build | Approved by the captain; building all four is queued |
