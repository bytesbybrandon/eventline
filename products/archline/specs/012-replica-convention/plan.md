# Implementation Plan: One replica convention for every scaled tier

**Branch**: `feat/replica-convention-231` | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/012-replica-convention/spec.md`

## Summary

Route every count in the view through `setInstances`: the entry tier without loads, replicas, the stream fan-out and dedicated tenant copies.
Drop the numbered API copies, the `replica` field and `count`, unify the replica labels, and let the app read one field.
One pull request, test-first, closing #231.

## Technical Context

**Language/Version**: JavaScript ES modules, Node 22 or later (CI uses 24); the app in TypeScript and React.

**Primary Dependencies**: `eventline-axi` and `@productline/kernel`, unchanged.

**Testing**: `node --test` (new tests in `test/replicas.test.js`, recordings in `test/golden/archline.json`), `npm run measure`, the app's Playwright suite and pixel checks in CI.

**Performance Goals**: SC-003; `node scripts/bench.js` three times before and after.

**Constraints**: `src/domain/` pure; no migrations; docs one sentence per line, no em dashes; `app/e2e/minimap.spec.ts` is not touched (another agent's #301).

## Constitution Check

- I. Pure core: only projection steps change.
  Pass.
- II. Facts in: no saved field changes; counts are derived.
  Pass.
- III. Dependencies: the new helper lives in `graph.js`, the only module that changes `g.nodes`.
  Pass.
- V. Behavior pinned: every changed recording is listed with its item (Appendix).
  Pass.
- VI. eventline states, archline adds: fewer added nodes; each remaining one still traces to its line.
  Pass.

## Design

| File | Change |
|---|---|
| `src/domain/graph.js` | `addScaled(g, node, n, ceiling)`: adds the node with `baseLabel` from its label and gives it the count with `setInstances`; `apis()` without the sort; baseline `b:api-1` without `replica`; comments that say "API replicas" |
| `src/domain/entry.js` | `scaleApi` becomes the one path: set the entry's `baseLabel`, raise the entry (unless managed) and every unfixed container service to the count, keep the `route` edge; `raiseTo` folds into it; `addZones` and `copyReadModel` add their copies through `addScaled` with one copy (D3), and `copyReadModel` adds nothing where a copy exists |
| `src/domain/availability.js`, `src/domain/compute.js`, `src/domain/graph.js` (`backends`, `storeOwners`) | budget blocks that name API replicas or edge copies |
| `src/domain/failure.js`, `src/domain/tenancy.js` (catalog) | no change; their per-API edges shrink to one with the entry node (012-R1) |
| `src/domain/data.js` | primary replicas through `addScaled` as `DB Replica`; read store replicas through `addScaled` as `<store> Replica` |
| `src/domain/ops.js` | read replicas through `addScaled` as `<read model> Replica`; the fan-out through `addScaled` with the stream's floor and ceiling |
| `src/domain/tenancy.js` | dedicated copies through `addScaled`, label from `baseLabel`, count per D6 |
| `src/domain/projection.js` | `metrics().replicas` sums `instances` |
| `app/src/components/site/design.ts` | `stackCopies` maps each node to its label, `instances` and `ceiling`; `Figure.tsx` and the landing read it unchanged |
| `app/src/types/archline.d.ts` | comments only, if they name `count` or copies |
| tests | `test/replicas.test.js` (new), `test/dyad/projection.test.js`, `test/dyad/arch.test.js`, the e2e specs FR-008 names, `tenancy.spec.ts` included |
| docs | ADR-0023, ADR index, `docs/design/archline-extension.md`, app docs pages that name replica labels |

The `scaleApi` merge: without loads every service has 1 instance and no ceiling above it, so raising to the count with `Math.max(count, ceiling)` gives what the unsized path gave; with loads it is today's `raiseTo`.
The entry node's `instances` defaults to 1 when absent.

## Steps

1. Bench before, three runs (done at `2c9b8e4`).
2. Write `test/replicas.test.js` from User Stories 1 and 2; see it fail.
3. `graph.js` helper and `apis()`; `entry.js`; `data.js`; `ops.js`; `tenancy.js`; `projection.js`; budget blocks.
4. `node --test`; re-record with `UPDATE_GOLDEN=1`, diff against the previous recording, assign each changed scenario its items, update `DIFFERENCES` in reference order and `projection-pin.json`, update the ported Dyad tests.
5. App: `stackCopies`, e2e label reads, typecheck and lint; re-record the archline pixel references in Podman if the drawing changed.
6. Docs and ADR-0023.
7. Bench after, three runs; root `npm test`; `npm run measure`; push; PR "Closes #231"; CI.

## Risks

- The landing's demands add only single replica parts, so its drawing should not change; the workspace scenes with a target or zones change, and the pixel references take that change.
- An e2e test outside FR-008 may read an API copy by number; the CI run finds it.
