# Implementation Plan: Key services, workers and actors by @id

**Branch**: `feat/id-keys-266` | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/011-id-keys/spec.md`

## Summary

Make the keys of services, workers and actors from their `@id` in `src/domain/keys.js`, and route every name-to-key conversion of the `.arch` modules and edits through one lookup there, built from the draft's `ids`.
One pull request, test-first, closing #266.

## Technical Context

**Language/Version**: JavaScript ES modules, Node 22 or later (CI uses 24).

**Primary Dependencies**: `eventline-axi` 1.28.1 and `@productline/kernel` 0.1.2, unchanged.

**Testing**: `node --test` (new tests in `test/keys.test.js`, recordings in `test/golden/archline.json`), `npm run measure`, the app's Playwright suite in CI.

**Performance Goals**: SC-003; `node scripts/bench.js` before and after.

**Constraints**: `src/domain/` pure; keys made only in `keys.js`; no migrations; docs one sentence per line, no em dashes.

## Constitution Check

- I. Pure core: the lookup is a pure function of the draft's ids.
  Pass.
- II. Facts in: ids are derived from the model's source, never saved.
  Pass.
- III. Dependencies: `keys.js` stays a domain leaf; the adapter imports it as today.
  Pass.
- V. Behavior pinned: the two changed recordings are listed (K1).
  Pass.
- VI. eventline states: ids are eventline's `@id`; nothing is added.
  Pass.

## Design

`src/domain/keys.js` gains:

- `idNamed(ids, kinds, name)`: the id the draft lists for a name of these kinds, ignoring case, or undefined.
- `namedKey(role, kinds, name, ids)`: `draftKey(role, { id: idNamed(ids, kinds, name), name })`.

Seams that change (FR-002):

| File | Change |
|---|---|
| `src/adapters/eventline.js` | node keys from `draftKey` with the id of the element's declaration looked up by name (D3); the service id helper shared by `servicesFrom` and `idsFrom` (D2); ids shared by two different elements left out (D9); header comment (FR-009) |
| `src/domain/arch/groupings.js` | `serviceKey(name, ids)` and `toGrouping(g, ids)` |
| `src/domain/arch/modules/deploy.js` | `targetKey`, `runKey` and `runFor` take `ids`; `runKey` gives `computeKey(namedKey(...))` (D7); `resolve` reads `ids` |
| `src/domain/arch/modules/style.js` | `resolve` passes `ids` to `toGrouping` |
| `src/domain/arch/modules/data.js` | `primaryTarget(groupings, name, ids)`; `resolve` reads `ids` |
| `src/domain/arch/modules/ops.js` | `scale-below-load` passes `ids` from its context |
| `src/domain/arch/modules/flow.js` | `workflowsIn` passes `ids` from its context to `toGrouping` |
| `src/domain/arch/modules/data.js` (tenancy check) | the chosen primaries are keyed with `ids` from its context |
| `src/domain/arch/index.js` | `resolve(..., { scoped, ids })` |
| `src/domain/arch/edit.js` | `scalesFor`, `runsFor` and `primariesFor` take the refs' `ids`; `setScale`, `removeScale`, `setRun` and `setPrimary` pass them; `removeGrouping` matches `og:` keys only and needs none |

Checks that compare two names with one function (`repeated` in deploy and data, `runFor`) stay as they are, since both sides are names.

## Steps

1. Bench before: `node scripts/bench.js` three times on the branch base.
2. Tests first in `test/keys.test.js` (User Stories 1 to 3, FR-005); run them and see them fail on keys.
3. Keys and adapter (FR-001, D1 to D4).
4. Lookup and seams (FR-002 to FR-004).
5. Re-record `test/golden/archline.json` and `test/golden/projection-pin.json` with `UPDATE_GOLDEN=1`, diff the recordings, add 011-K1 to `DIFFERENCES`, and point the ported Dyad test at the id key (FR-007).
6. Docs (FR-010) and budget blocks (FR-011).
7. Bench after, three times; `npm test` at the root, `npm run measure`, the app job's lint, types, build and Playwright suite.
8. If the app's drawn output changed, re-record its archline pixel references in Docker (`node e2e/visual/run.mjs --update-snapshots=all --grep " archline: "` from `app/`).
9. Push, open the PR "Closes #266", wait for CI, fix failures.
   The implementer does not merge it.

## Estimate

- Agent wall-clock to PR-ready: p50 2 h, p90 4 h; main risk: a missed seam that silently stops a line applying, caught by the rename tests.
- CI: one run of about 15 min, p90 two runs.
- Owner touch-points: one (merge), plus reading the reversible decisions.
