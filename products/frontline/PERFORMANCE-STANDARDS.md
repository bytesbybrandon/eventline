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
Each measured value is the median of three runs of `node scripts/bench.js` on commit `015e2c4` (main), each run a median of 15 samples.
Each budget is about three times today's value, rounded up, so ordinary changes fit and a new scan in a loop does not.

| Operation | 1x (3.9 kB) | 10x (37.5 kB) | 50x (192.6 kB) |
|---|---|---|---|
| Engine run, `frontline()` | < 5 ms (1.66 ms) | < 30 ms (8.88 ms) | < 150 ms (51.05 ms) |
| Report, `reportText()` | < 1 ms (0.005 ms) | < 1 ms (0.028 ms) | < 1 ms (0.142 ms) |
| Wireframe, `wireframeHtml()` | < 1 ms (0.07 ms) | < 2 ms (0.51 ms) | < 10 ms (3.54 ms) |

The engine run must stay close to linear in model size.
Near-linear means the 50x over 10x time ratio is at most 1.1 times the model's own growth, counted in screens, which grow 5.0 times, so the target is at most 5.5 times.
Today the engine run misses it, at 5.56 to 5.87 times, and the wireframe misses it, at 6.53 to 6.97 times; the report passes, at 4.89 to 5.46 times (see the audit).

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

- `scripts/bench.js` prints the engine run, the report and the wireframe at 1x, 10x, 25x and 50x, then the 50x over 10x ratio of each with PASS or MISS.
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
| Engine run | P0 | 2026-12-25 | meets the time budgets; misses near-linear at 5.56 to 5.87 times against 5.5; `check` with the front extension grows about 8 times from 10x to 50x where `check` alone grows about 4 times, so the front extension is the first place to look |
| Wireframe | P0 | 2026-12-25 | meets the time budgets; misses near-linear at 6.53 to 6.97 times |
| Report | P0 | 2026-12-25 | meets |
| CC, coverage and CRAP measured | all | 2026-12-25 | `npm run measure`: 263 functions, `scripts/` included, highest CC 9, highest CRAP 10.4 (`noScreen`), 29 below their tier's branch coverage, none over the CRAP limit that fails CI |
