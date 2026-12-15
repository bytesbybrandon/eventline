# Implementation Plan: Declare whether a read model is updated inline or async

**Branch**: `feat/readmodel-update-86` | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

## Summary

`parseView` takes `@update(...)` out of a read model's annotations with a new `updateFrom`, beside #85's `appendFrom` and #87's `returnsFrom`, reusing `takeOnce` for a repeated annotation and reading the annotation's raw text, so a keyed, quoted, angle or two-value form is a parse error; it stores `view.update` as `'inline'` or `'async'`, present only when written.
Two core rules join `lib/rules/core.js`: `inline-foreign-event`, a new `inlineIssues` step at the end of `viewIssues`, which compares the contexts that record each folded event (`model.events.get(name).emittedBy[].context`) with the read model's own context; and `strong-async-read`, a new first branch in `factIssues` for a `@strong` read of an async read model.
The same `factIssues` skips `lagging-guard` for a read of an inline read model, so `lagging-guard`'s message and the guarantee golden do not change; `freshness` is untouched.
`facts()` gains one lookup, read model name to read model, so the read's mode is found in O(1).
One pure helper in `lib/diagram/system.js`, `modeOf(view)`, gives `inline`, `async projector` or nothing; the containers, deployment and data flow sub labels add it before the cache text, and only inline read models change their feeding arrows: from `Command API` in containers when a command records a folded event, and from each recording command or worker box in data flow, with the event log kept for events nothing in the diagram records.
The `views` command appends `update inline` or `update async` to the `annotations` column.
`parse -f json` carries `update` with no command change, because it serializes read models as parsed.
Models with no `@update` print what they print today, except the `rules` output and `docs/RULES.md`, which gain the two rules and the new `lagging-guard` fix text.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`; a new `test/readmodel-update.test.js`, plus the rules catalogue test, the docs examples test, `test/lagging-guard.test.js` (unchanged assertions keep passing) and the CLI command tests for `views`.
**Target Platform**: Node CLI; the parser, model, rules and diagrams are also bundled as `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: parse, check and one board render under 50 ms at 30 kB; a read model with no `@update` pays one property test in the rules and each diagram; an inline read model pays O(s·u) for s sources and u recorders per event in `inlineIssues`, and O(c·m + w·m) once per data flow diagram for the recorder index.
**Constraints**: `lib/` stays pure; docs one sentence per line, no em dashes; `site/eventline.js` at or under 60 kB gzip (57.6 kB today).
**Scale/Scope**: parser, core rules, catalogue, three diagram builders in `system.js`, the `views` command, four docs, one new test file, regenerated rules doc, rebuilt site bundle; no guarantee golden changes.

## Performance baseline (before)

`node scripts/bench.js` on `origin/main` at the branch point (2026-12-15):

```text
scale      bytes    parse ms  check ms  board ms  loop ms
1x         2646     0.62      0.43      1.76      1.67
10x        25857    2.37      1.77      16.26     11.79
50x        131177   6.08      7.99      179.33    162.60
50x+@link  131259   8.42      26.89     155.34    158.67
50x+@board 131259   6.38      85.02     152.26    141.36
site/eventline.js: 211.2 kB raw, 57.6 kB gzip
```

`bench.js` renders only the board, so the touched system diagrams were timed with the same scaled twitter model (a scratch script, not committed; the same script runs after the change and both tables go in the PR):

```text
scale  containers ms  dataflow ms  deployment ms
1x     0.59           0.32         0.54
10x    2.82           3.65         17.13
50x    22.99          26.63        1631.81
```

The deployment time at 50x is superlinear before this change; this ticket does not change its feeding loops, only the sub label, and must not make it worse.

P0 functions touched: `parseView` (and the new `updateFrom`), core `facts`, `factIssues`, `viewIssues` (and the new `inlineIssues`), `containers`, `dataflow`, `regionReaders`; their budget blocks are updated.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | parser, rules and diagrams stay free of file and network access | pass |
| II. Model is the source of truth | diagrams show only a written `@update`; the inline arrow is drawn from `Command API` or a recorder only when the model states that recorder; no projector box | pass |
| III. One implementation | `modeOf` is the one mode text for the three diagrams; `updateFrom` the one parser; the store comparison lives only in `inlineIssues`; site rebuilt | pass |
| IV. Performance | P0 functions touched as listed; budget blocks updated; bench before above and after in the PR | pass |
| V. Generated docs | both rules and the `lagging-guard` fix text in `lib/rules/catalogue.js`; `docs/RULES.md` regenerated; no new file in `docs/` | pass |
| VI. Verified changes | `npm test`, `node scripts/build-rules-doc.js`, `node scripts/build-site.js`, `node scripts/bench.js` | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/022-readmodel-update/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/readmodel-update.md
```

### Source Code (repository root)

```text
lib/parser.js                 # updateFrom takes @update out of a read model's annotations, with its parse errors; parseView calls it
lib/rules/core.js             # facts gains views by name; factIssues adds strong-async-read and skips lagging-guard on inline reads; viewIssues adds inlineIssues
lib/rules/catalogue.js        # inline-foreign-event, strong-async-read; lagging-guard fix text
lib/diagram/system.js         # modeOf; containers, dataflow and regionReaders sub labels and inline arrows
lib/commands/views.js         # update inline | update async at the end of the annotations column
docs/LANGUAGE.md              # Update modes part under Read models; lagging-guard advice in Absence checks; grammar; Notes and annotations line
docs/GLOSSARY.md              # Update mode entry; the two corrected Command sentences
docs/EVENT-MODELING.md        # one line on inline and async read models
docs/RULES.md                 # regenerated
test/readmodel-update.test.js # parse, parse errors, JSON, both rules and their messages, lagging-guard and freshness matrix, policy reads, three diagrams, views column, unchanged outputs
site/eventline.js             # rebuilt
```

**Structure Decision**: `updateFrom` sits beside `returnsFrom` in `lib/parser.js` because it reuses `takeOnce` and the raw annotation text #87 added.
Both rules live in `lib/rules/core.js` with the reads they judge: `strong-async-read` in `factIssues`, where `lagging-guard` and `freshness` already decide per read, so the three never double report; `inline-foreign-event` in `viewIssues`, the read model's own step.
`modeOf` lives in `lib/diagram/system.js`, the only file that draws the mode.
The playground highlighter, the modeling app editor and the docs site grammar color annotations generically (no annotation name is listed there today), so FR-012 needs no change; this is verified in implementation.

## Complexity Tracking

None.
