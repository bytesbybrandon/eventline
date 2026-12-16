# Implementation Plan: Stop the route search of board arrows that cannot keep the bracket rule

**Branch**: `fix/board-bracket-arrows-133` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

## Summary

The router in `lib/diagram/geometry.js` gains one small function, `excessFloor(grid, a, b)`, which returns 2 when an arrow has a walling pair of brackets and 0 otherwise.
`routeEdges` calls it once per arrow, only after the arrow's first try breaks the rule, and stops that arrow's search at the first route whose excess equals the floor.
That first route is the one that wins today, so every board stays byte for byte the same, and the 49 arrows per 50x model stop after one try instead of 704.
`test/board-crossings.test.js` gains the 2x bench model, `docs/ARCHITECTURE.md` gains one sentence, the board and edit loop audit rows of `PERFORMANCE-STANDARDS.md` are re-measured, and the bundle is rebuilt.
The #127 comparison script, kept out of the repository, proves byte identity (FR-004); its summary goes in the PR.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test` (with the new 2x case in `test/board-crossings.test.js`); the #127 comparison script (FR-004); `node scripts/bench.js` plus a scratch timer for the boards with unused read models hidden (SC-001).
**Target Platform**: Node CLI and the browser bundle `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: SC-001: the 50x rows under 250 ms, and no row (1x to 50x, shown and hidden) slower than main's maximum of three runs by more than 5% or 0.5 ms; SC-002: route tries at 50x with unused read models shown at most 2,000 (main: 36,047).
**Constraints**: byte-identical output for every input, kind, format, theme and option of FR-004; `lib/` stays pure; docs one sentence per line, no em dashes; no change to `scripts/bench.js`; the bundle stays under the 60,000-byte gzip limit.
**Scale/Scope**: one new function and one changed function in `geometry.js`, one export, one test case, one docs sentence, two audit rows, the rebuilt bundle.

## Before numbers (main)

Measured 2026-12-16 on an AMD Ryzen 9 7945HX (12 logical cores visible), WSL2, Node v22.23.3, on main at 25cf8f5 (this branch has no code change yet); three runs of `node scripts/bench.js` back to back, ranges given, load average about 0.2 before the runs.

| scale | bytes | parse ms | check ms | board ms | loop ms | deploy ms |
|---|---|---|---|---|---|---|
| 1x | 2,646 | 0.58 to 0.67 | 0.45 to 0.51 | 1.57 to 1.98 | 1.58 to 1.82 | 1.21 to 1.35 |
| 10x | 26,019 | 1.60 to 1.71 | 1.54 to 1.77 | 14.71 to 16.99 | 12.80 to 14.26 | 6.24 to 6.80 |
| 50x | 132,419 | 5.95 to 8.20 | 7.05 to 9.73 | 172 to 193 | 170 to 185 | 42.2 to 45.6 |
| 50x+@link | 132,501 | 5.02 to 5.94 | 10.25 to 11.78 | 168 to 190 | 167 to 211 | 41.4 to 42.7 |
| 50x+@board | 132,501 | 4.47 to 6.10 | 14.32 to 18.39 | 173 to 185 | 172 to 184 | 38.5 to 43.8 |
| 50x-shared | 131,177 | 4.81 to 5.58 | 6.01 to 9.08 | 50.2 to 54.0 | 51.2 to 55.5 | 174 to 195 |

The bench draws the board with unused read models shown only.
A scratch timer (research R4) drew the same models with them hidden, `board ms` as the bench counts it (parse plus render), three renders per 50x row and five per smaller row, three runs interleaved with the trial below:

| scale, unused hidden | main board ms |
|---|---|
| 1x | 1.68 to 1.78 |
| 10x | 14.60 to 14.90 |
| 50x | 128 to 144 |
| 50x+@link | 121 to 128 |
| 50x+@board | 124 to 127 |
| 50x-shared | 50.5 to 56.3 |

`site/eventline.js` on main: 162,777 bytes raw, 50,607 bytes gzip (exact `zlib.gzipSync`).

### Trial of this plan (scratch copy, not committed)

The same machine and minutes, the plan's `excessFloor` and `routeEdges` change on a scratch copy of `lib/`:

| scale | board ms, shown | loop ms, shown | board ms, hidden |
|---|---|---|---|
| 1x | 1.56 to 1.69 | 1.50 to 1.59 | 1.81 to 1.83 |
| 10x | 13.97 to 15.15 | 11.49 to 12.75 | 14.68 to 16.26 |
| 50x | 123 to 135 | 118 to 131 | 128 to 138 |
| 50x+@link | 124 to 136 | 123 to 134 | 119 to 138 |
| 50x+@board | 108 to 128 | 120 to 124 | 120 to 136 |
| 50x-shared | 48.4 to 51.2 | 54.8 to 59.6 | 51.0 to 54.3 |

The shown 50x rows drop by about 30%, the 49 arrows per 50x model take one try each, and the board SVG of every bench model (1x, 2x, 3x, 10x, the three 50x rows, `50x-shared`), shown and hidden, hashed the same as main's (a partial check; the full FR-004 comparison runs at implementation).
The hidden rows overlap main's ranges: the floor is computed for 50 arrows on the hidden 50x board, about 0.2 ms in all (`excessFloor` over all 1,000 arrows there takes 2.2 ms).
The hidden 50x rows vary by about 15% between runs on this machine, more than SC-001's 5% tolerance, so the implementation measures them with more renders per run (research R4).

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | the change is in `lib/diagram/geometry.js`, with no file or network access | pass |
| II. The Model Is the Only Source of Truth | no diagram content change; byte identity proven by FR-004 | pass |
| III. One Implementation, Browser and CLI | one implementation; the bundle is rebuilt from it | pass |
| IV. Performance Is Part of Correctness | bench before and after in the PR; the floor's cost bounded and stated in its budget block; audit rows updated | pass |
| V. Rules and Docs Are Generated | no rule or generated doc change | pass |
| VI. Verified Changes | `npm test` with a new case, the comparison script, the site build | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/032-board-bracket-arrows/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

No `contracts/`: nothing the project exposes changes; `excessFloor` is exported from `lib/diagram/geometry.js` for the test only, beside `outlineCrossings` and `inBracket`, and is not part of `lib/index.js`.

### Source Code (repository root)

```text
lib/diagram/geometry.js      # excessFloor (new, with its proof and budget block); routeEdges stops at the floor; export
test/board-crossings.test.js # the 2x bench model: one rule-breaking arrow, excess 2, floor 2
docs/ARCHITECTURE.md         # one sentence in the boardGeometry bullet
PERFORMANCE-STANDARDS.md     # board and edit loop audit rows re-measured; the #133 note updated
site/eventline.js            # rebuilt
```

Not committed: the comparison script, its recording hook, the hidden-row timer and the route-try counter, kept in the scratch area; their summaries go in the PR body.

**Structure Decision**: the floor is a small function beside `bracketExcess`, the other scorer of routes, and `routeEdges` only calls it; no new module.

## Complexity Tracking

None.
