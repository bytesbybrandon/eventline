# archline performance standards

> An architect edits and sees the architecture change in the same keystroke, at the model sizes people really write.

archline runs in the browser on every edit and in the CLI, so the projection from facts to diagram is the hot path.
Stack: plain ES modules on Node 22 or later and in the browser; no server, database or cache; storage is the browser's `localStorage`, files and share links.
Architecture: a decider over a document of facts, and `project(doc)` folds the baseline, the imported eventline draft and every recorded requirement into the view on each change.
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

## Complexity budget

### Algorithmic

| Allowed | Complexity |
|---|---|
| Lookup of a node, edge, owner or event by key through a `Map` built once per projection | O(1) |
| One pass over the draft's commands, policies, read models or events | O(n) |
| Re-projecting the whole document on a change | O(model + requirements), as long as each step is linear |

| Forbidden on P0 and P1 paths | Why |
|---|---|
| `g.nodes.find` or `g.edges.some` inside a loop over nodes or edges | quadratic in diagram size; the cause of today's superlinear growth (see the appendix) |
| A filter over all edges per node, per store or per requirement | multiplies with diagram size |
| `structuredClone` of the graph per step without need | copies the whole diagram per requirement |
| Re-parsing the `.arch` text more than once per change | the parser is linear, but repeated parses multiply |

### Change risk (CRAP)

CRAP(m) = comp(m)² × (1 − cov(m))³ + comp(m), with comp the cyclomatic complexity and cov the branch coverage.

| Tier | Folders | Max CC | Min branch coverage | Max CRAP |
|---|---|---|---|---|
| P0 | `src/domain/` (decider, graph, projection, requirements, `.arch`) | 8 | 90% | 10 |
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
[ ] What is n (nodes, edges, commands, events, requirements), and what is the Big-O in it?
[ ] Is every repeated lookup a Map built once per projection?
[ ] Can each function stay at CC <= 8 on P0, with a test for every branch?
```

## After writing code

```
[ ] node scripts/bench.js before and after; both tables in the PR when a P0 path changed
[ ] The 10x edit loop is under 50 ms, and 50x is under 5 times 10x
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
 * - Complexity: O(N + E + R·(N + E)) where N, E = nodes and edges, R = requirements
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
- Each round times 10x then 50x back to back, median of 15 runs each, with 10x calls in batches of 5 so both sides take about as long per sample.
- Timings are not asserted in `npm test`, because shared CI runners make them flaky; the bench runs before and after P0 changes, and the PR carries both tables.

## Code review red flags

1. CRAP above 30 anywhere, or above 10 on a P0 function.
2. `find`, `some` or `filter` over `g.nodes` or `g.edges` inside a loop over nodes, edges, stores or requirements.
3. A new requirement rule or ownership step that walks the whole graph per element.
4. A P0 change without before and after bench tables.
5. A missing or stale budget block on a P0 function.

## Audit

| Component | Tier | Last audit | Status |
|---|---|---|---|
| Edit loop (decide, evolve, project, metrics) | P0 | 2026-12-22 | meets; near-linear from 10x to 50x since spec 005 (see appendix) |
| Import (parse, translate, project) | P1 | 2026-12-22 | meets |
| Open document or share link | P1 | 2026-12-22 | meets; under 10 ms at 50x since spec 005 |
| Budget blocks on domain functions | P0 | 2026-12-22 | on every function spec 005 touched; over target, CC before and after spec 005: `applyDraft` 40 to 43 (CRAP 45.3), `ownership` 18 to 18, `placeServices` 11 to 14, `scaleApi` 13 to 13, slow-read rule 15 to 9 plus 17 in its per-store body; under 90% branches: `addNode` 71%, `publish` 75%, traffic-burst rule 83%, `placeServices` 86%, `applyDraft` 89% |
| CC, coverage and CRAP measured | all | 2026-12-22 | `npm run measure`: 410 functions, 65 over their tier's limits, highest CC 51 (`translateEventlineModel`); over CRAP 30 and allowed: `defineModule` 81.2, the policy callback in `translateEventlineModel` 76.1, `metrics` 56, `translateEventlineModel` 55.6, `tokenize` 30.4, `shape` 30.4 and `decide` 30.0 (CC 30, so one untested branch puts it just over; #249), `applyDraft` 46.8 (#244) |

## Appendix: benchmark, 2026-12-22

`node scripts/bench.js` on the owner's Windows machine, median of 15 runs, with five requirements recorded.

| Size | Topology | Nodes | Edges | Parse | Import | Project | Edit loop | Open |
|---|---|---|---|---|---|---|---|---|
| 1x, 2.8 kB | monolith | 21 | 32 | 0.4 ms | 0.5 ms | 0.6 ms | 0.8 ms | 0.8 ms |
| 1x, 2.8 kB | microservices | 38 | 62 | 0.3 ms | 0.3 ms | 1.1 ms | 1.2 ms | 1.0 ms |
| 10x, 26 kB | monolith | 93 | 140 | 2.2 ms | 3.1 ms | 4.3 ms | 4.2 ms | 4.1 ms |
| 10x, 26 kB | microservices | 263 | 476 | 2.1 ms | 2.4 ms | 10.5 ms | 13.9 ms | 10.4 ms |
| 50x, 136 kB | monolith | 413 | 620 | 10.9 ms | 13.6 ms | 38.7 ms | 41.6 ms | 39.4 ms |
| 50x, 136 kB | microservices | 1263 | 2316 | 9.3 ms | 12.0 ms | 130.4 ms | 158.0 ms | 118.5 ms |

From 10x to 50x the model grows 5 times but projection grows 9 times (monolith) and 12 times (microservices): quadratic lookups in `addNode`, `addEdge` and the requirement rules.
Every target is met today, but the growth breaks the near-linear rule; the mitigation is tracked as an issue.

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
The array work of one `project` (the count in `test/scaling.test.js`) now grows under 6 times in both topologies, against 21.0 and 23.2 before.
Budget-block numbers: CC is counted per function with nested callbacks as their own functions, and branch coverage is over the function's lines from `node --test --experimental-test-coverage --test-reporter=lcov`.
