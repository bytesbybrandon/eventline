# Implementation Plan: Document services and keep editor keywords in step with the language

**Feature Directory**: `specs/005-service-docs-keyword-source` | **Date**: 2026-12-13 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/005-service-docs-keyword-source/spec.md`

## Summary

Document the `service` declaration in `docs/ACTORS.md` and point to it from `docs/LANGUAGE.md`.
Add one pure list of statement keywords, each with the shape that must follow it, in `lib/keywords.js`, exported from the library.
Two editor features build their keyword patterns from that list (playground completion and the docs-site code recognizer).
The two that cannot load the library at the moment they need it (the playground highlighter and the docs-site grammar file) keep their own pattern and are checked against the list by one table-driven test.
A second test compares the list with the statement words the parser accepts, so a keyword added to the parser alone fails the suite.

## Technical Context

**Language/Version**: CommonJS JavaScript on Node 22; browser scripts in `site/`; ES modules in `docs-site/`.

**Primary Dependencies**: none new; `commander` stays the only runtime dependency.

**Storage**: N/A

**Testing**: `node --test` via `npm test`; `node scripts/build-site.js` for the browser bundle.

**Target Platform**: Node CLI, the static site and playground, the Astro Starlight docs site.

**Project Type**: library plus CLI plus static sites.

**Performance Goals**: no change to parse, check or render; completion keeps its P0 budget.

**Constraints**: `lib/` stays pure (Principle I); `site/eventline.js` stays at or under 60 kB gzip.

**Scale/Scope**: 10 statement keywords, 4 editor features, 2 doc pages.

## Constitution Check

Before research:

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `lib/keywords.js` is data only, no I/O | pass |
| II. Model is the source of truth | no diagram change | pass |
| III. One implementation | browser and docs use the library's list; site rebuilt | pass |
| IV. Performance | completion builds its snippet list once at load; no per-keystroke cost; bundle grows by well under 1 kB | pass, bench before and after because `suggest` is P0 |
| V. Docs rules | one sentence per line, no em dashes, no new docs page | pass |
| VI. Verified changes | `npm test`, `build-site.js`, bench | pass |

After design: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/005-service-docs-keyword-source/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/keywords.md
├── checklists/
└── tasks.md             # TASKS state output
```

### Source Code (repository root)

```text
lib/keywords.js                                  # new: the statement keyword list
lib/index.js                                     # export KEYWORDS
site/app/complete.js                             # add a plain snippet for any keyword without a custom one
site/playground.js                               # unchanged pattern; checked by test
docs-site/src/code/eventline-source.mjs          # build the declaration shape from KEYWORDS
docs-site/src/code/eventline.tmLanguage.json     # unchanged pattern; checked by test
docs/ACTORS.md                                   # new "Services" section
docs/LANGUAGE.md                                 # mention service in section 6, link to ACTORS.md
test/keywords.test.js                            # new: list vs parser, list vs every editor feature
site/eventline.js                                # rebuilt by scripts/build-site.js
```

**Structure Decision**: one new library module and one new test file; everything else is an edit in place.

## Complexity Tracking

| Deviation | Why needed | Simpler alternative rejected because |
|---|---|---|
| SC-003 met for two of four features; the other two are test-checked | The playground highlights text before its lazily loaded library arrives, and the docs grammar is a static file read by the docs build | Deriving the highlighter would leave text uncolored until the library loads (breaks FR-008); generating the grammar adds a build step and folds the separate `event` rule into one pattern, changing how event names are colored |
