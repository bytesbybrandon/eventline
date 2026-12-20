# Implementation Plan: Flows, a named series of steps across contexts

**Branch**: `feat/flows-34` | **Date**: 2026-12-19 | **Spec**: [spec.md](./spec.md)

## Summary

The parser gains a `flow Name "description" { step, ... }` statement that fills `model.flows`, with each step's own line.
A new pure module `lib/flows.js` resolves steps model-wide (commands, policy-only command targets, read models, named policies) and computes the connection between two steps per the spec's FR-005 table, as connector labels plus the board box ids on the path.
`Model.finalize` writes each step's `kind` and `context` through it, so `toJSON` and `parse -f json` carry them.
`lib/rules/flows.js` reports `flow-step` and `flow-gap`; `lib/diagram/flow.js` is the `flow` builder; `lib/diagram/links.js` links flow boxes and board steps both ways; `lib/index.js` exports `flowPaths` for the playground's flow picker.
The keyword list, `parse` table, formatter statement starts, kinds, CLI skip, docs, goldens filter and the bundle budget (66,000) follow.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22; the browser for `site/eventline.js` and `site/playground.js`.
**Primary Dependencies**: none new; `@productline/kernel/nearest` (already bundled) for "did you mean".
**Storage**: none; the CLI reads files as today.
**Testing**: `npm test` from the root; a new `products/eventline/test/flows.test.js` (parse, old meanings, resolution, every FR-005 cell, findings, JSON, `parse` table, diagram, links, `flowPaths`, folder fixture); additions in `test/keywords.test.js` (automatic through `KEYWORDS`), `test/format.test.js` (automatic through the fixture walk), `test/guarantee.test.js` (filter and new model), `test/diagram.test.js` (loop exclusion), `test/site.test.js` (budget 66,000), `test/playground.test.js` (picker).
**Target Platform**: Node CLI, the playground and the modeling app.
**Project Type**: library plus CLI plus static site, in the npm workspace under `products/eventline/`.
**Performance Goals**: parse, check and board stay under 50 ms at 30 kB; the flow additions are O(model + steps × fan-out) and cost nothing when a model has no flow.
**Constraints**: `lib/index.js` path stays pure; `site/eventline.js` at most 66,000 bytes gzip (main 63,197; estimate 65,100 to 65,300); every new or changed P0 function carries its budget block; parser change is P0, so bench before and after alternating main and branch, 50x repeat when a cell moves more than 5%; docs one sentence per line, no em dashes; no package version bump.
**Scale/Scope**: one new library module, one rule module, one diagram builder, parser and model changes, links, two CLI touches, playground picker, docs, tests.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `lib/flows.js`, `lib/rules/flows.js` and `lib/diagram/flow.js` require only library modules; `test/api.test.js`'s purity check covers `lib/index.js` | pass |
| II. Model is the source of truth / One rule | the flow diagram draws step boxes and only the connections `lib/flows.js` finds in the model; a gap is a finding, never an arrow | pass |
| III. One implementation | the playground highlight reads `eventline.flowPaths`, the same code the check and diagram use; `site/eventline.js` rebuilt | pass |
| IV. Performance | budget blocks on every new P0 function; bench before and after; bundle budget raised to 66,000 by owner decision (spec Clarifications), constitution 1.1.0 -> 1.2.0 | pass, with the owner-approved amendment |
| V. Generated docs | two rules in `catalogue.js`, `RULES.md` regenerated; no new file in `docs/` | pass |
| VI. Verified changes | test-first; goldens unchanged except FR-020's lines; site rebuilt; bench tables in the PR | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/054-flows/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── language.md
│   └── outputs.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
products/eventline/lib/parser.js                 # parseFlow and its FORMS entry; "A statement starts with" names flow
products/eventline/lib/model.js                  # flows array; finalize resolves steps when any; toJSON flows key when any
products/eventline/lib/flows.js                  # new: stepIndex, resolveSteps, connect, flowPaths
products/eventline/lib/keywords.js               # flow entry
products/eventline/lib/rules/flows.js            # new: flow-step, flow-gap
products/eventline/lib/rules/catalogue.js        # the two rules with examples
products/eventline/lib/rules/index.js            # flowIssues in check; flows in statements()
products/eventline/lib/diagram/flow.js           # new: flow builder, NO_FLOWS
products/eventline/lib/diagram/system.js         # BUILDERS.flow
products/eventline/lib/diagram/kinds.js          # KINDS and NAMES gain flow
products/eventline/lib/diagram/board.js          # reads Model.ruleBoxId (moved to model.js; no behaviour change)
products/eventline/lib/diagram/links.js          # SKIPPED gains NO_FLOWS; flow links both ways; sourceRanges for step boxes
products/eventline/lib/diagram/index.js          # doc comment names NO_FLOWS
products/eventline/lib/index.js                  # export flowPaths
products/eventline/lib/commands/parse.js         # flows table
products/eventline/lib/commands/diagram.js       # runAll skips NO_FLOWS
products/eventline/bin/eventline-axi             # diagram help lists flow
products/eventline/lib/format.js                 # statementStarts reads model.flows
products/eventline/site/playground.js            # KIND_FILE, can/why for flow, flow picker on the board
products/eventline/site/playground.css           # picker styling, reusing is-tracing / is-on
products/eventline/site/app/practice-ui.js       # KINDS list gains flow
products/eventline/site/eventline.js, site/*     # regenerated by scripts/build-site.js
products/eventline/test/flows.test.js            # new
products/eventline/test/fixtures/flows/orders.dsl, billing.dsl   # new folder model
products/eventline/test/fixtures/guarantee/models.js             # a flows model
products/eventline/test/fixtures/guarantee/flows.json            # new golden (name follows the MODELS key)
products/eventline/test/fixtures/guarantee/forms.json            # four "Choose one of" lines
products/eventline/test/fixtures/guarantee/parse-errors.json    # two "A statement starts with" messages
products/eventline/test/extension-blocks.test.js # the same message
products/eventline/test/open-catalogue.test.js   # flow-step and flow-gap in the filter
products/eventline/site/index.html, site/app/index.html  # data-kind="flow" tab buttons
products/eventline/.documentation/project.json   # docs-steward maintain, root "."
products/eventline/test/guarantee.test.js        # leave flow out of diagrams and ranges when model.flows is empty
products/eventline/test/diagram.test.js          # loop excludes flow
products/eventline/test/site.test.js             # 66,000
products/eventline/test/playground.test.js       # picker
products/eventline/docs/LANGUAGE.md              # "Flows" in section 9; to list gains flow
products/eventline/docs/RULES.md                 # regenerated
products/eventline/docs/ARCHITECTURE.md          # budget 66,000
products/eventline/EVENTLINE-AXI.md              # parse flows table, diagram flow
products/eventline/PERFORMANCE-STANDARDS.md      # budget 66,000, bundle audit row, new P0 functions
specs/constitution.md                            # Principle IV 66 kB, version 1.2.0
```

**Structure Decision**: resolution and connection live once in `lib/flows.js`, beside `lib/model.js`, because the model (JSON), the check, the diagram, the links and the playground all need the same answer; each consumer is a thin layer in the folder it belongs to.

## Design

### Parser (FR-001 to FR-003, FR-018)

- A `FORMS` entry before the event-policy forms: `w === 'flow' && /^[ \t]+(?!from(?![\w-]))[A-Za-z_]/.test(rest)`, matching the `KEYWORDS` shape.
- `parseFlow(sc, model, ctx, line)`: a context throws `A flow goes at the top level, outside any context`; the name by `sc.ident` with the policy name rule; an optional string read the way `cron "..."` reads its string; `{` after `sc.ws()`, so it may be on the next line; then a loop of `sc.ws()`, `sc.ident('a step name')` with `line: sc.lineAt()`, and `,` or `}`; a `,` before `}` ends the list (trailing comma).
  `sc.ws()` already skips line comments and masked block comments.
- No steps: `flow PlaceOrder names no steps; write flow PlaceOrder { first, second }`.
- Duplicate names are found in the loop with a `Map` on the scanner, as `sc.workers` does, with the first line in the message.
- The flow object is `{ name, description: string | null, steps: [{ name, line }], line, endLine }`; `kind` and `context` are added by `finalize`.

### Resolution and connections (`lib/flows.js`, FR-004, FR-005, FR-019)

- `stepIndex(model)`: a `Map` from name to a list of elements `{ kind, name, context, el }`, one per distinct (kind, context): commands grouped by `(name, context)` with every block kept in `el` as a list; commands known only as a policy rule's target, grouped by the running policy's context; read models grouped by `(name, context)`; named policies.
- `resolveSteps(model)`: for each step, `kind`/`context` from the single match, or null with `problem: 'unknown' | 'ambiguous'` and the matches, kept on a non-enumerable property so `toJSON` shows only `kind` and `context`.
- Precomputed once per call: `records(element)`, read models by name, policies by trigger event, policies by `from` read model, policies by the command they run.
- `connect(model, a, b, ix)` returns `[{ label, boxes }]`, empty for a gap, following the FR-005 table cell by cell; `boxes` are board ids: `evt:<event>`, `view:<name>`, and the policy box from `ruleBoxId`.
- `triggered(b, ix)` answers FR-019's "something leads to B".
- `flowPaths(model)`: `{ [flowName]: [boardIds] }`, each flow's step boxes (`cmd:`, `view:`, `policy:`) plus every connector's boxes; the playground maps repeats through `data-of` as tracing already does.

### Check (FR-006, FR-019)

`lib/rules/flows.js` `flowIssues(model)` runs only when `model.flows.length`; `flow-step` uses the kernel's `nearest` over all step-able names; a pair with an unresolved step is skipped; a gap gives `nothing triggers B` when `triggered` is false, else `nothing connects A to B`.
`statements()` in `lib/rules/index.js` adds `flow` statements so a finding's subject is the flow.

### Diagram and links (FR-011, FR-012)

- `lib/diagram/flow.js` `flow(model)` returns the context map's graph shape: `{ title, subtitle, direction: 'LR', nodes, edges, groups }`, nodes `flow:<Name>:<position>` with `sub` `<kind> · <Context>`, `<kind>` or `unresolved`, a group `flow:<Name>` per flow holding its row's nodes, edges only for connected pairs labelled by `short` over the sorted labels.
  `NO_FLOWS` when `model.flows` is empty.
- `links.js`: `SKIPPED` gains `NO_FLOWS`; a `fromFlow` handler maps `flow:<Name>:<i>` to `['eventmodel', <board id>]` for a resolved step; the board's step boxes gain `['flow', 'flow:<Name>:<i>']` for the first flow and position that hold them, with the label `flow PlaceOrder (first of 2 flows)` when there are several; `sourceRanges` maps each flow box to `[[step.line, step.line]]`.
- `@link to="flow"` works through `KINDS` and the inventory, which build the flow diagram's ids.

### Outputs (FR-007 to FR-010)

- `toJSON` adds `...(this.flows.length ? { flows: this.flows } : {})`.
- `parse` pushes a `flows` table last: `name`, `steps` joined with ` → `, `description` or blank.
- `KEYWORDS` gains `{ word: 'flow', after: String.raw\`[ \t]+(?!from(?![\w-]))[A-Za-z_]\`, sample: 'flow Buy { go }', declares: 'flows' }`.
- `lib/format.js` `statementStarts` adds `...model.flows`.

### Playground (FR-013)

`site/playground.js` adds `flow` to `KIND_FILE` as `flow`, and to `can`/`why` with `model.flows.length > 0` and the hint `Write flow Name { first, second } to draw this`.
The board toolbar gains a `<select>` of the model's flows, hidden when there are none; picking one adds `is-tracing` to the board SVG and `is-on` to every box whose id (or `data-of`) is in `eventline.flowPaths(model)[name]` and to edges between two lit boxes; "none" clears, and hovering a box keeps today's tracing.

### Goldens (FR-020)

`snapshot()` in `test/guarantee.test.js` builds `diagrams` and `ranges` from `KINDS.filter((k) => k !== 'flow' || model.flows.length)`.
`models.js` gains a `flows` model with two contexts, a named policy, a policy-only command step, a repeated step and a gap; its golden is written with `UPDATE_GOLDENS=1` and explained in the PR.
The four `forms.json` "Choose one of" lines are regenerated the same way.

### Bundle

Measured on main: 63,197 bytes gzip. Estimate after: 65,100 to 65,300. Measured after each library step (parser, flows.js and rules, diagram and links, export) and reported in the PR; if the total passes 66,000, work stops and is reported before anything is cut.

### Bench

`node scripts/bench.js` on main and branch, alternating, three runs each; both tables in the PR; any cell more than 5% apart gets a 50x repeat.
The bench models have no flow, so the expected change is the parser's extra `FORMS` test for the word `flow` only.

## Review notes on the plan

1. No require cycle: `ruleBoxId` moves from `lib/diagram/board.js` to `lib/model.js` as `Model.ruleBoxId`, board.js reads it from there, `lib/flows.js` never requires board.js, and `Model.finalize` requires `./flows` lazily inside `if (this.flows.length)`. A test requires `lib/index.js`, then renders the board of a model with a flow; the same check runs against `site/eventline.js`'s shim in a `vm` context.
2. `test/open-catalogue.test.js` adds `flow-step` and `flow-gap` to its filter with their own `deepEqual`; the "A statement starts with ..." message change moves two `parse-errors.json` entries and `test/extension-blocks.test.js` (spec FR-020).
3. The parser builds each step as `{ name, kind: null, context: null, line }`, so the JSON key order matches `contracts/outputs.md`; `finalize` fills `kind` and `context`.
4. Playground: `data-kind="flow"` tab buttons in `site/index.html` and `site/app/index.html`; `clear()` and `paint` re-apply the picked flow, so hover tracing does not wipe it; tooltips `Open flow PlaceOrder` and `Open flow PlaceOrder (first of 2 flows)`; `NAMES.flow` is `flow diagram`.
5. Docs: `docs/ARCHITECTURE.md`'s module table gains `lib/flows.js`, `lib/rules/flows.js` and `lib/diagram/flow.js`; `EVENTLINE-AXI.md` lines 54, about 179 and about 211 name `flow`; the release note goes in the PR body; `.documentation/project.json` is refreshed with docs-steward in maintain mode and its `root` set back to `"."`.
6. Bundle: if the total passes 66,000, work stops and is reported before anything is cut; one flows model is timed once (parse, check, flow diagram) and the figure goes in the PR.

## Complexity Tracking

| Choice | Simpler alternative | Why rejected |
|---|---|---|
| A shared `lib/flows.js` | resolution inside the rule, the diagram and the playground each | three copies of the FR-005 table would drift (Principle III) |
| Non-enumerable `problem` on steps | a separate resolution result passed around | `toJSON` must show only `kind` and `context` (FR-007), while the check needs the matches |
| Exporting `flowPaths` from `lib/index.js` | the playground parsing the flow SVG | the highlight is on the board, not the flow diagram, and needs the board ids |
| Budget 66,000 | a separate `site/flows.js` | owner decision (spec Clarifications) |
