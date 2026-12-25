# Implementation Plan: Draw a large eventline model one context at a time

**Branch**: `feat/eventline-context-view` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

Narrowing is a selection inside the renderers, never a second model.
`buildBoard(model, { context })` lays out only the context's commands, read models, policies and workers, while every lookup (events and their recorders, read models, commands, box names) still reads the whole, untouched model; what the selection references from elsewhere is drawn with a mark (`recorded in Catalog`, `in Management`, `outside any context`), a dashed outline and a legend item.
The context map, the system context and the flow diagram take the same option through `BUILDERS[kind](model, opts)`.
Pure functions in `lib/summary.js`, which both browser bundles already share, answer the overview questions: `contexts(model)`, `contextOf(model, name)` and `contextTies(model)`; the context map, the new `contexts` listing, `deps` and the home view all read them.
The CLI adds `--context` to `diagram` and `diagrams`, a `contexts` command, a context in `deps`, `contexts` in the counts and the large-model overview and note.
The narrowing lives in small new helpers, so no function's measured CRAP score rises above its allowlisted value or its tier's limit.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new; `commander` for the option, the existing `Formatter`, `@productline/kernel/nearest` for the suggestion.
**Storage**: none.
**Testing**: `npm test`; new `products/eventline/test/context-view.test.js` and `test/diagram-goldens.test.js`, additions to `toon-output.test.js`, `cli-commands.test.js`, `site.test.js` and `folder.test.js`; `npm run measure` in `products/eventline` as CI runs it.
**Target Platform**: Node CLI and the two browser bundles `site/eventline.js` and `site/diagrams.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: whole-model renders within the 5% gate; one context's board at most a fifth of the whole board's time and a tenth of its width on the generated large model (SC-001).
**Constraints**: `lib/` stays pure; the model is never mutated or derived again (FR-002); box ids are the whole model's (FR-007); the measure gate (`--max-crap tier`: P0 10, P1 15, with the allowlist in `products/eventline/package.json` `measure.allow`); docs one sentence per line, no em dashes; bundle budgets 62,500 and 8,000 bytes gzip.
**Scale/Scope**: 72,452 bytes, 20 contexts and 240 commands for the generated model; one context of it is 12 commands (Stock: 3 things, 4 commands each).

## Constitution Check

Before research:

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | the selection, `contexts`, `contextOf`, `contextTies` and `checkContext` are pure; only `lib/commands/contexts.js` and `bin/` print or write | pass |
| II. The Model Is the Only Source of Truth | an element of another context is drawn with the context the model states for it, never as assumed, not declared or not modeled; the legend says what the mark means; nothing new is implied | pass |
| III. One Implementation | the CLI and the browser call the same `render(..., { context })`; the stub and the flow lambda forward options in both bundles, which a site test checks | pass |
| IV. Performance | the changed P0 functions below carry updated budget blocks; bench before and after; the whole-model path passes the model as its own selection and does no other new work | pass, with bench |
| IV. Measure gate | CI runs `npm run measure` with `--max-crap tier`; today's allowlisted values stay ceilings: `render` 13, `renderBoard` 17, `placeViews` 11.1, `people` 12.3, `commandGroups` 14.9, `unusedIds` 11.1, `deps.js run` 26; un-allowlisted `contextMap` 9.0 and `buildBoard` 8.0 must stay at or under 10; new behaviour goes in new helpers with no branch added to those functions; no new allowlist entry is planned, and any that turns out unavoidable is recorded in the PR with its why | pass, checked by `npm run measure` |
| V. Rules and Docs | no rule changes; LANGUAGE.md, ARCHITECTURE.md ("One rule") and EVENTLINE-AXI.md updated in the docs style; no new docs file | pass |
| VI. Verified Changes | `npm test`, `node scripts/build-site.js` with no diff to `site/assets/eventmodel.svg`, `node scripts/bench.js` before and after; public text names no private repository or tool | pass |

After design: unchanged; every gate still passes with the helper split below.

## Design

### Order of work

1. Commit `test/diagram-goldens.test.js` and its hash file first, recorded on main's code: every model in `examples/` times every kind, format and theme (SC-003).
2. Then the shared functions, the board, the other diagrams, the CLI and the docs.

### Context check (one place)

- `checkContext(model, opts)` in `lib/diagram/index.js` throws, with the CLI's messages, `NO_CONTEXTS`, `UNKNOWN_CONTEXT` (with `nearest`'s suggestion) and `CONTEXT_LINKS` (`links` with `context`).
- `render` calls it before building anything, and `buildBoard` calls it before any cache lookup, so `{ context, links: true }` throws the same error from the library as from the CLI.
- It is one call in each, adding no branch to `render` or `buildBoard`.

### The selection (board)

- `selectionOf(model, opts)` returns `{ part, key }`: `part` is the model itself with no context, else `{ context, commands, views, policies, workers }` filtered by `x.context === context`; `key` is the context or `''`.
- `buildBoard` uses `key` in both `key` and `fullKey` (`<profiles>|<showUnused>|<context>`), and passes `part` to `layoutBoard(model, todo, part)`; `pruneBoard` keeps the whole model's `unusedIds`; tests render one context with `showUnused` true and false and check neither returns the whole board.
- `layoutBoard` passes `part` where the phases iterate statements today: `commandGroups(model, part)`, `orderCommands`, `placeViews(model, g, h, part)`, `placePolicies`, `placeUnusedWorkers` and the slice loop.
  These read `part.commands` and the like instead of `model.commands`, with no new branch, so their scores do not change.
  Lookups (`lookups`, `Model.box`, `model.events`, `Model.runWorkers`) keep reading `model`, so ids and "recorded anywhere" answers are the whole model's.
- New helpers, each small and P0:
  - `elsewhereOf(model, part, name)`: for an event, the contexts of its recorders when none is in the selection, in written order (`outside any context` for one in none); `[]` on the whole board or for an event recorded in the selection.
  - `foreignEvent(g, h, name, col)`: the dashed `recorded in X` box, `elsewhere: true`.
  - `placeForeignSources(g, h, view, part)`: called once per view in `placeViews`, unconditionally, giving a box to each source recorded only elsewhere before the view is placed; on the whole board it returns at once.
  - `foreignElement(model, part, kind, box)`: the scope of a read model, command or named policy the selection references but does not hold, or `null`; `readModel()` and `placeRuleCommand()` consult it before drawing "not declared" or "not modeled" and draw `in Management` or `outside any context` with `elsewhere: true`, without sources or branches.
  - `checkLabel` reads `h.mark(name)`, a lookup that returns ` (recorded in Catalog)`, ` (declared)` or ` (assumed)`, so `checkLabel`'s branches move into the lookup rather than grow.
- `dashFlags` adds `elsewhere`, so repeats keep the dashed outline; `svg.js`'s dashed test moves into a helper `isDashed(n)` that includes `elsewhere`, keeping `shape` at or under its 26.
- `legendItems` gains `['elsewhere', 'stated in another context']` only when a node has `elsewhere`, as it does for implied read models.
- The board gains `context`; `boardHeading(board)` builds `Shop · event model · Stock`, used by `renderBoard` and `boardToGraph`, so `renderBoard` gets a call and no branch.
- Actors and outside systems come from the selection's commands; timer boxes, the to-do read model a profile implies and repeats come from the existing phases run on the selection.

### Other diagrams

- `render` passes `opts` to `BUILDERS[kind](model, opts)`.
- The `BUILDERS` stub in `scripts/build-site.js` becomes `function () { return loaded().BUILDERS.<kind>.apply(null, arguments); }`, and `system.js`'s `flow` entry becomes `(model, opts) => require('./flow').flow(model, opts)`; a site test draws a narrowed context map, system context and flow from the built bundles, and a Node test does the same through `render`.
- `contextMap(model, opts)` is split: `mapNodes(model)` from `contexts(model)` (one node per name, counts of all blocks), `mapEdges(model)` from `contextTies(model)` without the outside end (today's edge order; dashed by the union of `publishes`), and `aroundContext(nodes, edges, context)` keeping the context, the nodes joined to it and those edges; `contextMap` itself only composes them, so its score falls.
  A test covers several edges in order, a context opened twice in one file, and a folder model whose context spans two files.
- `context(model, opts)` keeps calling `people(model)` unchanged, then `keepIssuers(people, part)` keeps the actors and services with a command of the selection (with only those commands) and the outside systems with an inbound command of it; no actor without a command, so no "no commands" edge, and no "depends on" outside system.
  The title gains ` · Stock` through the same heading helper.
- `flow(model, opts)` with a context keeps flows with a step whose `context` is it, through `flowsOf(model, context)`; none left throws `NO_FLOWS`, "No flow has a step in Stock.".

### Shared functions (`lib/summary.js`)

- `contextNames(model)`: unique names in first-block order; `contextInfo(model, name)`: description of the first block stating one, role of the first block whose role is not `core`, else `core`, `publishes` the union.
- `recordLines(model)`: one map per call from each event to its first recording statement's line and context, read from the commands' and policies' `line`, because `emittedBy` entries carry no line.
- `contextOf(model, name)`: FR-012; names resolve with `lib/scopes.js`'s `find`, as `deps` resolves them.
- `contextTies(model)`: for each event in index order, every recording context times every using context, `OUTSIDE` for a statement in no context when the model has contexts, pairs with differing ends.
- `contexts(model)`: the FR-009 rows, the outside row last when anything is in no context.
- `largeModel(model)`: at least two context names and more than 60 unique names (commands, read models, events, named policies, workers).
- All are exported from `lib/index.js`.

### CLI

- `bin/eventline-axi`: `--context <name>` on `diagram` and `diagrams`; `contexts <file>` with `-f` and `--extension`; `diagrams --context X` writes into `-o` when the user gave it (`getOptionValueSource('out') === 'cli'`), else `diagrams/X`.
- `lib/commands/diagram.js` prints `render`'s context errors and exits 1; `run` and `runAll` print the large-model `note:` once when there is no context.
- `lib/commands/contexts.js` prints the rows through `Formatter.formatOutput`, joining `uses` and `usedBy` with `, ` for TOON and text and keeping arrays for JSON; no contexts prints the empty result (`[]` in JSON) on stdout and the hint on stderr.
- `lib/commands/deps.js` adds `context` after `kind` from a helper called once, adding no branch to `run`.
- `summarize` and `countLines` add `contexts` (unique names); `printHome` adds the table and the hint for a large model, and its JSON form gains `contexts`.
- `site/index.html`'s counts sample gains the `contexts` line.

### P0 functions changed or added

Each carries a budget block per PERFORMANCE-STANDARDS.md (Tier, Complexity, CC, Branch Coverage, CRAP, Caching), measured after the change:

- `lib/diagram/index.js`: `render`, `checkContext` (new).
- `lib/diagram/board.js`: `buildBoard`, `selectionOf` (new), `layoutBoard`, `lookups`, `commandGroups`, `orderCommands`, `placeViews`, `placeForeignSources` (new), `foreignEvent` (new), `elsewhereOf` (new), `foreignElement` (new), `readModel`, `placeReads`, `placeRuleCommand`, `placePolicies`, `placeDecides`, `checkLabel`, `placeUnusedWorkers`, `dashFlags`, `boardToGraph`.
- `lib/diagram/svg.js`: `renderBoard`, `boardHeading` (new), `isDashed` (new), `legendItems`, `shape`.
- `lib/diagram/system.js`: `contextMap`, `mapNodes` (new), `mapEdges` (new), `aroundContext` (new), `context`, `keepIssuers` (new), `BUILDERS.flow`.
- `lib/diagram/flow.js`: `flow`, `flowsOf` (new).
- `lib/summary.js` (P0 by the measure tiers): `summarize`, `countLines`, `contextNames`, `contextInfo`, `recordLines`, `contextOf`, `contextTies`, `contexts`, `largeModel` (all new but the first two).

### Test model

`research/large-model.js` (now moved) went to `products/eventline/test/fixtures/large-model.js`, its header naming only "the reference mock's generator"; `scripts/bench.js` requires it for a narrowed-board row.

## Project Structure

### Documentation (this feature)

```text
specs/072-eventline-context-view/
├── spec.md
├── plan.md
├── research.md
├── research/narrow-probe.js
├── research/large-model.js
├── data-model.md
├── quickstart.md
├── contracts/cli.md
├── checklists/requirements.md
└── tasks.md            (next step)
```

### Source Code (repository root)

```text
products/eventline/
├── bin/eventline-axi                 --context, contexts, home view, -o default
├── lib/index.js                      exports contexts, contextOf, contextTies
├── lib/summary.js                    shared context functions, counts
├── lib/diagram/index.js              checkContext, opts to BUILDERS
├── lib/diagram/board.js              selection, marks, cache keys, heading field
├── lib/diagram/svg.js                isDashed, legend item, heading
├── lib/diagram/system.js             contextMap split, one node per name, keepIssuers, flow lambda
├── lib/diagram/flow.js               flows of one context
├── lib/commands/contexts.js          new listing
├── lib/commands/diagram.js           errors, note, folder
├── lib/commands/deps.js              context field
├── scripts/build-site.js             BUILDERS stub forwards arguments
├── scripts/bench.js                  narrowed-board row on the large model
├── site/index.html                   counts sample
├── EVENTLINE-AXI.md, docs/LANGUAGE.md, docs/ARCHITECTURE.md
└── test/
    ├── fixtures/large-model.js
    ├── diagram-goldens.test.js       whole-model hashes, committed first
    ├── context-view.test.js          boards, marks, ids, cache, other diagrams, timing ratio
    ├── toon-output.test.js           contexts table with outside row, deps
    ├── cli-commands.test.js          errors, note, home view, diagrams folder
    ├── folder.test.js                a context across two files
    └── site.test.js                  bundles: contexts() before diagrams.js, narrowed kinds
```

**Structure Decision**: no new module in `lib/` besides the listing command; the shared functions go in `lib/summary.js` because `scripts/build-site.js` already lists it in `SHARED`, so neither bundle duplicates it and `site/eventline.js` has it before `site/diagrams.js` loads.

## Complexity Tracking

| Choice | Simpler alternative | Why rejected |
|---|---|---|
| A `part` selection threaded through the board phases | Filter the model and `finalize()` again, as the mock does | It draws false things and returns a stale cached board (spec Evidence, research R1) |
| A new `elsewhere` flag and legend item | Reuse `declared` or `assumed` | Those flags carry meaning in links, repeats and tests; an event recorded elsewhere is neither |
| Several small new helpers | Branches inside the existing phase functions | Five of those functions are at their allowlisted CRAP ceilings, and the measure gate fails on any rise |
