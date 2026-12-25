# Implementation Plan: Draw a large eventline model one context at a time

**Branch**: `feat/eventline-context-view` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

Narrowing is a selection inside the renderers, never a second model.
`buildBoard(model, { context })` lays out only the context's commands, read models, policies and workers, while every lookup (events and their recorders, read models, commands, box names) still reads the whole, untouched model; what the selection references from elsewhere is drawn with a mark (`recorded in Catalog`, `in Management`, `outside any context`) and a dashed outline.
The context map, the system context and the flow diagram take the same option through `BUILDERS[kind](model, opts)`.
Three pure functions in `lib/summary.js`, which both browser bundles already share, answer the overview questions: `contexts(model)`, `contextOf(model, name)` and `contextTies(model)`; the context map, the new `contexts` listing, `deps` and the home view all read them.
The CLI adds `--context` to `diagram` and `diagrams`, a `contexts` command, a context in `deps`, `contexts` in the counts and the large-model overview and note.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new; `commander` for the option, the existing `Formatter` for output.
**Storage**: none.
**Testing**: `npm test`; new `products/eventline/test/context-view.test.js`, additions to `toon-output.test.js`, `cli-commands.test.js`, `site.test.js` and `folder.test.js`.
**Target Platform**: Node CLI and the two browser bundles `site/eventline.js` and `site/diagrams.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: whole-model renders unchanged within the 5% gate; one context's board at most a fifth of the whole board's time and a tenth of its width on the generated large model (SC-001).
**Constraints**: `lib/` stays pure; the model is never mutated or derived again (FR-002); box ids are the whole model's (FR-007); docs one sentence per line, no em dashes; bundle budgets 62,500 and 8,000 bytes gzip.
**Scale/Scope**: about 72 kB, 20 contexts and 240 commands for the generated model; one context of it is about 12 commands.

## Constitution Check

Before research:

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | the selection, `contexts`, `contextOf` and `contextTies` are pure; only `lib/commands/contexts.js` and `bin/` print or write | pass |
| II. The Model Is the Only Source of Truth | an element of another context is drawn with the context the model states for it, never as assumed, not declared or not modeled; nothing new is implied | pass |
| III. One Implementation | the CLI and the browser call the same `render(..., { context })`; the stub forwards options so the browser bundles narrow the same way | pass |
| IV. Performance | `placeCommands`, `placeViews`, `placeReads`, `placePolicies`, `placeDecides`, `lookups`, `buildBoard` and `contextMap` are P0 and change; bench before and after, budget blocks updated; whole-model path does no extra work beyond one `null` check per phase | pass, with bench |
| V. Rules and Docs | no rule changes; LANGUAGE.md, ARCHITECTURE.md and EVENTLINE-AXI.md updated in the docs style; no new docs file | pass |
| VI. Verified Changes | `npm test`, `node scripts/build-site.js`, `node scripts/bench.js` before and after; public text names no private repository or tool | pass |

After design: unchanged; every gate still passes, and the one P0 cost added to the whole-model path is a `part` argument that is the model itself.

## Design

### The selection (board)

- `selection(model, context)` in `lib/diagram/board.js` returns `{ context, commands, views, policies, workers }`, each the whole model's array filtered by `x.context === context`; with no context it returns the model itself, so the whole-model path is unchanged.
- `layoutBoard(model, todo, part)` passes `part` where the phases iterate statements today: `commandGroups`, `orderCommands`, `placeViews`, `placePolicies`, `placeUnusedWorkers` and the slice loop.
  Lookups (`lookups`, `Model.box`, `model.events`, `Model.runWorkers`) keep reading `model`, so ids and the "is it recorded anywhere" answers are the whole model's.
- `lookups` gains `elsewhere(name)`: for an event with recorders, the contexts of those recorders when none is in the selection, in written order (`outside any context` for a recorder in none); empty on the whole board.
- New marks, in `research.md` R3:
  - An event recorded only elsewhere gets a box where a view of the selection reads it (placed by `placeViews` before the view, as `triggerEvent` places a policy's trigger) or a policy of the selection starts on it, with `sub: recorded in Catalog` and `elsewhere: true`.
  - In a checks note it reads `product-added (recorded in Catalog)` instead of `(assumed)`.
  - `readModel()` and `placeRuleCommand()` look the name up in the whole model before drawing "not declared" or "not modeled"; a read model, command or named policy found in another scope is drawn with `sub: in Management` (or `outside any context`) and `elsewhere: true`, without its sources or branches.
- `dashFlags` and `svg.js`'s dashed test include `elsewhere`, so the box and its repeats are dashed like the other stated-elsewhere boxes.
- Actors and outside systems come from the selection's commands, as today.
- Timer boxes, the to-do read model a profile implies and repeats come from the existing phases run on the selection.
- The board gains `context: 'Stock'`, and `svg.js`'s heading and `<title>` and `boardToGraph`'s title append ` · Stock` after `event model`, so the heading reads `Shop · event model · Stock`.
- `buildBoard` keys its cache by `${profiles}|${showUnused}|${context}`, so a narrowed board is never the whole one; `pruneBoard` uses the whole model's `unusedIds`, so "unused" keeps its whole-model meaning.

### Other diagrams

- `render` passes `opts` to `BUILDERS[kind](model, opts)`, and `scripts/build-site.js`'s `splitStub` forwards `arguments` instead of only `model`.
- `contextMap(model, opts)` draws one node per context name from `contexts(model)` (FR-009a) and its arrows from `contextTies(model)` without the outside pseudo-context; with `opts.context` it keeps that node, the nodes joined to it by an arrow, and those arrows.
- `context(model, opts)` with `opts.context` runs `people` on the selection's commands, drops outside systems with no inbound command, and titles the diagram `Shop · system context · Stock`.
- `flow(model, opts)` with `opts.context` keeps flows with a step whose `context` is it; none left throws `NO_FLOWS` with the message saying no flow has a step in that context.

### Shared functions (`lib/summary.js`)

- `contextNames(model)`: unique names in first-block order.
- `contextOf(model, name)`: FR-012, using the statements' `line` (folder models already number lines across files in file order).
- `contextTies(model)`: for each event, every recording context times every using context (`OUTSIDE` for a statement in no context when the model has contexts), pairs with differing ends, in first-block order.
- `contexts(model)`: the FR-009 rows, with the outside row last when anything is in no context.
- `largeModel(model)`: at least two contexts and more than 60 unique names (commands, read models, events, named policies, workers).
- All are exported from `lib/index.js`.

### CLI

- `bin/eventline-axi`: `--context <name>` on `diagram` and `diagrams`; `contexts <file>` with `-f` and `--extension`; the large-model note on `diagram eventmodel` and `diagrams` without `--context`; `diagrams --context X` defaults `-o` to `diagrams/X`.
- `lib/commands/diagram.js` validates the name (FR-005, with `@productline/kernel/nearest` for the suggestion, as `flow-step` does) and refuses `--links` (FR-010) before drawing.
- `lib/commands/contexts.js` prints the rows through `Formatter.formatOutput`, joining `uses` and `usedBy` with `, ` for TOON and text, and arrays in JSON; an empty result prints the hint.
- `lib/commands/deps.js` adds `context` after `kind`.
- `lib/summary.js`'s `summarize` and `countLines` add `contexts`; `printHome` adds the table and the hint for a large model, and the JSON form gains `contexts`.
- `site/index.html`'s counts sample gains the `contexts` line.

### Test model

`products/eventline/test/fixtures/large-model.js` ports the mock's generator (20 contexts, 3 things each, 4 commands per thing, cross-context policies); `scripts/bench.js` requires it for its narrowed-board row.

## Project Structure

### Documentation (this feature)

```text
specs/072-eventline-context-view/
├── spec.md
├── plan.md
├── research.md
├── research/narrow-probe.js
├── data-model.md
├── quickstart.md
├── contracts/cli.md
├── checklists/requirements.md
└── tasks.md            (next step)
```

### Source Code (repository root)

```text
products/eventline/
├── bin/eventline-axi                 --context, contexts, home view, note
├── lib/index.js                      exports contexts, contextOf, contextTies
├── lib/summary.js                    shared context functions, counts
├── lib/diagram/index.js              opts to BUILDERS
├── lib/diagram/board.js              selection, marks, cache key, title
├── lib/diagram/svg.js                elsewhere is dashed, context in the heading
├── lib/diagram/system.js             contextMap and context narrowing, one node per name
├── lib/diagram/flow.js               flows of one context
├── lib/commands/contexts.js          new listing
├── lib/commands/diagram.js           name check, --links refusal, default folder
├── lib/commands/deps.js              context field
├── scripts/build-site.js             BUILDERS stub forwards arguments
├── scripts/bench.js                  narrowed-board row on the large model
├── site/index.html                   counts sample
├── EVENTLINE-AXI.md, docs/LANGUAGE.md, docs/ARCHITECTURE.md
└── test/
    ├── fixtures/large-model.js
    ├── context-view.test.js          boards, marks, ids, other diagrams, timing ratio
    ├── toon-output.test.js           contexts table, deps
    ├── cli-commands.test.js          errors, note, home view, diagrams folder
    ├── folder.test.js                a context across two files
    └── site.test.js                  bundles: contexts() before diagrams.js, narrowed kinds
```

**Structure Decision**: no new module in `lib/` besides the listing command; the shared functions go in `lib/summary.js` because `scripts/build-site.js` already lists it in `SHARED`, so neither bundle duplicates it and `site/eventline.js` has it before `site/diagrams.js` loads.

## Complexity Tracking

| Choice | Simpler alternative | Why rejected |
|---|---|---|
| A `part` selection threaded through the board phases | Filter the model and `finalize()` again, as the mock does | It draws false things and returns a stale cached board (spec Evidence, research R1) |
| A new `elsewhere` flag | Reuse `declared` or `assumed` for the dashed outline | Those flags carry meaning in links, repeats and tests; an event recorded elsewhere is neither |
