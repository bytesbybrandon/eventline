# Implementation Plan: Keep projection near-linear

**Branch**: `perf/near-linear-225` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

## Summary

Pin the full serialized view first, then add a failing array-work test and a failing graph-mutation check.
Then index nodes and edges in `src/domain/graph.js` and remove each scan the profile names, one commit per hot spot.
The pin and the goldens stay green after each commit.

## Profile

`node --cpu-prof`, 200 projections of the 50x microservices bench document (about 111 ms each), commit `1906230`.
Shares are of total samples; inclusive where a callback inlines into its caller.

| Hot spot | Where | Share | Cause |
|---|---|---|---|
| `structuredClone` per requirement | `projection.js:22` | 14.7% | deep copy of the graph before every rule, used only by `diff` |
| `addEdge` existence check | `graph.js:52` | 14.8% | `g.edges.some` per edge added |
| Slow-reads rule | `requirements.js:79` to `120` | 11.0% | per store: `g.edges.filter` with a `g.nodes.find` per edge (line 90), filters for `fill`, projections and touched edges (91, 102, 112), and a `dropEdges` per query edge (95) |
| Traffic-burst rule | `requirements.js:165` to `182` | 10.4% | per store: `g.edges.filter` with a `g.nodes.find` per edge (169), a `find` per writer (173), `writes.includes` per edge (176) |
| `ensureLoadBalancer` | `requirements.js:11`, `16` | 7.3% | `isOutside` runs `g.nodes.find` and `isApi` runs `apis(g)` for every edge |
| `addNode` | `graph.js:43` | 6.9% | `g.nodes.find` per node added |
| `dropEdges` calls | `graph.js:59` | 6.6% | called per edge or per replica, each a full filter (`requirements.js:28`, `95`) |
| `storeOwners` | `graph.js:72` | 5.6% | `backends(g).filter` per store |
| `diff` | `projection.js:5` | 5.4% | linear, but rebuilds both id sets per requirement |
| `storeOf` in `placeServices` | `graph.js:217` | 3.2% | `stores(g).find` per event and read model |
| Core route drop | `graph.js:213` | 2.2% | `apis(g)` (a filter and a sort) inside the `dropEdges` predicate, once per edge |
| `ownership` | `graph.js:152` | 0.3% | not a hot spot; left as is |

By phase at 50x microservices: `applyDraft` 31.6 ms, then the rules (each including its clone) users grown 9.3, slow reads 26.2, fault tolerance 8.7, availability 18.0, traffic burst 30.5.
Smaller scans the array-work test also counts: `one(g, 'bus')` per service in `publish` and `addOutboxRelay`, `g.nodes.find` at `graph.js:110` and `112`, and `includes` over `entering`, `projections`, `touched` and `store.owners`.

## Approach

1. **Setup**: `npm install` at the worktree root, because the worktree has no `node_modules`.
   Run the bench three times and keep the tables.
2. **Shared bench documents**: move `scaled(n)` from `scripts/bench.js` to `test/support/scaled.js`, and the bench imports it (FR-006).
3. **Pin**: `test/projection-pin.test.js` records SHA-256 hashes of `JSON.stringify(project(doc))` into `test/golden/projection-pin.json`, written with `UPDATE_GOLDEN` like `golden.test.js` (FR-004).
   It covers the 98 scenarios and the 10x and 50x bench documents in both topologies, with the bench's five requirements.
   It leaves out each timeline event's `id` and `at`, because the scenario ids come from a counter shared across calls in a process (`test/support/new-api.js`).
   It is committed passing on today's code.
4. **Failing tests, committed before any fix**:
   - `test/scaling.test.js` counts the array work of one `project` call: it wraps `find`, `some`, `filter`, `every` and `findIndex` on `Array.prototype` to count callbacks, adds the array length for each `includes` and `indexOf`, and restores them in `finally`.
     It asserts the 50x over 10x ratio is at most 6, per topology (FR-005).
     Today the ratios are 21.0 and 23.2; perfectly linear code would land near 5.0, because the draft grows 5.0 times.
   - The same file checks that no file in `src/domain/` but `graph.js` writes `g.nodes` or `g.edges` (FR-003).
     Today it fails at `requirements.js:28`.
