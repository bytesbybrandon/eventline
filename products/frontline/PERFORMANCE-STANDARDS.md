# frontline performance standards

> A designer edits the model and sees the screens and the gaps change before they look up, at the model sizes people really write.

frontline runs in the CLI and, through spec 075, in the browser app after each pause in typing, so one engine run is the hot path.
Stack: plain ES modules on Node 22 or later and in the browser; no server, database or cache.
Architecture: `frontline(text, { parse, check })` parses the text, runs eventline's `check` once with the front extension, and builds the screens, the coverage items, the report and the wireframe HTML from that one pass.
Domain: a developer tool, so the internal-tools tiers apply, with archline's tighter P0 because the app reruns the engine on every pause in typing.

## Performance tiers

| Tier | Budget | Operations here |
|---|---|---|
| **P0 Interactive** | < 50 ms at the 10x model | one engine run, `frontline()`, which includes the report and the wireframe |
| **P1 Responsive** | < 300 ms | one CLI command end to end, Node start included; `--version` < 50 ms, checked in CI |
| **P2 Background** | < 2 s | the whole bench |
| **P3 Batch** | < 5 min | `npm test`, a CI run |

### Budgets

Sizes are renamed copies of `test/fixtures/twitter-ui.dsl`, the largest fixture, made by `scripts/bench.js`.
Each measured value is the median of three runs of `node scripts/bench.js` after the indexed lookups of the scaling fix (2026-12-25), each run a median of 15 samples.
Each budget is about three times today's value, rounded up, so ordinary changes fit and a new scan in a loop does not.

| Operation | 1x (3.9 kB) | 10x (37.5 kB) | 50x (192.6 kB) |
|---|---|---|---|
| Engine run, `frontline()` | < 5 ms (1.52 ms) | < 30 ms (7.18 ms) | < 150 ms (26.56 ms) |
| Report, `reportText()` | < 1 ms (0.005 ms) | < 1 ms (0.026 ms) | < 1 ms (0.133 ms) |
| Wireframe, `wireframeHtml()` | < 1 ms (0.06 ms) | < 2 ms (0.54 ms) | < 10 ms (3.53 ms) |
| Flows, `flowsOf()`, one flow at each 1x | < 1 ms (0.015 ms) | < 1 ms (0.137 ms) | < 2 ms (0.536 ms) |
| Design page, `drawPage()` | < 1 ms (0.251 ms) | < 15 ms (4.87 ms) | < 280 ms (91.4 ms) |

`flowsOf()` and `drawPage()` are not part of the engine run: `frontline-axi play` and `frontline-axi design` call them on the engine's result.

The engine run must stay close to linear in model size.
Near-linear means the 50x over 10x time ratio is at most 1.1 times the model's own growth, counted in screens, which grow 5.0 times, so the target is at most 5.5 times.
The engine run passes, at 5.04 to 5.08 times, and the report passes, at 4.92 to 5.21 times.
The flows miss it narrowly, at 5.66 to 5.68 times over three runs, with no scan in a loop: the time for each copy of the model rises by about a third from 10x to 200x, as the indexes outgrow the processor's cache, where a scan would multiply it by 20.
The wireframe misses, at 6.67 to 7.13 times, as a memory effect of building a large page and not a loop in frontline; the target stays (see the audit).
The design page misses, at 17.65 to 18.42 times, because each screen links to every screen the same person uses, and at 50x one person uses all 150: those links are 1.9 of the page's 2.6 MB, and the rest of the page grows 4.8 times.

## Complexity budget

### Algorithmic

| Allowed | Complexity |
|---|---|
| Lookup of a screen, read model, command or event by name through a `Map` built once per run | O(1) |
| One pass over the model's commands, read models, policies or findings | O(n) |
| One `check` per run, shared by the screens, the coverage and the report | O(model) |

| Forbidden in `src/` | Why |
|---|---|
| `find`, `some` or `filter` over the model's commands, read models or screens inside a loop over them | quadratic in model size |
| A second `parse` or `check` of the same text in one run | each is the largest part of the run |
| Searching the model text for a name per element without an index of lines | multiplies text size by elements |

### Change risk (CRAP)

CRAP(m) = comp(m)² × (1 − cov(m))³ + comp(m), with comp the cyclomatic complexity and cov the branch coverage.

| Tier | Folders | Max CC | Min branch coverage | Max CRAP |
|---|---|---|---|---|
| P1 | `src/`, `bin/` | 12 | 80% | 15 |
| P2 | `scripts/` | 15 | 70% | 25 |

`src/` holds the P0 engine run but keeps the P1 code limits that spec 070 set; it is measured today at highest CC 9 and highest CRAP 10.4 (`noScreen`), so the P0 limits of CC 8 and CRAP 10 would fail.
Moving `src/` to P0 is a follow-up once those functions are split.
`npm run measure` runs the repository's `scripts/measure.js` with `--max-cc 12 --max-crap tier` and the paths and tiers in the `measure` field of `package.json`; CI runs it on every pull request, and there is no allow list.

## Before writing code

```
[ ] Is this on the engine run (P0 timing)?
[ ] What is n (screens, read models, commands, findings, text lines), and what is the Big-O in it?
[ ] Is every repeated lookup a Map built once per run?
[ ] Does the change keep one parse and one check per run?
```

