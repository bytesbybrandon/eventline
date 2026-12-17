# Implementation Plan: Worker declarations

**Branch**: `feat/worker-declarations-155` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

## Summary

A `parseWorker(sc, model)` in `products/eventline/lib/parser.js`, reached through a new `FORMS` entry after `service`, reads `worker Name [{ ... }] [@annotations]` into `model.workers`, and a `Map` on the scanner (like `sc.declared` for events) makes a repeat declaration a parse error (FR-001 to FR-003).
`parseStatement` sets `context` on workers as on the other members, and `Model.toJSON()` adds `workers` after `services` only when one is declared (FR-004).
`worker` joins `KEYWORDS` with `after: [ \t]+(?!from\s*\[)[A-Za-z_]` (FR-005).
Two core rules (`worker-kind-conflict`, `worker-unused`) go in a `workerIssues(model)` beside `serviceIssues` in `lib/rules/core.js`, and `worker-undeclared` goes in `lib/rules/profile.js`'s `eventmodelingIssues` (FR-006 to FR-008).
`lib/rules/index.js` adds workers to `statements()` and to the `@accept` marks, and `acceptIssues` checks a worker's `@accept` without joining `carriers()` (FR-009).
`actors` prints a `workers` table, and under `-f json` an `{actors, workers}` object, only when a worker is declared (FR-011).
The board places a `pol:<name>` box for each declared worker no policy runs after everything else, and `pruneBoard` drops it with unused read models (FR-012).
Docs, the generated rules page and the rebuilt site follow (FR-010, FR-013, FR-015).

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test` from the repository root; a new `products/eventline/test/workers.test.js` for every spec scenario; `test/keywords.test.js` covers the new keyword from `KEYWORDS`; the catalogue example tests in `test/rules.test.js` check the new examples.
**Target Platform**: Node CLI and the browser bundle `site/eventline.js` (parser, rules and board are bundled).
**Project Type**: library plus CLI plus static site, in the npm workspace at `products/eventline`.
**Performance Goals**: P0 (parse, check and board under 50 ms at 30 kB); every new pass is linear in workers, actors, services and policy rules.
**Constraints**: `lib/` stays pure; the bundle stays under 60,000 bytes gzip (56,004 today, so about 4 KB of headroom shared with #154); docs one sentence per line, no em dashes.
**Scale/Scope**: one parser form, one model field, three rules, one CLI table, one board pass, six docs plus the generated rules page, one test file, two regenerated goldens, the rebuilt bundle.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | parser, model, rules and board read only text and the parsed model; only `lib/commands/actors.js` prints | pass |
| II. Model is the source of truth | a declared worker is drawn because the model states it; nothing is drawn for an undeclared one that was not drawn before | pass |
| III. One implementation | the same parser, rules and board run in the CLI, the playground and the app; the site is rebuilt | pass |
| IV. Performance | linear passes; bench before and after on a quiet machine; bundle size measured | pass |
| V. Generated docs | three catalogue entries, `docs/RULES.md` regenerated | pass |
| VI. Verified changes | tests first, site build, bench, CI | pass |

After design: unchanged.

## Baseline (before)

`node scripts/bench.js` on origin/main (bf1437a), this machine in a quiet slot, median of three runs per cell:

```text
scale      bytes    parse ms  check ms  board ms  loop ms   deploy ms
1x         2646     0.61      0.54      2.24      2.19      1.22
10x        26019    1.94      1.93      16.52     13.78     7.61
50x        132419   8.06      9.85      142.87    136.78    50.11
50x+@link  132501   5.30      14.15     151.38    142.34    50.82
50x+@board 132501   5.57      19.96     146.17    138.21    52.18
50x-shared 131177   6.29      7.33      61.75     68.40     192.84
site/eventline.js: 180.5 kB raw, 56.0 kB gzip
```

`zlib.gzipSync` of the whole `site/eventline.js` on origin/main (bf1437a): 56,004 bytes.

## After

`node scripts/bench.js` alternating origin/main after #154 (5dbb402) and this branch, three pairs in one quiet window, median of three runs per cell.

origin/main (5dbb402):

```text
scale      bytes    parse ms  check ms  board ms  loop ms   deploy ms
1x         2646     0.59      0.49      1.97      1.86      1.13
10x        26019    1.74      1.95      15.32     13.10     7.48
50x        132419   7.27      9.12      143.99    132.52    51.93
50x+@link  132501   5.89      15.08     153.47    141.41    51.81
50x+@board 132501   5.54      20.35     139.16    137.11    48.25
50x-shared 131177   6.20      7.28      52.56     64.15     188.15
site/eventline.js: 185.8 kB raw, 57.6 kB gzip
```

This branch:

```text
scale      bytes    parse ms  check ms  board ms  loop ms   deploy ms
1x         2646     0.59      0.48      1.83      1.90      1.19
10x        26019    1.70      1.85      15.44     13.83     6.74
50x        132419   6.83      8.66      136.75    133.96    50.98
50x+@link  132501   5.07      13.72     139.67    136.12    47.47
50x+@board 132501   5.97      17.98     148.98    135.50    45.93
50x-shared 131177   5.07      7.43      57.41     64.05     186.60
site/eventline.js: 190.3 kB raw, 58.8 kB gzip
```

Every cell is within run-to-run noise of main. `zlib.gzipSync` of the whole `site/eventline.js`: 58,773 bytes (main after #154: 57,636).

## Project Structure

### Documentation (this feature)

```text
specs/044-worker-declarations/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
products/eventline/lib/parser.js          # parseWorker, FORMS entry, sc.workers map, "Unexpected" message lists worker
products/eventline/lib/model.js           # this.workers = []; toJSON adds workers only when declared
products/eventline/lib/keywords.js        # worker keyword entry
products/eventline/lib/rules/core.js      # workerIssues: worker-kind-conflict, worker-unused
products/eventline/lib/rules/profile.js   # workerUndeclared in eventmodelingIssues; acceptIssues also reads workers
products/eventline/lib/rules/index.js     # statements() adds workers; accepted() marks read workers
products/eventline/lib/rules/catalogue.js # three entries with bad and good examples
products/eventline/lib/commands/actors.js # workers table; {actors, workers} under -f json
products/eventline/lib/diagram/board.js   # placeUnusedWorkers after placeRepeats; pruneBoard drops them
products/eventline/docs/LANGUAGE.md       # statement, grammar, keyword table, Notes and annotations, Accepting a finding
products/eventline/docs/ACTORS.md         # Services: worker X or service X { kind: worker }
products/eventline/docs/RULES.md          # regenerated by node scripts/build-rules-doc.js
products/eventline/EVENTLINE-AXI.md       # actors output with workers
products/eventline/test/workers.test.js   # every spec scenario
products/eventline/test/fixtures/guarantee/parse-errors.json  # the two "Unexpected" goldens, regenerated on purpose
products/eventline/site/eventline.js      # rebuilt by node scripts/build-site.js (and the other generated site files it writes)
```

**Structure Decision**: workers follow the actor and service path (parse in `parser.js`, list in `Model`, check beside `serviceIssues`), and the board reuses the processor box shape of `placeProcessor`, so no new module or entry point is needed.
`parseWorker` does not share a helper with `parseActor` and `parseService`, because #154 changes those two; sharing would turn a text merge into a logic conflict.
No `contracts/` folder: the finding shape is unchanged, and the new messages, JSON fields and table columns are fixed by [spec.md](./spec.md).

## Merge order with #154

- Either feature can merge first; the second rebases onto main.
- Shared files: `lib/parser.js`, `lib/rules/catalogue.js`, `lib/rules/index.js`, `docs/LANGUAGE.md`, `docs/RULES.md` and `site/eventline.js`; the rebase is a text merge, then `build-rules-doc.js`, `build-site.js` and the gzip check rerun.
- If #154 merges first, `parseWorker` calls #154's `idFrom(annotations, line)` and the worker joins #154's id element list (`worker <name>`, plural `workers`), as agreed with the #154 lane.
- If this merges first, #154 does both.

## Complexity Tracking

None.
