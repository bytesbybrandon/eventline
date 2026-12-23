# Implementation Plan: Fix the engine correctness findings

**Branch**: `fix/engine-findings-12` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/002-engine-findings/spec.md`

## Summary

The eventline translation (`src/adapters/eventline.js`) stops pre-wiring most edges and instead hands the graph the facts it needs: issuers with their de-duplicated commands, workers and automations with their trigger, schedule, called commands, recorded events and `from` reads, and read models with their context and sources.
The graph (`src/domain/graph.js`) then draws both topologies from those facts with one set of ownership rules (spec Conventions): a single `ownerOf` for commands, policies and read models, the core service existing only when something falls back to it, the bus in every microservices style, projections reading their owner's store and the bus, and cross-service reads through the owner.
Units stop merging services and stores: a unit becomes a group around its members, and its `scale` applies to members without their own line.
Requirement rules (`src/domain/requirements.js`) move to where they act: the health check keeps the highest target, any multi-instance entry tier gets the load balancer, caches and replicas per store with read models, burst queues in the write path with one consumer per store, and autoscaling arrows to traffic-following services only.
The baseline gains its write arrow and one entry label.
Each finding gets a failing test committed before its fix; recordings are re-recorded at the end and diffed per finding in the PR.

## Technical Context

**Language/Version**: JavaScript ES modules, Node 22 or later.

**Primary Dependencies**: `eventline-axi` 1.22.0 (exact); nothing new.

**Storage**: the saved draft's shape changes, so the document format becomes version 6 (ADR-0008 updated); version 5 and earlier are refused, as ADR-0008 already says for any other version.

**Testing**: `node --test`; a new `test/findings.test.js` with one test per finding, plus whole-recording checks for SC-002 and SC-003 in `test/golden.test.js`.

**Target Platform**: Node CLI and the static site.

**Project Type**: library plus CLI plus static site.

**Performance Goals**: none new; ownership is computed once per projection with maps, linear in model size.

**Constraints**: domain stays pure; recordings change only where a finding says; the timeline is untouched (FR-014); only the PR head must pass CI (intermediate test-first commits are red by design).

**Scale/Scope**: translation, graph, requirements, `.arch` deploy resolution; about 400 changed lines; ADR-0009 updated.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure decision core | all changes are pure functions over the document | pass |
| II. Facts in, view derived | no derived view is saved; the draft gains facts (`policies`, `readModels`, `commandReads`), so the format becomes 6 | pass |
| III. Dependencies point inward | no new imports across layers; existing violations untouched (issue #4) | pass (unchanged) |
| IV. Typed rejections | no new commands; `.arch` rules unchanged except unit resolution | pass |
| V. Behavior pinned | test-first per finding; every recording change listed against its finding | pass |
| VI. eventline states, archline adds | the tracing test is narrowed to the spec's allowed list; SC-002 and SC-003 run over every recording | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/002-engine-findings/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
src/adapters/eventline.js    # draft facts: issuers (deduped), workers/automations, policies, read models; no invented edges
src/domain/graph.js          # ownership rules, core service, bus in microservices, projections, query and read arrows caller to callee, units as groups (deployableUnits removed), baseline write arrow and label
src/domain/requirements.js   # F1, Q1, Q2/Q3, Q10, F8 rules
src/arch/modules/deploy.js   # unit scale lines expand to members without their own line
src/domain/decider.js        # DOC_VERSION 6
test/findings.test.js        # one failing-then-passing test per finding
test/golden.test.js          # SC-002, SC-003 checks; tracing test uses the allowed list
test/golden/behavior.json    # re-recorded once, at the end
docs/adr/0008-arch-text-and-document-format.md   # version 6
docs/adr/0009-style-axes-and-topology.md
```

**Structure Decision**: Keep the current files; the translation gains facts and the graph gains one ownership module of functions inside `graph.js`, so issue #4 can move them without behavior changes.

## Complexity Tracking

None.
