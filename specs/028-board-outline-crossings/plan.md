# Implementation Plan: Bring the event model board back within its P0 budget on models with many boundaries

**Branch**: `perf/board-outline-crossings-127` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

## Summary

Three byte-identical changes remove the three superlinear costs the spec measured.
Routing (`bracketExcess`, `outlineCrossings` in `lib/diagram/geometry.js`) counts crossings only for brackets whose outline the route can reach horizontally, with each bracket's rectangle computed once and a crossing count that allocates nothing per segment.
Label placement (`placeLabels`, `blockers`, `placeText` in `lib/diagram/geometry.js`) indexes its obstacles by 64 px vertical bands, and `blockers` reads only the obstacles in a label's bands, in today's order.
Board layout (`grid()` in `lib/diagram/board.js`) keeps taken cells as one array per lane, so `g.insert` splices one slot per lane instead of re-keying every taken cell through string split and sort.
Changed functions get updated budget blocks, `PERFORMANCE-STANDARDS.md` is re-measured as FR-006 lists, `specs/027-deployment-speed/spec.md` SC-003 gains its result line, and the bundle is rebuilt.
A one-off comparison script, kept out of the repository, proves byte identity (FR-003); its summary goes in the PR.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test` (with `test/board-crossings.test.js` unchanged); the one-off comparison script of FR-003; `node scripts/bench.js`.
**Target Platform**: Node CLI and the browser bundle `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: SC-001: `board ms` and `loop ms` under 250 on the `50x`, `50x+@link` and `50x+@board` rows in three of three runs; SC-002: 50x `deploy ms` at most 10 times 10x; SC-003: 10x loop under 50, 1x under 5.
**Constraints**: byte-identical output for every input, kind, format, theme and option of FR-003; `lib/` stays pure; bundle at most +300 bytes gzip against main's 49,248 (exact `zlib.gzipSync` bytes); docs one sentence per line, no em dashes; no change to `scripts/bench.js`.
**Scale/Scope**: four functions in `geometry.js`, one in `board.js`, their budget blocks, `PERFORMANCE-STANDARDS.md`, one line in spec 027, the rebuilt bundle.

## Before numbers (main)

Measured 2026-12-16 on an AMD Ryzen 9 7945HX, WSL2, Node v22.23.3, `node scripts/bench.js` on main's `lib/` (this branch has no code change yet), three runs back to back, ranges given.
The machine was shared with other work in those minutes.

| scale | bytes | parse ms | check ms | board ms | loop ms | deploy ms |
|---|---|---|---|---|---|---|
| 1x | 2,646 | 0.62 to 0.77 | 0.49 to 0.58 | 1.91 to 2.02 | 1.36 to 1.48 | 1.43 to 1.87 |
| 10x | 26,019 | 1.77 to 1.85 | 1.78 to 1.90 | 31.98 to 32.40 | 28.62 to 29.47 | 10.40 to 10.54 |
| 50x | 132,419 | 6.88 to 7.96 | 8.93 to 9.44 | 1,216 to 1,247 | 1,202 to 1,244 | 118 to 120 |
| 50x+@link | 132,501 | 5.04 to 6.40 | 12.49 to 13.37 | 1,174 to 1,308 | 1,187 to 1,297 | 112 to 122 |
| 50x+@board | 132,501 | 5.58 to 6.39 | 86.99 to 92.27 | 1,226 to 1,329 | 1,200 to 1,327 | 122 to 139 |
| 50x-shared | 131,177 | 4.58 to 6.67 | 6.54 to 8.48 | 140 to 162 | 133 to 145 | 242 to 261 |

`site/eventline.js` on main: 158,347 bytes raw, 49,248 bytes gzip.
The 50x/10x `deploy ms` ratio on main is 11.2 to 11.5 (SC-002 target: at most 10).

### Trial of this plan (scratch copy, reverted)

Same machine and minutes, three runs of the same bench on a scratch copy with all three changes:

| scale | board ms | loop ms | deploy ms |
|---|---|---|---|
| 1x | 1.68 to 1.78 | 1.70 to 1.85 | 1.13 to 1.30 |
| 10x | 15.6 to 18.1 | 12.9 to 15.1 | 6.1 to 7.2 |
| 50x | 185 to 208 | 183 to 205 | 45 to 53 |
| 50x+@link | 185 to 217 | 177 to 204 | 40 to 45 |
| 50x+@board | 180 to 192 | 179 to 186 | 43 to 49 |
| 50x-shared | 47 to 51 | 56 to 60 | 165 to 184 |

Every row of SC-001 passed in three of three runs, with 13 to 30% headroom; the 50x/10x deploy ratio was 6.4 to 7.3 (SC-002).
The trial's boards and system diagram SVGs for every example and for the 10x, 50x and `50x-shared` models were byte for byte the same as main's (a partial check; the full FR-003 comparison runs at implementation).
The trial bundle was 159,005 bytes raw, 49,492 bytes gzip: +244 bytes, inside the 300-byte exception; the implementation aims for less.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | changes are in `lib/diagram/geometry.js` and `board.js`, with no file or network access | pass |
| II. The Model Is the Only Source of Truth | no diagram content change; byte identity proven by FR-003 | pass |
| III. One Implementation, Browser and CLI | one implementation; the bundle is rebuilt from it | pass |
| IV. Performance Is Part of Correctness | bench before and after in the PR; the remaining superlinear step noted in the audit with #133 | pass |
| V. Rules and Docs Are Generated | no rule or generated doc change | pass |
| VI. Verified Changes | `npm test`, comparison script, site build | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/028-board-outline-crossings/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
lib/diagram/geometry.js     # gridOf: rect per bracket; outlineCrossings: no allocation; bracketExcess: x-reach filter;
                            # placeLabels and placeText: banded obstacles; blockers: reads bands; budget blocks
lib/diagram/board.js        # grid(): taken cells as one array per lane; insert splices; budget block
PERFORMANCE-STANDARDS.md    # board, edit loop, deployment and bundle rows; note on the board share of deploy ms
specs/027-deployment-speed/spec.md  # SC-003 result line (FR-008)
site/eventline.js           # rebuilt
```

Not committed: the comparison script and its recording hook (FR-003), kept in the scratch area; its summary goes in the PR body.

**Structure Decision**: each fix stays in the function that owns the cost; no new module.
The obstacle index is a small helper beside `blockers` in `geometry.js`, because `placeLabels` and `placeText` both add to it.

## Complexity Tracking

None.
