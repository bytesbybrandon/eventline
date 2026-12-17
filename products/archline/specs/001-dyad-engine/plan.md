# Implementation Plan: Adopt the Dyad engine

**Branch**: `feat/dyad-engine-3` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-dyad-engine/spec.md`

## Summary

Copy the workbench engine (`bytesbybrandon/archline-dyad` at `595118e`, `src/engine/`) over archline's `src/`, keeping its layout (`domain/`, `features/`, `adapters/`, plus `arch/` and `kernel/`).
Then fix what the spec calls bugs: delete the version 2 and 3 upgrade code, number the format 5, save only facts through a new `encodeDocument`, make an identical model update record nothing, and pass eventline text to the parser unchanged.
Extend the scenario harness to the new surface (Appendix C) and record it; compare once against the old recordings and against the workbench engine, and put the difference table in the PR.
Pin `eventline-axi` 1.22.0 with a vendored bundle and a parity test, keep `site/` and `bin/` on today's flows, and add ADR-0008 (`.arch` text, format 5, exact pin), ADR-0009 (style axes and topology) and ADR-0010 (local kernel, temporary).
After the PR is accepted, run `docs-steward maintain`.

## Technical Context

**Language/Version**: JavaScript ES modules, Node 22 or later (CI uses 24).

**Primary Dependencies**: `eventline-axi` pinned to 1.22.0; nothing new.

**Storage**: browser `localStorage`, files and share links, all through the document codec.

**Testing**: `node --test`: golden recordings, decider and codec unit tests, adapter tests, CLI tests, vendored bundle parity.

**Target Platform**: Node CLI and the static browser site.

**Project Type**: library plus CLI plus static site.

**Performance Goals**: none beyond today's; projection is a fold over a handful of requirements.

**Constraints**: `src/domain/` stays pure; docs one sentence per line, no em dashes; no backward compatibility.

**Scale/Scope**: about 1,300 lines of engine copied, about 150 changed; 3 new fixtures; harness, goldens and 4 test files extended; 3 ADRs; event model doc; site and CLI touched for saving only.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure decision core | the copied domain reads no clock, randomness or storage (checked: only `adapters/ports.js` does) | pass |
| II. Facts in, view derived | `encodeDocument` saves only facts; derived fields exist only in memory | pass after the fix in this feature |
| III. Dependencies point inward | known violations carried over, fixed in issue #4: `domain/decider.js` imports `arch/index.js`, `arch/edit.js` and `arch/groupings.js`; `arch/groupings.js` imports `adapters/eventline.js`; `arch/modules/*.js` import `domain/graph.js` while the domain imports `arch/` | accepted for this feature (FR-009) |
| IV. Typed rejections | every Appendix A code returns a typed rejection; the kernel throws only on malformed module definitions | pass |
| V. Behavior pinned | goldens over Appendix C; difference table in the PR | pass |
| VI. eventline states, archline adds | exact pin (ADR-0008 records it), no parser fork, vendored bundle parity, text passed unchanged; a test checks every node traces to its style, the draft, a draft microservice, a `group` or `unit` line, or a requirement | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/001-dyad-engine/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/library.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
src/                          # replaced by the workbench engine, then fixed
├── index.js                  # adds encodeDocument
├── domain/                   # decider (DOC_VERSION 5, UpdateModel no-op), graph, projection, requirements, result
├── arch/                     # .arch lexer, modules (style, deploy), edits; printArch removed with the upgrades
├── kernel/                   # local kernel, unchanged (issue #6)
├── features/archline.js
└── adapters/                 # document-codec (no upgrades; encodeDocument), eventline (no rewrite), ports
bin/archline.mjs              # prints documents through encodeDocument
site/app.js                   # saves and shares through encodeDocument
site/vendor/eventline.js      # eventline 1.22.0 release bundle
test/
├── fixtures/                 # + contexts.dsl, contexts-shrunk.dsl, keywords.dsl; no-contexts uses service-worker.dsl
├── support/normalize.js      # recording: document facts plus view with persistence, topology, instances
├── support/scenarios.js      # Appendix C
├── support/new-api.js        # every command
├── golden/behavior.json      # re-recorded
├── golden.test.js            # + records twice and compares; every node traces (principle VI)
├── decider.test.js           # every Appendix A code, no-op commands
├── codec.test.js             # current opens, other versions refused, facts-only round trip
├── arch.test.js              # .arch diagnostics, UI edits round-trip through parseArch
├── adapters.test.js          # text passed unchanged; both keywords
├── vendor.test.js            # bundle parity
└── cli.test.js
docs/adr/0008-arch-text-and-document-format.md
docs/adr/0009-style-axes-and-topology.md
docs/adr/0010-local-kernel.md            # temporary until eventline's kernel package is published (issue #6)
specs/constitution.md                    # 1.1.0: composition roots may wire the adapters they inject
docs/design/EVENT-MODEL.md
docs/guardrails/ARCHITECTURE.md
```

**Structure Decision**: Keep the workbench layout as is, so issue #4 restructures from a pinned baseline instead of mixing a move with an adoption.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Principle III violations carried over | adopt first, pin behavior, then restructure | restructuring during adoption would leave no baseline to prove the restructure changed nothing |
