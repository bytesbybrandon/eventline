# Implementation Plan: Name both files and lines for repeated workers, events and flows in a folder model

**Branch**: `fix/folder-lines-214` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

## Summary

`ParseError` in `products/eventline/lib/parser.js` takes an optional third argument, the first declaration's line, and sets `err.first` from it.
The worker, flow and event repeat errors and the policy-name clash pass that line; `twice()` uses the same argument instead of setting `err.first` by hand.
`joined()` in `lib/folder.js` replaces ` on line ${err.first}` with ` in ${file} on line ${n}` instead of only ` (first on line N)`, which keeps the #51 form and covers the clash message.
Single-file messages do not change, because only the folder loader reads `err.first`.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test` from the root; new tests in `products/eventline/test/folder.test.js`.
**Target Platform**: Node library and CLI; the parser is bundled into `site/eventline.js`, `lib/folder.js` is not.
**Project Type**: library plus CLI plus static site, in an npm workspace (`products/eventline`).
**Performance Goals**: the parser change touches only error paths of P0 functions; benched against main, parse cells within 5%.
**Constraints**: `lib/` stays pure; `site/eventline.js` under 62,500 bytes gzip (main 62.1 kB); no version bump; no docs change.
**Scale/Scope**: two library files and one test file.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | the parser change adds no file access; the file names are added in `lib/folder.js`, the CLI side | pass |
| II. Model is the source of truth | no model change, only error text in folder models | pass |
| III. One implementation | one mapping in `joined()`, one carrier (`ParseError`'s third argument) | pass |
| IV. Performance | P0 functions changed on error paths only; benched against main | pass, to be measured |
| V. Generated docs | no rule catalogue change | pass |
| VI. Verified changes | test-first; site rebuilt; no golden changes expected | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/060-folder-repeat-lines/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
products/eventline/lib/parser.js          # ParseError(msg, line, first); worker, flow, event repeats and the policy clash pass the first line; twice() uses it
products/eventline/lib/folder.js          # joined() rewrites " on line ${err.first}"; shortcut comment removed
products/eventline/test/folder.test.js    # seven two-file tests (worker, event, flow, four policy clashes) and one same-file folder case
products/eventline/site/eventline.js      # rebuilt by node scripts/build-site.js
```

**Structure Decision**: the line travels on the error the parser already throws, so the folder loader keeps its one mapping and the browser bundle needs nothing new.

## Complexity Tracking

`repeats()` stays at CC 7 (target 8): the clash values become `[text, line]` pairs built by the same `||` and `?:` expressions, and the error is built inside the existing `if (clash)`, with no new branch.
