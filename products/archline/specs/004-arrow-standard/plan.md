# Implementation Plan: Adopt the Dyad arrow standard

**Branch**: `feat/arrow-standard-24` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

## Summary

1. Tests first in `test/arrows.test.js`: the pull rule over every recording (SC-001), caches with no outgoing edges and one miss source (SC-002), the four cache shapes and orders (US2), the relay label (US3); commit them failing.
2. `src/domain/graph.js`: `addEdge(g, from, to, label, { pull })` stores `pull` (default false); pull set where drawn: event triggers from a bus or store, `project`, the relay's `outbox events`; `dequeue` in `requirements.js`.
3. `src/domain/requirements.js`: slow reads rewritten to the spec's two shapes (read models: owner to cache `query`, read model to cache `fill`; none: `read, fill` plus the merged `<write>, read on miss` edge, or the replica's `read on miss` when read heavy), order-independent.
4. `test/support/normalize.js`: edges recorded as `a -[label]-> b` or `a -[label]~> b` for pulls; `test/golden.test.js` cache check replaced by SC-002; recordings re-recorded, changes beyond the pull marker listed in the PR.
5. `site/app.js`: pull edges drawn with a dash pattern.
6. Spec 002 Conventions and ADR-0009 updated.

## Technical Context

JavaScript ES modules, Node 22+; no new dependencies; document format unchanged (pull lives in the view only).

## Constitution Check

All principles hold; V: recordings change, each listed; VI: tracing unaffected.

## Complexity Tracking

None.
