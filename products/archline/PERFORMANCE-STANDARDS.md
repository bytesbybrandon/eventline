# archline performance standards

> An architect edits and sees the architecture change in the same keystroke, at the model sizes people really write.

archline runs in the browser on every edit and in the CLI, so the projection from facts to diagram is the hot path.
Stack: plain ES modules on Node 22 or later and in the browser; no server, database or cache; storage is the browser's `localStorage`, files and share links.
Architecture: a decider over a document of facts, and `project(doc)` folds the baseline, the imported eventline draft and the `.arch` text's choices into the view on each change.
Domain: a developer tool, so the internal-tools tiers apply, with a tighter P0 because the app re-projects on every edit (the same budget as eventline's edit loop).

## Performance tiers

| Tier | Budget | Operations here |
|---|---|---|
| **P0 Interactive** | < 50 ms at the 10x model | the edit loop: one command (`decide` and `evolve`) plus `project` and `metrics` |
| **P1 Responsive** | < 300 ms | importing an eventline model (parse, translate, project); opening a document or share link (`decodeDocument`, which projects); one CLI command end to end, Node start included |
| **P2 Background** | < 2 s | rebuilding the site bundle; recording all scenarios |
| **P3 Batch** | < 5 min | `npm test`, a CI run |

### Scaling targets for P0

Sizes are copies of `test/fixtures/twitter-pure.dsl` made by `scripts/bench.js`, each copy renamed.

| Size | Monolith | Microservices |
|---|---|---|
| 1x (2.8 kB) | < 5 ms | < 5 ms |
| 10x (26 kB) | < 50 ms | < 50 ms |
| 50x (136 kB) | < 250 ms | < 250 ms |

The edit loop must stay close to linear in model size: work per edit grows with the model, never with its square.
Near-linear means the 50x over 10x time ratio of project and of the edit loop is at most 1.1 times the model's own growth.
The model is counted as the draft's size, its commands, policies, read models and events, which grows 5.0 times from 10x to 50x, so the target is at most 5.5 times today.
Spec 005 measured both; the view's nodes plus edges grow 4.4 times (monolith) and 4.8 times (microservices), and the draft is the count used here.

## Complexity budget

### Algorithmic

| Allowed | Complexity |
|---|---|
| Lookup of a node, edge, owner or event by key through a `Map` built once per projection | O(1) |
| One pass over the draft's commands, policies, read models or events | O(n) |
| Re-projecting the whole document on a change | O(model + `.arch` lines), as long as each step is linear |

| Forbidden on P0 and P1 paths | Why |
|---|---|
| `g.nodes.find` or `g.edges.some` inside a loop over nodes or edges | quadratic in diagram size; the cause of today's superlinear growth (see the appendix) |
| A filter over all edges per node, per store or per `.arch` line | multiplies with diagram size |
| `structuredClone` of the graph per step without need | copies the whole diagram per step |
| Re-parsing the `.arch` text more than once per change | the parser is linear, but repeated parses multiply |

### Change risk (CRAP)

CRAP(m) = comp(m)² × (1 − cov(m))³ + comp(m), with comp the cyclomatic complexity and cov the branch coverage.

| Tier | Folders | Max CC | Min branch coverage | Max CRAP |
|---|---|---|---|---|
| P0 | `src/domain/` (decider, commands, graph, projection steps, `.arch`) | 8 | 90% | 10 |
| P1 | `src/adapters/`, `src/features/`, `bin/` | 12 | 80% | 15 |
| P2 | `scripts/`, `site/` | 15 | 70% | 25 |

The hard ceiling is CRAP 30 everywhere: a function with CC above 30 must be split.
`npm run measure` runs the repository's `scripts/measure.js` (ESLint 9 complexity plus V8 branch coverage over `npm test`) with the paths and tiers in the `measure` field of `package.json`.
It lists every function over its tier's limits, worst CRAP first, and exits 1 when a function has CRAP above 30.
CI runs it on every pull request.
A function already over 30 is on the `allow` list in that field with the issue that brings it under; the script reports each allowed one and each allowance no longer needed.

## Before writing code

```
[ ] Which tier is this path (the edit loop is P0)?
[ ] What is n (nodes, edges, commands, events, `.arch` lines), and what is the Big-O in it?
[ ] Is every repeated lookup a Map built once per projection?
[ ] Can each function stay at CC <= 8 on P0, with a test for every branch?
```

## After writing code

```
[ ] node scripts/bench.js before and after; both tables in the PR when a P0 path changed
[ ] The 10x edit loop is under 50 ms, and the bench prints PASS for every 50x/10x ratio (at most 1.1 times the model's growth)
[ ] Budget block updated on every changed P0 function (below)
```

## Annotations

Every P0 function and every exported function carries a budget block, in eventline's form:

```js
/**
 * Projects a document to its architecture view.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + E + P·(N + E)) where N, E = nodes and edges, P = guarded operations
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
```

## Patterns

### Good: index once, look up many times

```js
const byId = new Map(g.nodes.map((n) => [n.id, n]));
for (const e of g.edges) label(byId.get(e.from), byId.get(e.to));
```

### Bad: search inside a loop

```js
// O(E · N): every edge scans every node
for (const e of g.edges) label(g.nodes.find((n) => n.id === e.from), g.nodes.find((n) => n.id === e.to));
```

### Bad: an existence check by scanning

```js
// O(E) per edge added, O(E²) to build the graph; keep a Set of edge ids next to g.edges instead
if (!g.edges.some((e) => e.id === id)) g.edges.push(edge);
```

## Testing

- `scripts/bench.js` prints parse, import, project, edit-loop and open times at 1x, 10x and 50x in both topologies.
- It then prints the 50x over 10x ratio of project and of the edit loop as the median of 15 rounds with its interquartile range, per topology.
- It prints the model's growth from 10x to 50x as the draft's size, and PASS or MISS for each median ratio against 1.1 times that growth.
- Each round times 10x then 50x back to back, median of 15 runs each, with 10x calls in batches of 5 so both sides take about as long per sample.
- Timings are not asserted in `npm test`, because shared CI runners make them flaky; the bench runs before and after P0 changes, and the PR carries both tables.

## Code review red flags

1. CRAP above 30 anywhere, or above 10 on a P0 function.
2. `find`, `some` or `filter` over `g.nodes` or `g.edges` inside a loop over nodes, edges, stores or `.arch` lines.
3. A new projection step, rule or ownership step that walks the whole graph per element.
4. A P0 change without before and after bench tables.
5. A missing or stale budget block on a P0 function.

## Audit

| Component | Tier | Last audit | Status |
|---|---|---|---|
| Edit loop (decide, evolve, project, metrics) | P0 | 2026-12-23 | meets; 4.9 ms at 10x and 22.6 ms at 50x in microservices; every ratio at most 1.1 times the model's growth in three runs after #268, where before it the microservices project ratio missed in two of three (see the #268 appendix) |
| Import (parse, translate, project) | P1 | 2026-12-23 | meets; 13.6 ms at 50x |
| Open document or share link | P1 | 2026-12-23 | meets; 22.1 ms at 50x |
| Budget blocks on domain functions | P0 | 2026-12-23 | on every function spec 005, #244, #267 and #268 touched; #268 took `workflowsOf` from CC 15 to 8 by moving its places, link indexes, members and undo search into helpers of CC 8 or less; highest CC on P0: `tokenize` 27, `applyPrimaries` 25, `drawMicroEdge` 24; lowest branch coverage: `cache` 60%, `settings` 72.2% |
| CC, coverage and CRAP measured | all | 2026-12-23 | `npm run measure`: 1128 functions, 206 over their tier's limits, highest CC 27 (`tokenize`), highest CRAP 29.4 (`cache`), none over CRAP 30 and none allowed |

## Appendix: #268, before and after, 2026-12-23

Issue #268 removed the unmemoized workflow walk and three scans in loops: `workflowsOf` now finds the steps that need an undo once, backwards from the links that cross, and the wrong-kind ops check, the repeated scale and run line check and `applyCdn` look names and nodes up through an index built once.
`node scripts/bench.js` three times before, on commit `2291cee` (main), and three times after, on commit `8563426`, on the owner's Windows machine in one session, with the bench's `.arch` choices (FR-016).
Each timing cell is the median of the three runs, each run a median of 15.

Before, commit `2291cee`:

| Size | Topology | Nodes | Edges | Parse | Import | Project | Edit loop | Open |
|---|---|---|---|---|---|---|---|---|
| 1x, 2.7 kB | monolith | 18 | 19 | 0.59 ms | 0.72 ms | 0.19 ms | 1.51 ms | 1.61 ms |
| 1x, 2.7 kB | microservices | 29 | 38 | 0.3 ms | 0.45 ms | 0.29 ms | 1.88 ms | 1.28 ms |
| 10x, 25.5 kB | monolith | 117 | 136 | 2.49 ms | 3.21 ms | 0.39 ms | 3.24 ms | 5.52 ms |
| 10x, 25.5 kB | microservices | 209 | 317 | 1.98 ms | 3.02 ms | 1.36 ms | 6.19 ms | 6.82 ms |
| 50x, 131.6 kB | monolith | 557 | 656 | 10.92 ms | 18.93 ms | 1.72 ms | 12.02 ms | 23.99 ms |
| 50x, 131.6 kB | microservices | 1009 | 1557 | 10.6 ms | 16.61 ms | 6.37 ms | 28.08 ms | 26.38 ms |

After, commit `8563426`:

| Size | Topology | Nodes | Edges | Parse | Import | Project | Edit loop | Open |
|---|---|---|---|---|---|---|---|---|
| 1x, 2.7 kB | monolith | 18 | 19 | 0.44 ms | 0.5 ms | 0.16 ms | 1.18 ms | 1.28 ms |
| 1x, 2.7 kB | microservices | 29 | 38 | 0.18 ms | 0.36 ms | 0.26 ms | 1.43 ms | 1.06 ms |
| 10x, 25.5 kB | monolith | 117 | 136 | 1.74 ms | 2.57 ms | 0.38 ms | 2.96 ms | 4.78 ms |
| 10x, 25.5 kB | microservices | 209 | 317 | 1.77 ms | 2.57 ms | 1.11 ms | 4.86 ms | 4.08 ms |
| 50x, 131.6 kB | monolith | 557 | 656 | 8.67 ms | 12.2 ms | 1.05 ms | 9.39 ms | 19.76 ms |
| 50x, 131.6 kB | microservices | 1009 | 1557 | 9.43 ms | 13.59 ms | 5.09 ms | 22.63 ms | 22.07 ms |

The model grows 4.98 times from 10x to 50x (draft commands, policies, read models and events, 251 to 1251), so the near-linear target is at most 5.48 times.
The 50x over 10x ratio of project and of the edit loop, median of 15 rounds with its interquartile range, for each run:

| Run | Monolith | Microservices |
|---|---|---|
| Before 1 | project 4.52 (IQR 4.26 to 5.05) PASS, edit loop 3.96 (IQR 3.86 to 3.99) PASS | project 5.50 (IQR 5.12 to 5.80) MISS, edit loop 4.57 (IQR 4.46 to 4.90) PASS |
| Before 2 | project 4.96 (IQR 4.76 to 5.32) PASS, edit loop 3.96 (IQR 3.82 to 4.12) PASS | project 5.58 (IQR 4.97 to 5.81) MISS, edit loop 4.76 (IQR 4.57 to 4.87) PASS |
| Before 3 | project 4.78 (IQR 4.02 to 5.23) PASS, edit loop 3.96 (IQR 3.83 to 4.16) PASS | project 5.20 (IQR 5.05 to 5.57) PASS, edit loop 4.80 (IQR 4.66 to 4.97) PASS |
| After 1 | project 4.85 (IQR 4.69 to 5.27) PASS, edit loop 3.91 (IQR 3.66 to 4.17) PASS | project 4.96 (IQR 4.78 to 5.32) PASS, edit loop 4.65 (IQR 4.52 to 4.81) PASS |
| After 2 | project 4.78 (IQR 4.72 to 4.89) PASS, edit loop 3.97 (IQR 3.86 to 4.18) PASS | project 5.10 (IQR 4.98 to 5.25) PASS, edit loop 4.64 (IQR 4.37 to 4.81) PASS |
| After 3 | project 4.58 (IQR 4.46 to 4.87) PASS, edit loop 3.88 (IQR 3.61 to 4.01) PASS | project 5.46 (IQR 5.22 to 5.69) PASS, edit loop 4.57 (IQR 4.47 to 4.91) PASS |

Before, the microservices project ratio missed in two of three runs, by up to 0.10; after, every ratio passes in every run.
The fixtures and the bench model have few workflows, so the bench moves little; the walk was exponential only on deep chains of commands, which `test/workflows.test.js` covers with a three-way diamond of depth 20 that never finished before and now finishes in under 150 ms, child process start included.
The twitter-pure fixture changed since the 2026-12-22 appendix (2.7 kB now, and other node and edge counts), so compare these tables with each other, not with that one.

## Appendix: benchmark, 2026-12-22

`node scripts/bench.js` three times on commit `1260efb` (main), on the owner's Windows machine in one session, with five requirements recorded.
Each timing cell is the median of the three runs, each run a median of 15.

| Size | Topology | Nodes | Edges | Parse | Import | Project | Edit loop | Open |
|---|---|---|---|---|---|---|---|---|
| 1x, 2.8 kB | monolith | 21 | 32 | 0.57 ms | 0.65 ms | 0.42 ms | 0.42 ms | 0.48 ms |
| 1x, 2.8 kB | microservices | 38 | 62 | 0.37 ms | 0.53 ms | 0.67 ms | 0.59 ms | 0.7 ms |
| 10x, 26.4 kB | monolith | 93 | 140 | 3.18 ms | 3.73 ms | 1.09 ms | 1.15 ms | 1.32 ms |
| 10x, 26.4 kB | microservices | 263 | 476 | 2.69 ms | 3.17 ms | 2.63 ms | 3.25 ms | 2.73 ms |
| 50x, 135.8 kB | monolith | 413 | 620 | 13.55 ms | 16.46 ms | 3.9 ms | 4.91 ms | 5.75 ms |
| 50x, 135.8 kB | microservices | 1263 | 2316 | 13.11 ms | 16.87 ms | 12.56 ms | 14.99 ms | 13.81 ms |

The model grows 5.00 times from 10x to 50x (draft commands, policies, read models and events, 260 to 1300), so the near-linear target is at most 5.50 times.
The 50x over 10x ratio of project and of the edit loop, median of 15 rounds with its interquartile range, for each run:

| Run | Monolith | Microservices |
|---|---|---|
| 1 | project 4.72 (IQR 4.54 to 4.82) PASS, edit loop 4.69 (IQR 4.38 to 4.91) PASS | project 5.08 (IQR 4.89 to 5.24) PASS, edit loop 5.21 (IQR 5.05 to 5.31) PASS |
| 2 | project 4.67 (IQR 4.38 to 4.89) PASS, edit loop 4.67 (IQR 4.58 to 4.78) PASS | project 5.20 (IQR 4.96 to 5.40) PASS, edit loop 5.17 (IQR 4.91 to 5.25) PASS |
| 3 | project 4.79 (IQR 4.51 to 5.17) PASS, edit loop 4.74 (IQR 4.58 to 4.95) PASS | project 5.29 (IQR 5.15 to 5.54) PASS, edit loop 5.32 (IQR 5.23 to 5.48) PASS |

Every ratio passes in every run, and every timing target is met.

## Appendix: spec 005, before and after, 2026-12-22

`node scripts/bench.js` before and after spec 005 (issue #225), on the owner's Windows machine in one session, median of 15 runs per cell, with the five requirements recorded.
One run of each is shown; the ratio table lists every run.

Before, commit `9312771`:

| Size | Topology | Nodes | Edges | Parse | Import | Project | Edit loop | Open |
|---|---|---|---|---|---|---|---|---|
| 1x, 2.8 kB | monolith | 21 | 32 | 0.39 ms | 0.32 ms | 0.55 ms | 0.69 ms | 0.56 ms |
| 1x, 2.8 kB | microservices | 38 | 62 | 0.27 ms | 0.32 ms | 1.12 ms | 1.04 ms | 0.91 ms |
| 10x, 26.4 kB | monolith | 93 | 140 | 1.8 ms | 2.08 ms | 3.72 ms | 4.31 ms | 3.41 ms |
| 10x, 26.4 kB | microservices | 263 | 476 | 1.48 ms | 1.69 ms | 8.26 ms | 10.67 ms | 8.76 ms |
| 50x, 135.8 kB | monolith | 413 | 620 | 8.41 ms | 10.52 ms | 33.64 ms | 35.81 ms | 32.68 ms |
| 50x, 135.8 kB | microservices | 1263 | 2316 | 9.18 ms | 9.41 ms | 111.18 ms | 139.62 ms | 108.01 ms |

After, commit `5f26be9`:

| Size | Topology | Nodes | Edges | Parse | Import | Project | Edit loop | Open |
|---|---|---|---|---|---|---|---|---|
| 1x, 2.8 kB | monolith | 21 | 32 | 0.53 ms | 0.47 ms | 0.25 ms | 0.23 ms | 0.29 ms |
| 1x, 2.8 kB | microservices | 38 | 62 | 0.31 ms | 0.4 ms | 0.37 ms | 0.36 ms | 0.41 ms |
| 10x, 26.4 kB | monolith | 93 | 140 | 2.12 ms | 2.96 ms | 0.78 ms | 1 ms | 0.98 ms |
| 10x, 26.4 kB | microservices | 263 | 476 | 2.03 ms | 2.51 ms | 1.97 ms | 2.3 ms | 2.36 ms |
| 50x, 135.8 kB | monolith | 413 | 620 | 9.77 ms | 12.53 ms | 2.83 ms | 3.56 ms | 3.84 ms |
| 50x, 135.8 kB | microservices | 1263 | 2316 | 9.96 ms | 14.09 ms | 10.01 ms | 11.08 ms | 11.02 ms |

The 50x over 10x ratio of project and of the edit loop, for each run:

| Runs | Monolith | Microservices |
|---|---|---|
| Before, `9312771` | 9.04 and 8.31; 7.47 and 9.57; 8.46 and 11.74 | 13.46 and 13.09; 11.15 and 11.48; 12.02 and 11.66 |
| After, `a43937b` | 3.69 and 4.40; 3.67 and 3.99; 3.79 and 4.51 | 4.22 and 4.13; 4.70 and 3.55; 4.95 and 4.70 |
| After, `5f26be9` | 3.55 and 4.67; 3.63 and 3.56; 4.58 and 4.41; 3.16 and 4.39; 3.50 and 4.20; 3.64 and 4.37 | 5.32 and 5.16; 5.08 and 4.82; 4.31 and 3.84; 5.04 and 4.64; 4.69 and 4.92; 5.42 and 5.73 |

The draft grows 5.0 times and the microservices view 4.8 times, so linear code sits just under 5 there.
Every monolith ratio is under 5.
In microservices, all three runs at `a43937b` are under 5, but three of six runs at `5f26be9` miss by up to 0.73; the code between the two differs only in one extracted helper and two removed default parameters.
A CPU profile of 50x microservices shows no index rebuilds and no remaining scan in a loop; each `Map` lookup costs about twice as much at 50x as at 10x, which reads as memory effects at the larger size.
The miss is reported as noise under owner decision Q5, and the target stays.
Amended 2026-12-22 (#225): the target is now at most 1.1 times the model's growth, 5.5 here, since linear code alone sits at 5.0; the first appendix holds the new baseline.
The array work of one `project` (the count in `test/scaling.test.js`) now grows under 6 times in both topologies, against 21.0 and 23.2 before.
Budget-block numbers: CC is counted per function with nested callbacks as their own functions, and branch coverage is over the function's lines from `node --test --experimental-test-coverage --test-reporter=lcov`.
