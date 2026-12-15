# Implementation Plan: Build the playground highlighter and docs grammar from the keyword list

**Branch**: `feat/keyword-highlighters-95` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

## Summary

`lib/keywords.js` gains `declarationPattern(list = KEYWORDS)`, which returns the source `^(\s*)(word(?=after)|...)` in list order, and `lib/index.js` re-exports it.
`scripts/build-site.js` rewrites the `const HEAD = /.../;` line in `site/playground.js` with `new RegExp(declarationPattern()).source`, which already escapes `/` and line terminators.
A new `docs-site/src/code/eventline-grammar.mjs` loads the JSON grammar and fills in the `declaration` match (every keyword but `event`, plus today's optional name capture) and the `eventDeclaration` match (`event` alone).
`docs-site/ec.config.mjs` and the tests load the grammar through it, and `eventline-source.mjs` builds `DECLARATION` from the same function.
All three built patterns are byte for byte the patterns committed today, so no coloring changes.

## Technical Context

**Language/Version**: JavaScript (CommonJS in `lib/` and `scripts/`, ES modules in `docs-site/`), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test` (`test/keywords.test.js`, `test/docs-site.test.js`, `test/site.test.js`).
**Target Platform**: the static site, the docs site build and the browser bundle.
**Performance Goals**: no P0 function changes; the builder runs once per build or page load, O(K) for K keywords, and the playground regex is unchanged.
**Constraints**: `lib/` stays pure; `site/eventline.js` stays under 60 kB gzip (the builder adds well under 100 bytes); docs one sentence per line, no em dashes.
**Scale/Scope**: one library function, one script edit, one new docs module, three edited docs-site or site files, two test files, one docs line.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `declarationPattern` is a pure string function; file reads stay in `scripts/` and `docs-site/` | pass |
| II. Model is the source of truth | no change to what diagrams draw | pass |
| III. One implementation | one builder feeds the playground, the grammar and the recognizer | pass |
| IV. Performance | no P0 change; bench not needed | pass |
| V. Generated docs | the `HEAD` line is generated and stale-checked; no generated doc changes | pass |
| VI. Verified changes | tests, site build, docs build | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/024-keyword-highlighters/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
lib/keywords.js                            # declarationPattern(list = KEYWORDS)
lib/index.js                               # re-export declarationPattern
scripts/build-site.js                      # rewrite the HEAD line in site/playground.js
site/playground.js                         # HEAD line, regenerated (unchanged bytes today)
site/eventline.js                          # rebuilt
docs-site/src/code/eventline-grammar.mjs   # new: JSON grammar plus the two built patterns
docs-site/src/code/eventline.tmLanguage.json  # drop the two match values
docs-site/src/code/eventline-source.mjs    # DECLARATION from declarationPattern, flag m
docs-site/ec.config.mjs                    # load the grammar from eventline-grammar.mjs
test/keywords.test.js                      # stale check for HEAD, grammar from the module, fake-keyword test, DECLARATION group 2
test/docs-site.test.js                     # four grammar checks read the module
CONTRIBUTING.md                            # a new keyword goes in lib/keywords.js only
```

**Structure Decision**: the builder lives with the list it reads, in `lib/keywords.js`; the regex-literal writing stays in `scripts/build-site.js`, the only place that writes a literal.

## Complexity Tracking

None.
