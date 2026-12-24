# Plan: bring the Dyad engine home

Status: done, superseded by spec 009 (`specs/009-dyad-engine/`, issue #226), which re-adopted Dyad's engine at `e073b39` in PRs #258 to #270.
Outcomes, one per success criterion below:
- One engine: archline `src/` holds Dyad's engine at `e073b39`; Dyad does not consume it (#234 closed as not planned), and the browser app in `app/` replaces it (spec 010).
- Behavior is pinned: `test/golden/archline.json` equals Dyad's recording in `test/golden/dyad-e073b39.json` except where spec 009 Appendix B says so.
- The guardrail holds: `test/dependencies.test.js` enforces the layer rules, with `@productline/kernel` allowed in the domain (ADR-0015).
- Decisions are recorded: ADR-0008, ADR-0009 and ADR-0014 to ADR-0020.
- eventline-axi 1.28.1 and `@productline/kernel` 0.1.2 are pinned exactly, and the vendored bundles are tested against them.
The rest of this file is the 2026-12-17 plan as written.

## Why

The archline engine now exists twice.
The archline repo (`src/`, merged in PR #1) follows the architecture guardrail and has 36 golden scenarios, but it is behind.
The Dyad workbench (`bytesbybrandon/archline-dyad`, `src/engine/`, 1,333 lines) is ahead: three style axes (mode, persistence, topology), microservices, the outbox relay, service groupings and fixed scaling, model updates that keep work, the `.arch` text language with a module kernel, and document version 4.
It has no unit or golden tests (8 Playwright UI tests only), it breaks the dependency rule in two places, and its kernel duplicates the one eventline merged in #156.
Dyad is a UI/UX workbench only, so the archline repo must hold the one engine.

## Success criteria

- One engine: archline `src/` holds every engine behavior the Dyad workbench has today, and Dyad consumes archline's `src/` instead of its own copy.
- Behavior is pinned: golden scenarios cover the Dyad engine's behavior before any restructuring, and each later PR leaves them unchanged unless its description lists the change.
- The guardrail holds: `src/domain/` imports nothing from `src/adapters/`; no module pair imports each other; no clock, randomness or I/O outside the port adapters; business rejections are typed results.
- Decisions are recorded: ADRs for the `.arch` language and document version 4, the style axes and topology, and the kernel; the guardrail and the event model doc match the code.
- eventline is pinned exactly (1.22.0 now, 1.23.0 when released), and the vendored browser bundle is tested against the pinned package.
- CI green on every PR: `node --test` and the required disclosure check.

## How the work runs

- GitHub issues drive it: one tracking issue for this plan, and one issue per PR below (6 issues: PRs 1 to 5 and the Dyad switch), each linked from the tracking issue.
- Each issue runs through `specflow` (spec, clarify, checklist, spec review, plan, plan review, tasks, analyze, implement), with artifacts in `specs/NNN-<slug>/` and the issue number in the spec input, as eventline does.
- The first run creates `specs/constitution.md` from `docs/guardrails/ARCHITECTURE.md` and the owner's architecture guide, so later runs check against it.
- An independent reviewer checks each spec's checklist before implementation.
- Branches are named `<type>/<slug>-<issue>`; the PR closes its issue.
- This plan approves the sequence and boundaries; each issue's spec and plan still get their own approval at specflow's review gates.

## Pull requests

Each PR branches from `mvp`, is reviewed and merged before the next starts, and keeps `node --test` green.

### PR 1: adopt the Dyad engine with its behavior pinned

- Copy `src/engine/` from the Dyad workbench into archline `src/` as is, replacing the current engine.
- Extend the golden harness (`test/support/scenarios.js`) to the new surface: every style axis combination, microservices with and without groupings, fixed scaling, model updates, `.arch` edits, and loading version 2 and 3 documents.
- Record the goldens from the adopted engine, and list in the PR every difference from the current 36 goldens, each marked intended or a bug.
- Unit tests for what goldens do not show: decider rejections (every error code), `.arch` diagnostics, the UI line edits round-tripping through `parseArch`, and codec upgrades from version 2 and 3.
- Pin `eventline-axi` to exactly 1.22.0, vendor its browser bundle, and keep the parity test from closed PR #2.
- Keep `site/` and `bin/` working on the new API (the old site stays a stopgap until the real UI arrives).
- Docs: ADR-0008 (`.arch` text is the source of truth for style and deployment; document version 4), ADR-0009 (three style axes and microservices topology), updated `EVENT-MODEL.md` with the new commands and events.

### PR 2: fix the dependency direction

- Move the `.arch` language into the domain as `src/domain/arch/`: it is pure text in, overlay out, and the decider validates edits with it.
- Move `elementKey` out of the eventline adapter into the domain, so `arch/groupings` no longer imports an adapter.
- Break the two-way coupling: the style constants (`MODES`, `PERSISTENCES`, `TOPOLOGIES`, `MAX_INSTANCES`) move to one domain module that both the graph and the `.arch` modules import.
- Add a test that fails when `src/domain/` imports `src/adapters/` or `src/features/`.
- Goldens unchanged. Guardrail updated.

### PR 3: stable eventline ids

- Use eventline's stable ids (`@id`, eventline 1.22.0, #154) for draft keys when present; names stay the fallback.
- Remove the `readmodel` rewrite shortcut, which no pinned eventline needs.
- Goldens change only in ids, each listed. ADR-0007's "ids are name-derived" limit is updated.

### PR 4: the shared kernel

- Replace `src/kernel/` with eventline's kernel package (`packages/kernel`, merged in #156) once it is published to npm.
- Until it is published, this PR waits; the local kernel stays, marked as temporary in ADR-0010.
- Goldens unchanged.

### PR 5: eventline 1.23.0

- Bump the exact pin and the vendored bundle when 1.23.0 is released; map any new language feature to archline as used, shown, or ignored, in the PR.

### After PR 1: run Dyad on archline's engine

- Dyad is archline's UI/UX design workbench; archline's own UI is built in this repository from its guidance (https://github.com/bytesbybrandon/archline/issues/11).
- The Dyad workbench imports archline's `src/` (a git dependency or workspace link) instead of `src/engine/`, and its engine folder is deleted, so its mockups run on the real engine.
- Dyad's 8 Playwright tests must pass against the archline engine; any failure is fixed in archline, not in Dyad.
- From then on, engine changes are archline PRs; Dyad only changes UI.

## Next, after PR 2

Two issues, each through specflow:

- `arch.data` (the Data tab and `cluster` statement), before operation profiles. Decided 2026-12-17:
  - A read model starts in its writer's store until it is placed.
  - Model hints fill the defaults: `@partition` gives the shard key.
  - Caching is one general concept, `cache`, with a kind such as `bergcache`, `redis` or `memcache`. The list of kinds is open, and new ones are added as needed. A cache annotation in the model gives the default kind and TTL.
- `arch.ops` (operation profiles), which can later size what `arch.data` fixes by hand.

## Out of scope

- Porting the React UI into archline. The real UI comes later, built on `src/`.
- New engine features: the Data tab and the other topics Dyad listed wait until PR 2 merges, then each gets its own spec.
- The eventline graph export (cancelled; reassess against the kernel and stable ids).

## Risks

- Hidden behavior differences between the two engines (PR 1). Mitigation: the golden diff is reviewed item by item before merge.
- The Dyad workbench keeps changing the engine during the port. Mitigation: engine changes in Dyad are frozen from approval until the switch after PR 1.
- The kernel package's API differs from the local kernel (PR 4). Mitigation: the local kernel's surface is small (`diagnostic`, `defineModule`, `defineExtension`, `hasErrors`).

## Owner touch-points

1. Approve this plan (then I open the tracking issue and the six issues).
2. Confirm the engine freeze in Dyad.
3. Per issue: approve its spec and its plan at the specflow gates (2 decisions each), then review and merge its PR; PR 1's golden diff needs a decision on each listed difference.
4. Publish the eventline kernel package (PR 4 waits on it) and release eventline 1.23.0 (PR 5).

## Estimate (agent wall-clock to PR-ready, CI about 2 minutes per run)

| PR | p50 | p90 | Main risk |
|---|---|---|---|
| 1 | 2 h | 4 h | behavior differences and codec upgrades |
| 2 | 45 min | 1.5 h | import cycles surfacing in the move |
| 3 | 1 h | 2 h | how `@id` appears in parsed models |
| 4 | 45 min | 1.5 h | kernel API differences; blocked until published |
| 5 | 30 min | 1 h | size of the 1.23.0 language changes |
| Dyad switch | 45 min | 2 h | Dyad's bundler resolving archline's ESM |

Total: about 6 h p50, 12 h p90, plus waits on 5 merges and 2 eventline releases.

## After the work

Run `docs-steward maintain` once PR 2 merges, since it changes stable decisions.
