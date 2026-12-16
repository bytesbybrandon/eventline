# Implementation Plan: Make the deployment diagram scale linearly with model size

**Branch**: `feat/deployment-speed-120` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

## Summary

`layoutLayered` in `lib/diagram/svg.js` computes each distinct box id's barycenter once into a `Map` before each layer sort, and the comparator reads the map instead of calling `bary` per comparison.
`layoutLayered` gains a Performance & Risk Budget block and `renderGraph`'s block is updated.
`scripts/bench.js` renames boundary names per copy, prints a `deploy ms` column, adds a `50x-shared` row and accepts `--write <file>`.
`PERFORMANCE-STANDARDS.md` is re-measured as FR-007 lists.
A one-off comparison script, kept out of the repository, proves byte-identity (FR-002) and its summary goes in the PR.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test`; the one-off comparison script of FR-002; `node scripts/bench.js` and the P1 CLI timing.
**Target Platform**: Node CLI and the browser bundle `site/eventline.js`.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: SC-001 to SC-003: CLI under 0.300 s at 50x, `50x-shared` deploy under 400 ms, 50x/10x deploy ratio at most 10.
**Constraints**: byte-identical SVG for every kind drawn through `layoutLayered`; `lib/` stays pure; bundle at most +100 bytes gzip (main is 59,405 bytes, 595 under the 60,000 limit); docs one sentence per line, no em dashes.
**Scale/Scope**: one function body in `svg.js`, two budget blocks, `scripts/bench.js`, `PERFORMANCE-STANDARDS.md`, the rebuilt bundle.

## Before numbers (main's `lib/` with the new bench)

Measured 2026-12-14 on an AMD Ryzen 9 7945HX (12 cores visible), WSL2, Node v22.23.3, with a scratch copy of the FR-004 and FR-005 bench run against main's `lib/`; three runs, ranges given.

| scale | bytes | parse ms | check ms | board ms | loop ms | deploy ms |
|---|---|---|---|---|---|---|
| 1x | 2,646 | 0.59 to 0.63 | 0.44 to 0.49 | 1.72 to 1.79 | 1.27 to 1.33 | 1.37 to 1.60 |
| 10x | 26,019 | 1.50 to 1.78 | 1.63 to 1.77 | 28.0 to 28.7 | 26.1 to 27.1 | 10.7 to 10.8 |
| 50x | 132,419 | 6.3 to 7.4 | 7.2 to 7.7 | 1,119 to 1,166 | 1,156 to 1,185 | 120 to 130 |
| 50x+@link | 132,501 | 5.3 to 7.7 | 10.7 to 13.3 | 1,128 to 1,225 | 1,107 to 1,176 | 117 to 123 |
| 50x+@board | 132,501 | 5.2 to 6.1 | 84 to 102 | 1,114 to 1,234 | 1,119 to 1,182 | 119 to 137 |
| 50x-shared | 131,177 | 4.9 to 7.0 | 6.3 to 7.6 | 124 to 140 | 129 to 151 | 1,622 to 1,750 |

Other measurements on main, three runs each: `eventline-axi diagram deployment` on the 50x model 0.20 to 0.22 s; `validate examples/twitter-pure.dsl` 0.03 s; `diagrams examples/twitter-pure.dsl` 0.05 s; `site/eventline.js` 214.0 kB raw, 59,405 bytes gzip.

**Finding that needs an owner decision (see research R6)**: on the new bench model the board, not the deployment diagram, becomes the slow step.
The 50x board takes 1,119 to 1,234 ms and the edit loop 1,107 to 1,185 ms, against a P0 budget of 250 ms; on the old model they were 124 to 151 ms.
The cause is `outlineCrossings` in `lib/diagram/geometry.js` (825 of 1,322 ms in a profile), which grows with the number of distinct boundary outlines: 3 on the old 50x model, 150 on the new one.

[NEEDS CLARIFICATION: The new bench exposes a P0 board failure (50x loop about 1,150 ms against 250 ms) outside this feature's scope. How should this PR handle it?
A (recommended): keep scope; record board and edit loop at 50x as "Fail, superlinear (`outlineCrossings`)" in the audit table, and file a follow-up issue with the profile; this PR stays pure deployment work.
B: fix `outlineCrossings` in this PR too; unknown size, touches board output, and widens the byte-identity proof to `eventmodel`.
C: time board, check and loop on the old bench model and only deployment on the new one; hides the failure, so not advised.]

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `svg.js` change has no file or network access; `--write` lives in `scripts/` | pass |
| II. The Model Is the Only Source of Truth | no diagram content change | pass |
| III. One Implementation, Browser and CLI | one `layoutLayered`; the bundle is rebuilt from it | pass |
| IV. Performance Is Part of Correctness | bench before and after in the PR; P0 board failure surfaced, not hidden | pass, with the open decision above |
| V. Rules and Docs Are Generated | no rule or generated doc change | pass |
| VI. Verified Changes | `npm test`, comparison script, site build | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/027-deployment-speed/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/performance.md
```

### Source Code (repository root)

```text
lib/diagram/svg.js          # layoutLayered: barycenters once per distinct id per layer sort; new budget block; renderGraph block updated
scripts/bench.js            # boundary renames, deploy ms column, 50x-shared row, --write <file>
PERFORMANCE-STANDARDS.md    # scaling table, 2026-11-20 audit rows, bundle row, @link note, new deployment row
site/eventline.js           # rebuilt
```

Not committed: the comparison script and its recording hook (FR-002), kept in the scratch area; its summary goes in the PR body.

**Structure Decision**: the fix stays inside `layoutLayered`; no new helper module, since only one function needs it.

## Complexity Tracking

None.
