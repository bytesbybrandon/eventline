# Implementation Plan: The project store (lane C1)

**Branch**: `feat/productline-project-store` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

A new private workspace, `products/productline`, holds a pure ES module under `src/project/` that reads and writes projects as the spec's "Lane C1: the store contract" says.
It has six files: the record's checks, the store over an injected storage, Architecture opening and bursts through archline's exported functions, the undo list, links, and files.
Node tests cover every scenario the C1 list names, the shared contract with eventline's store, and the paper test run as one test.
CI gains a measure step for the workspace and its entry in the disclosure scan.
There is no UI, no app shell, no `pages.json` change and no site or docs-site change.

## Technical Context

**Language/Version**: JavaScript (ES modules), Node 22; browser-safe, no Node built-ins in `src/`.
**Primary Dependencies**: `archline` 0.0.1 (workspace) at run time, through its package exports only; `eventline-axi` 1.29.0 for the tests only, its parser injected.
**Storage**: an injected object with `getItem`, `setItem`, `removeItem`, `key` and `length` (localStorage in the browser, a Map-backed fake in tests).
**Testing**: `node --test` in `products/productline`, run by the root `npm test`.
**Target Platform**: the productline app (lane C2) in the browser; Node for tests.
**Project Type**: library module in a new workspace.
**Performance Goals**: P1 (< 300 ms) for every function; a keystroke only records into the undo list, and parsing happens at the end of a burst.
**Constraints**: AGPL-3.0-only and private, as the app will be; no file system or network access in `src/`; `products/eventline` and `products/archline` are not edited; docs one sentence per line, no em dashes.
**Scale/Scope**: about six source files and eight test files; CI and lockfile edits.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `src/` takes storage, clock, scheduler, ids and the parser as arguments; no I/O | pass |
| II. The Model Is the Only Source of Truth | the model's text is saved once, in `text`; `drawn` is a hint for drawing only (FR-003, FR-004) | pass |
| III. One Implementation | archline's exported `importEventlineDsl`, `parseArch`, `archReferences`, `decodeDocument`, `DEFAULT_ARCH` and `createArchline` (`updateModel`), timelines checked through `decodeDocument`; eventline's store is tested against, not copied | pass |
| IV. Performance | P1, linear in the record; no bundle changes | pass |
| V. Generated docs | no rules or `docs/` changes | pass |
| VI. Verified changes | `npm test`, `npm run measure` with `--max-cc 12 --max-crap tier`, CI | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/069-productline/
├── brief.md
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── tasks.md                (next step)
└── checklists/store.md
```

### Source Code (repository root)

```text
products/productline/package.json     # name productline-project (not the root's productline), private, AGPL-3.0-only, type module, measure field (src/ P1)
products/productline/LICENSE          # AGPL-3.0, as products/archline/app
products/productline/README.md        # what the store is and how to test it (docs-steward)
products/productline/.gitignore       # as products/frontline
products/productline/src/index.js     # public exports
products/productline/src/project/record.js        # shape checks, defaults, sameText, fnv1a, modelName rule
products/productline/src/project/store.js         # createProjectStore: list, open, create, turnOn, hide, write and merge, keepMine, loadTheirs, duplicate, remove, discardProject, meta
products/productline/src/project/architecture.js  # drawable, openArchitecture (translate, gate, decode), burstEntry (updateModel)
products/productline/src/project/history.js       # createHistory: bursts on an injected scheduler, undo and redo, 100 steps, external(record, changedParts)
products/productline/src/project/links.js         # #play=, #share=, #project=, archline #m=
products/productline/src/project/files.js         # project file, .dsl and .arch files, pairing, archline JSON, bring-in offer
products/productline/test/*.test.js               # one per source file, plus contract.test.js and paper.test.js
products/productline/test/fixtures/billing.dsl    # copy of products/eventline/examples/billing.dsl
.github/workflows/ci.yml              # measure step; products/productline in the disclosure packages list
package-lock.json                     # the new workspace, from npm install
```

**Structure Decision**: one store module per concern under `src/project/`, where the C2 app will import it; Architecture logic is a thin layer over archline's exports, so the engine stays archline's.

## Complexity Tracking

None.
Every function stays at CC 12 or below; the merge is split per part so no function grows past that.