## After writing code

```
[ ] node scripts/bench.js before and after; both tables in the PR when src/ changed
[ ] Every budget in the table above is met
[ ] The engine and wireframe ratios do not grow; a change that fixes them says so
[ ] Budget block updated on every changed exported function
```

## Annotations

A new or changed exported function in `src/` carries a budget block in eventline's form, with its own measured numbers:

```js
/**
 * # Performance & Risk Budget
 * - Tier: P0 (engine run < 50 ms at 10x)
 * - Complexity: O(C + R + S) where C, R, S = commands, read models and screens
 * - Cyclomatic Complexity (CC): 6 measured; target <= 12
 * - Branch Coverage: 92% measured; target >= 80%
 * - CRAP Score: 6.0 measured; threshold <= 15
 * - Caching: none
 */
```

## Patterns

### Good: index once, look up many times

```js
const byName = new Map(model.readModels.map((r) => [r.name, r]));
for (const s of screens) for (const part of s.parts) show(byName.get(part.readModel));
```

### Bad: search inside a loop

```js
// O(S · R): every screen part scans every read model
for (const s of screens) for (const part of s.parts) show(model.readModels.find((r) => r.name === part.readModel));
```

## Testing

- `scripts/bench.js` prints the engine run, the report, the wireframe, the flows and the design page at 1x, 10x, 25x and 50x, then the 50x over 10x ratio of each as the median of 15 rounds with its interquartile range, and PASS or MISS.
- Each round times 10x then 50x back to back, with 10x in batches five times larger, so drift in machine speed hits both sides alike.
- Each sample is a batch of calls that takes about 2 ms, so fast calls are not timed at the clock's resolution.
- `test/bench.test.js` checks the sizes, the timer and the verdict in `npm test`; timings are not asserted there, because shared CI runners make them flaky.

## Code review red flags

1. CRAP above 15 or CC above 12 in `src/` or `bin/`.
2. `find`, `some` or `filter` over model elements inside a loop over model elements.
3. A second `parse` or `check` in one run.
4. A `src/` change without before and after bench tables.

## Audit

| Component | Tier | Last audit | Status |
|---|---|---|---|
| Engine run | P0 | 2026-12-25 | meets; near-linear at 5.04 to 5.08 times against 5.5, where it was 7.99 to 8.10 times before `actorOf` and `readersOf` used indexes built once per model and `fromLine` split the text once (see the appendix) |
| Wireframe | P0 | 2026-12-25 | meets the time budgets; misses near-linear at 6.67 to 7.13 times, a memory effect at size (see the appendix) |
| Report | P0 | 2026-12-25 | meets |
| CC, coverage and CRAP measured | all | 2026-12-25 | `npm run measure`: 427 functions, `scripts/` included, highest CC 12, highest CRAP 12 (`stopOf`), 22 below their tier's branch coverage, none over the CRAP limit that fails CI |

## Appendix: scaling fix, before and after, 2026-12-25

A CPU profile at 50x showed three scans run once per element: `actorOf` searched every actor for each command, `readersOf` searched every policy for each read model, and `fromLine` split the whole text for each policy and read model pair.
The front extension runs them all, which is why `check` with it grew about 8 times where `check` alone grew about 4 times.
They now look names up through indexes built once per read-only model, and the text is split once; the goldens are byte-identical.
`node scripts/bench.js` three times before and three times after, in one session; each cell is the median of the three runs.

| Size | Screens | Engine run before | Engine run after | Report after | Wireframe after |
|---|---|---|---|---|---|
| 1x, 3.9 kB | 3 | 1.47 ms | 1.52 ms | 0.005 ms | 0.06 ms |
| 10x, 37.5 kB | 30 | 8.18 ms | 7.18 ms | 0.026 ms | 0.54 ms |
| 25x, 95.7 kB | 75 | 20.12 ms | 13.77 ms | 0.066 ms | 1.51 ms |
| 50x, 192.6 kB | 150 | 48.65 ms | 26.56 ms | 0.133 ms | 3.53 ms |

| Ratio, 50x over 10x, median of 15 rounds | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| Engine run before | 8.05 MISS | 8.10 MISS | 7.99 MISS |
| Engine run after | 5.06 PASS | 5.04 PASS | 5.08 PASS |
| Wireframe before | 6.86 MISS | 6.54 MISS | 6.78 MISS |
| Wireframe after | 7.13 MISS | 6.67 MISS | 6.77 MISS |

The wireframe has no scan in a loop: the page grows 5.03 times in bytes, from 153 kB to 768 kB, and each part of it is one map over its elements.
Its excess over linear growth stays flat as the model doubles, 0.96 from 5x to 10x, 1.17 from 10x to 25x, 1.24 from 25x to 50x and 1.13 from 50x to 100x, where a quadratic term would grow with each step.
A plain map and join over the model's lines alone grows 6.5 times while escaping those lines alone grows 5.2 times, and a larger young generation changes nothing, so the cost per byte of building a string of several hundred kB is the cause.
The target stays, as archline's did for spec 005, and the wireframe at 50x takes about a third of its budget.
