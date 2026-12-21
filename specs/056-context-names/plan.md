# Implementation Plan: Scope names to their context

**Branch**: `feat/context-names-51` | **Date**: 2026-12-20 | **Spec**: [spec.md](./spec.md)

## Summary

One resolver, `lib/scopes.js`, runs once per parse from `Model.finalize`.
It indexes read models, commands, boundaries and named policies by kind, scope and name, gives each element its box name (bare when unique, `Context.Name` when two scopes define it), and resolves every reference: `from [...]` facts, a command's boundary, a policy rule's command, `@awaits`, `@append` and flow steps.
Results ride on the reference objects as non-enumerable properties, so `parse -f json` is unchanged.
The parser accepts `Context.Name` at reference positions and throws the repeat parse error for a read model, boundary or named policy written twice in one scope; `lib/folder.js` maps that error to both files, and `format` passes it through.
Every consumer that matched names itself (event index, rules, board, system diagrams, links, flows, `deps`) reads the resolver instead.
Three rules join the catalogue: `ambiguous-name` and `unknown-context` (core, error) and `cross-context-read` (eventmodeling, info); `flow-step` adopts the shared resolution; `boundary-arity` checks the one declaration; `id-conflict`'s text drops read models and boundaries.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22; the browser for `site/*.js`.
**Primary Dependencies**: none new; `@productline/kernel` through the copy's local `node_modules` links.
**Storage**: none.
**Testing**: `npm test` from the root; a new `products/eventline/test/context-names.test.js` for the user stories, plus the changed tests the spec lists (`stable-ids`, `boundary-arity`, `split-choice`) and additions to `flows`, `links`, `diagram`, `deps`, `format`, `folder`, `site` and `playground` tests.
**Target Platform**: CLI, npm library, the playground.
**Project Type**: library plus CLI plus static site, under `products/eventline/`.
**Performance Goals**: edit loop under 50 ms at 30 kB (P0); the resolver is O(elements + references) with Maps.
**Constraints**: `lib/index.js` path pure; `site/eventline.js` at or under 62,000 bytes gzip (60,196 on main), `site/diagrams.js` at or under 8,500 (7,442); measured after the resolver and after the rules (FR-020); docs one sentence per line, no em dashes; no version bump.
**Scale/Scope**: one new lib file, edits in about 20 lib files, three catalogue entries, docs, tests.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `lib/scopes.js` is pure and required from `lib/model.js`; only `lib/folder.js` and `lib/commands/` touch files | pass |
| II. The model is the only source of truth | a box is drawn only for an element the model states; an ambiguous reference draws nothing rather than a guess | pass |
| III. One implementation | one resolver serves rules, diagrams, flows, links, `deps` and the playground | pass |
| IV. Performance | parser and `finalize` are P0: the resolver is its own function with its own budget block; bench before and after, alternating, three runs each; both bundles measured twice during the build | pass |
| V. Generated docs | three new rules and two changed rule texts go through `lib/rules/catalogue.js` and `node scripts/build-rules-doc.js` | pass |
| VI. Verified changes | test-first; site rebuilt; bench tables, bundle sizes and every changed output in the PR | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/056-context-names/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/messages.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
products/eventline/
├── lib/scopes.js                 new: index, box names, resolution (P0)
├── lib/model.js                 finalize calls names.resolve; boundaryEvents, appendSelect, needsImpliedReadModel read targets
├── lib/parser.js                Context.Name at reference positions; repeat parse errors; policy checks per scope
├── lib/flows.js                 stepIndex/resolveSteps use scopes.js; boardBox uses box names
├── lib/folder.js                maps a repeat error through locate() for both lines
├── lib/commands/format.js       passes an already-mapped error through
├── lib/commands/deps.js         Context.Name, ambiguity error, qualified labels
├── lib/rules/catalogue.js       ambiguous-name, unknown-context, cross-context-read; boundary-arity and id-conflict text
├── lib/rules/core.js            new core rules; appendNames, splitIssues, boundary-arity read targets
├── lib/rules/profile.js         cross-context-read; lookups by name read targets
├── lib/rules/flows.js           flow-step messages from the shared resolution
├── lib/rules/ids.js             unchanged keys (already scoped); text only
├── lib/diagram/board.js         ids and labels from box names; reads by target; no arrow when ambiguous
├── lib/diagram/system.js        ids from box names; boundaryIndex by target
├── lib/diagram/links.js         firstCommand/firstView, element boxes and deployment matches by box name
├── docs/LANGUAGE.md, docs/RULES.md (generated), EVENTLINE-AXI.md
└── test/…                       see Tests first
```

**Structure Decision**: one new pure module beside `lib/flows.js`, which already resolves steps model-wide; `flows.js` keeps its link logic and takes resolution from `scopes.js`.

## Design

### Parser (FR-002, FR-003, FR-012)

- A dotted name pattern `Context.Name` (`IDENT` `.` `IDENT`) is read only at reference positions: `parseFact` when the caller reads a `from [...]` list (on facts stay plain), the `in` clause regex, a policy rule's command, the `@awaits` and `@append` name checks, and flow steps.
  Definitions keep `ident`, so `readmodel Shop.Orders` stays a parse error.
- After `finalize`, `parse()` calls one new helper, `repeats(model)`, which replaces today's policy loop: per scope, the second read model, boundary or named policy with a name throws a `ParseError` whose `first` holds the first line; the policy-versus-command/read-model clash runs per scope and the policy-versus-event clash model-wide.
  `parse()` loses the loop, so its complexity drops.

### Resolver (FR-004a, FR-005 to FR-009, FR-014)

- `scopes.resolve(model)`, called from `finalize` before the event index, builds `{ kind -> name -> Map(scope -> element entry) }`, where an entry holds the blocks of one element and its `box`.
- It stores the index on the model as a non-enumerable `names`, and gives `Model.box(model, kind, x)` for an element and `Model.target(ref)` for a reference.
- Each reference gets non-enumerable `target` (the entry or null) and, when ambiguous, `matches`; `view.awaits` gets a parallel non-enumerable `awaitTargets`; an unknown qualifier is marked so `unknown-context` can report it.
- Flow steps resolve through the same function with the top level as scope; `lib/flows.js`'s `resolveSteps` fills `kind` and `context` from it and keeps `matches`.

### Consumers (FR-008, FR-009, FR-014 to FR-016)

- The event index keeps its JSON entries as today (bare `name`, `context`).
- `Model.boundaryEvents` keys by the boundary entry; `appendSelect` compares `@append` names with the bare boundary name or the resolved target; `appendNames`, `splitIssues` and `boundaryIndex` read targets.
- Board, system diagrams, links and flows build ids from `Model.box`; a reference with `matches` draws no arrow; an unknown read model keeps its "not declared" box keyed by the name as written.
- `deps` resolves its argument with the same function, errors on ambiguity with the qualified list, and labels with box names.
- Profile and core rules that look elements up by name (`profile.js` owners, emitters and scenarios; `needsImpliedReadModel`) read targets.

### Rules (FR-010, FR-011, FR-013, FR-019a, FR-019b)

- `ambiguous-name` and `unknown-context` in core: one pass over the references the resolver recorded, skipping flow steps.
- `cross-context-read` in the eventmodeling profile: each `from` fact whose reader and target sit in different contexts.
- `flow-step` messages come from the step's `matches`; `boundary-arity` compares with the one declaration.
- Exact messages: [contracts/messages.md](./contracts/messages.md).

### Tests first

- `test/context-names.test.js`: the four user stories on the ShortUrls model and its variants, the edge cases (top-level plus context, `@append` forms, two `Cart` boundaries, command and read model with one name in a flow), the JSON unchanged on every repository model, non-enumerable targets through the kernel read-only view and the board's spread copy.
- Changed tests listed in the spec: `stable-ids` 160 to 161, 165, 167; `boundary-arity` 45, 48; `split-choice` 133.
- Dots in ids: Mermaid and DOT export, a derived link href, `@link(node="view:Shop.Orders")` accepted by `link-target`, the playground `&n=` lookup.
- Folder: a repeat across two files names both files and lines; `format` on that folder prints the same message once.
- Golden check: `UPDATE_GOLDENS=1` only if a golden changes, each explained in the PR.

### Size and speed

- Rebuild and measure both bundles after the resolver and after the rules; stop and report if either passes its budget.
- `node products/eventline/scripts/bench.js`, alternating main and branch, three runs each, before and after; both tables in the PR.

### Docs

- `docs/LANGUAGE.md`: Contexts (scoped names, `Context.Name`, resolution order), Named policies, Flows, Stable ids line 1075, Primitive 4 line 423, repeated blocks paragraph.
- `EVENTLINE-AXI.md`: `deps` with a qualified name and its labels.
- `docs/RULES.md` regenerated.

### Demo

Plan at `demo-51/plan.json` once the PR is green: the ShortUrls model (validate, deps for each qualified name, the ambiguous bare `deps`, the board), a flow step with `Context.Name`, and a board screenshot showing both read models.

## Complexity Tracking

None. The simpler alternative, renaming a repeated element's `name` to `Context.Name` in place, was rejected because it changes JSON (Q4).

## Review fixes (plan review, 2026-12-20)

1. `test/open-catalogue.test.js` line 36: `ambiguous-name`, `unknown-context` and `cross-context-read` join the exclusions, and `boundary-arity` and `id-conflict` join `reworded`; listed as a changed test.
2. No require cycle: `lib/scopes.js` requires neither `lib/model.js` nor `lib/flows.js` at load time; `lib/flows.js` takes its step resolution from `lib/scopes.js`, which never requires `lib/flows.js`. Tests: require `lib/index.js` and draw the board; the same through the built `site/eventline.js`.
3. `lib/rules/core.js`: `facts()` (`viewNames`, `views`, `invoked`, `withDefault` keyed by actor and resolved command, `boundaryKeys`) and `awaitIssues`'s `byName` (through `awaitTargets`) read the resolver. Tests: `from [Shop.Orders]` gives no false `from-facts`; `missing-default` does not merge command blocks across contexts.
4. Diagram code reaches box names only through `Model` (`lib/model.js` is shared between both bundles), never by requiring `lib/scopes.js`; `test/site.test.js` lines 129 to 145's module list stays unchanged.
5. Budget: the three new catalogue entries are written with short examples from the start; both checkpoints are measured, and if either passes 62,000 bytes gzip the work stops and is reported before anything is cut.
6. FR-015 covers the system diagrams (`lib/diagram/system.js` lines 318 and 330 label from the box name). FR-018: the listings have no context column, so their name column prints the box name (spec updated).
7. The mapped repeat error uses `lib/folder.js`'s per-file error shape: `file` set, a file-relative `line`, and the message prefixed with the file name. Known gap, noted in the PR and out of scope: other errors only the joined parse raises (a worker, event declaration or flow declared twice across files, the policy-versus-command clash) still report joined-text lines.
8. The module is `lib/scopes.js` (`lib/diagram/board.js` already has a local `names`).
9. Test through the kernel read-only view: the boundary-keyed Map (`Model.boundaryEvents`) built and read through the same view.