5. **Index in `graph.js`**: a module-level `WeakMap` from graph to `{ nodes, byId, edgeIds }`.
   It is built from the arrays on first use, and rebuilt when `g.nodes` or `g.edges` is no longer the array it indexed.
   `addNode`, `addEdge`, `dropEdges` and `dropNode` keep it current.
   The arrays stay the truth, so order holds and nothing leaks into the view (FR-002).
   A new exported `node(g, id)` replaces every `g.nodes.find((n) => n.id === id)`.
6. **Remove the scans**, one commit each, with the pin and the goldens green after each:
   - `scaleApi` drops replicas with `dropNode` (`requirements.js:28`).
   - `ensureLoadBalancer`: `node(g, id)` for `isOutside`, a `Set` of API ids hoisted out of the filter, and the entering edges as a `Set`.
   - Slow reads: one pass groups edges by `from` and by `to` before the store loop; read-model checks go through `node(g, id)`; one `dropEdges` with a `Set` replaces one per query edge.
   - Traffic burst: edges grouped by `to` once; writers through `node(g, id)`; dropped writes as a `Set`.
   - `storeOwners` and `storeOf`: a `Map` from backend id to store, built once per call site.
   - `applyDraft`, `placeServices`, `addMicroservice`, `publish` and `addOutboxRelay`: `apis(g)[0]` and the bus hoisted; read models by name in a `Map`; `node(g, id)` for the core service, new services and stores.
   - `project`, only if Q1 is accepted: a snapshot of node ids and labels, edge ids and group ids, taken before each rule, replaces `structuredClone`, and `diff` compares it to the live graph.
7. **Budget blocks** on every touched P0 function (FR-007), with numbers as Q3 decides.
8. **Measure**: run the bench three times, put both tables in the `PERFORMANCE-STANDARDS.md` appendix and update the audit row (FR-008).
   Add one line to `docs/guardrails/ARCHITECTURE.md` Patterns: graph changes go through `graph.js`.

## Technical Context

**Language/Version**: JavaScript ES modules, Node 22 or later.
**Dependencies**: none new (`node:crypto` in the pin test).
**Testing**: `node --test`; `test/golden/behavior.json` byte for byte unchanged; the projection pin identical.

## Constitution Check

| Principle | Result |
|---|---|
| I | holds: the index is plain data in the domain, no clock, randomness or I/O |
| II | holds: the index is derived per projection and never stored |
| III | holds: no new import across layers; `test/dependencies.test.js` unchanged |
| IV | unchanged |
| V | holds: goldens unchanged, plus the serialized-view pin |
| VI | unchanged: tracing and `sourceRefs` merge as today |

## Project Structure

```text
src/domain/graph.js, src/domain/requirements.js, src/domain/projection.js
scripts/bench.js
test/support/scaled.js (new), test/projection-pin.test.js (new), test/golden/projection-pin.json (new), test/scaling.test.js (new)
PERFORMANCE-STANDARDS.md (appendix, audit), docs/guardrails/ARCHITECTURE.md (one Patterns line)
```

## Open Questions for the Owner

- **Q1**: Replace the per-requirement `structuredClone` with an id-and-label snapshot?
  It is 14.7% of the 50x time and on the standards' forbidden list, but it is linear, so the ratio target may be met without it.
  Recommendation: yes; the pin catches any aliasing it would expose.
- **Q2**: Keep the serialized-view pin after this change, or delete it once merged?
  Recommendation: keep it.
  `UPDATE_GOLDEN` regenerates it with `behavior.json`, and it is the only check on node and edge order.
- **Q3**: Where do the budget blocks' CC and branch coverage come from?
  eventline's `measure.js` cannot measure archline: its parser config is CommonJS, its root is eventline's folder, and it runs eventline's tests.
  Recommendation: count CC by hand and take branch coverage from `node --test --experimental-test-coverage --test-reporter=lcov`, labelled "counted" and "lcov"; porting `measure.js` is its own issue.
- **Q4**: Record the graph-mutation rule as a guardrail line only, or also as an ADR?
  Recommendation: the guardrail line only, because it adds no structure, boundary, format or dependency.
- **Q5**: Is "50x under 5 times 10x" kept as the timing target?
  The draft grows 5.0 times from 10x to 50x in both topologies, and `applyDraft` walks it, so even linear code sits close to 5 times, with little room for noise in either topology.
  Recommendation: keep the target, with three runs and the array-work count as the deterministic check; if a run misses through noise, report it rather than loosen the target.
- **Q6**: Add a 50x over 10x ratio line to the bench output?
  Recommendation: yes, a few lines in a P2 script, so the PR shows the ratio without hand arithmetic.

## Complexity Tracking

None.
