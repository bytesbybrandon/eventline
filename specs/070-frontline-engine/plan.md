# Implementation Plan: frontline engine and CLI, the first end-to-end slice

**Branch**: `feat/frontline-engine` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

A new workspace package, `products/frontline` (MIT, private, ES modules), laid out as `products/archline` is.
Its engine is one pure function, `frontline(text, { parse, check, file })`, that parses the model, calls `check(model, { extensions: [front] })` once and takes the `front` overlay that `check()` built through a per-call closure in the extension's rule, works out the stated and suggested screens and the gaps, runs the five coverage checks, and returns the printed report and the HTML wireframe as strings.
The `front` extension, defined with `kernel.defineExtension`, holds the two annotations and the five checks as rules, so `check(model, { extensions: [FRONT] })` and `eventline-axi validate` with it loaded see the same checks.
`bin/frontline.mjs` is the only file that touches the file system: it reads the model, injects `parse` from `eventline-axi/parser` and `check` from `eventline-axi`, prints the report and writes `<basename>.frontline.html`.
CI gains a frontline measure step and a disclosure-guard entry; the lockfile gains the package; nothing in `products/eventline`, `products/archline` or the Pages wiring changes.

## Technical Context

**Language/Version**: JavaScript, ES modules (`"type": "module"`, as archline), Node 22; CI's build job pins 22.24.0.
**Primary Dependencies**: `eventline-axi` 1.29.0 and `@productline/kernel` 0.1.2, each pinned to its npm tarball as in `products/archline/package.json`; no others.
**Storage**: none; the CLI reads one `.dsl` file and writes one `.html` file.
**Testing**: `node --test` in `products/frontline/test/`, run by the root `npm test` through the workspaces; CLI tests spawn `bin/frontline.mjs`, whose coverage `scripts/measure.js` collects through `NODE_V8_COVERAGE`.
**Target Platform**: a terminal and any browser opening a local file; the engine also runs unchanged as the Screens aspect of the productline app (specs/069-productline/brief.md).
**Project Type**: a library engine plus a CLI in one workspace package.
**Performance Goals**: a run on any of the four fixtures under 200 ms on a developer machine; the engine is linear in model size.
**Constraints**: the engine touches no file system or network (spec FR-002); the HTML loads nothing external (FR-007); output byte-identical for the same input (FR-008); every function within its tier's CRAP limit with no allow list (FR-009); docs one sentence per line, no em dashes.
**Scale/Scope**: about 600 lines of source in six modules, a test per module, four fixtures and two text goldens.

## Constitution Check

`specs/constitution.md` is eventline's; its principles apply to frontline by analogy, as the spec's Assumptions say.

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | the engine (`src/`) imports only the kernel (default import, as archline) and takes `parse` and `check` as arguments; a test asserts `src/` imports no `eventline-axi` and no `node:` module; only `bin/` reads and writes files; a test asserts `src/` imports no `node:` module | pass |
| II. The Model Is the Only Source of Truth | every drawn element comes from a model line or is a gap or a tagged convention; nothing is filled in (contract 1.1 rule 13) | pass |
| III. One Implementation | the CLI and the productline app's Screens aspect share the engine; `@front` is read only by `check()`, whose overlay the engine captures (FR-003a) | pass |
| IV. Performance | no eventline bundle changes; frontline's functions held to their tier's CRAP limit in CI | pass |
| V. Generated docs | `products/frontline/README.md` written through docs-steward; no file added to `products/eventline/docs/` | pass |
| VI. Verified changes | root `npm test`, frontline `npm run measure`, the CLI on four fixtures, Chromium screenshots | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/068-frontline/
├── contract.md            # the owner's locked contract, verbatim
└── examples/              # its worked-example folder, verbatim
specs/070-frontline-engine/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/frontline.md # the engine API, the front syntax, the CLI and its printed text
├── tasks.md               # next step
└── checklists/requirements.md
```

### Source Code (repository root)

```text
products/frontline/
├── LICENSE                # MIT, as archline's
├── README.md              # through docs-steward
├── package.json           # bin, exports, pinned tarballs, test and measure scripts, measure tiers
├── bin/frontline.mjs      # composition root: reads the file, injects parse and check, prints, writes
├── src/
│   ├── index.js           # public entry: frontline(), FRONT
│   ├── front.js           # frontExtension(capture): annotations, their parsers, the five rules; FRONT
│   ├── screens.js         # stated screens, suggested screens, the no-screen list, gaps
│   ├── coverage.js        # the five coverage items
│   ├── report.js          # the printed text
│   └── html.js            # the self-contained wireframe page
└── test/
    ├── fixtures/          # billing.dsl, billing-front.dsl, twitter-pure.dsl, twitter-ui.dsl, verbatim
    ├── golden/            # billing.txt, billing-front.txt: the printed report
    ├── front.test.js
    ├── screens.test.js
    ├── coverage.test.js
    ├── html.test.js
    └── cli.test.js
.github/workflows/ci.yml   # a frontline measure step in the build job; products/frontline in disclosure-guard packages
package-lock.json          # regenerated by npm install for the new workspace
.documentation/project.json  # refreshed by docs-steward, root set back to "."
```

**Structure Decision**: one package with the engine and the CLI, as contract 3.2 places them, mirroring archline's `src/` and `bin/` split.
The modules follow the data flow (overlay, screens, coverage, then two renderers), so each is testable from the engine's public entry on the fixtures.
Root `workspaces` already matches `products/*`, so it is not edited.

## Owner items (not done here)

- eventline's parse result has no line for a policy's `from` clause, so frontline finds contract 1.5's `:34` by searching the model text (research R4); giving `policies[].from[]` a `line` is an eventline change for the owner.

## Team-lead calls under contract section 5

- The inline syntax of `@front.empty("text")` and the pair syntax of `@front.message` (contracts/frontline.md) are the exact syntax of `front` facts, which section 5 leaves to the team lead.

## Complexity Tracking

| Choice | Why | Simpler option rejected |
|---|---|---|
| The five checks are both kernel rules and a plain function the report calls | the rules make the checks visible to `check()` and `validate`; the report needs structured items in contract 1.5's sentences and the model text for one line (research R4) | rules only: their findings are flat messages and cannot carry the text the report needs |
| A per-call extension whose rule captures the overlay | the one reader of `@front` is `check()` (research R2) | frontline's own registry and element index: a second implementation of eventline's element grouping |
