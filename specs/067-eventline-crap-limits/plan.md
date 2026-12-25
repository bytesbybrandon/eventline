# Implementation Plan: Eventline CRAP limits in CI, and a plan to bring every function under them

**Branch**: `chore/eventline-crap-limits` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

The gate pull request changes the shared `scripts/measure.js`, eventline's `package.json`, the CI build job and the eventline performance standards, and nothing under `lib/`, `site/` or `products/archline/`.
`measure.js` gains a tier mode for `--max-crap`, which holds each function to its tier's CRAP limit and compares the one-decimal score.
Its allow entries become `{ crap, why }` only: an entry allows one function up to the recorded value, fails it above, and notes when the value can be lowered or the entry removed.
Its function names become stable: an anonymous function is named by its nearest named enclosing function, and a name repeated within a file gets an ordinal in source order, in every package.
Eventline's `npm run measure` becomes `node ../../scripts/measure.js . --max-cc 30 --max-crap tier`, with 51 allow entries, each naming its batch from the spec.
The CI build job runs it in place of the CC-only step and pins Node 22.24.0, the version CI resolves for `22` today, and takes the allow values from its first CI run.
The reduction batches B0 to B10 in the spec are each their own later pull request; this plan only fixes what each must carry.

## Technical Context

**Language/Version**: JavaScript, CommonJS, Node 22; CI pinned to 22.24.0.
**Primary Dependencies**: none new; ESLint 9 through `npx`, as today.
**Storage**: the `measure` field of `products/eventline/package.json`.
**Testing**: `node --test` in `test/measure.test.js` at the root, run by the root `npm test`; the gate itself is checked by the root `npm run measure`, which measures `scripts/measure.js` at P2.
**Target Platform**: the GitHub Actions build job on `ubuntu-latest`, and a contributor's machine.
**Project Type**: monorepo tooling; no product code changes.
**Performance Goals**: the new CI step adds about 15 seconds (one more run of eventline's tests under coverage, plus ESLint).
**Constraints**: archline's and the root's measure steps keep exiting 0, with output that differs only in the names of anonymous and same-named functions; bundles and goldens unchanged; docs one sentence per line, no em dashes.
**Scale/Scope**: about 40 changed lines in `measure.js`, its tests, one CI step and the Node pin, one `package.json` field, three paragraphs of `PERFORMANCE-STANDARDS.md`.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | no change under `lib/` | pass |
| II. Model is the source of truth | no diagram change | pass |
| III. One implementation | the one measure script serves every package; no second checker | pass |
| IV. Performance | no P0 function changes; bundles unchanged; the standard's CRAP limits become enforced | pass |
| V. Generated docs | hand-written changes to `PERFORMANCE-STANDARDS.md` through docs-steward; no new file in `docs/` | pass |
| VI. Verified changes | `npm test`, all three measure steps, and a deliberate local over-limit function failing the gate | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/067-eventline-crap-limits/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/measure.md
├── tasks.md
└── checklists/crap-gate.md
```

### Source Code (repository root)

```text
scripts/measure.js                       # tier mode, { crap, why } entries, lower and stale notes, enclosing names, ordinals; header and budget blocks
test/measure.test.js                     # tests for each of those, and that every eventline entry names a batch of specs/067
products/eventline/package.json          # "measure" script flags, measure.allow with 51 entries
.github/workflows/ci.yml                 # build job: node-version 22.24.0; the CC-only step becomes npm run measure in products/eventline
products/eventline/PERFORMANCE-STANDARDS.md  # what CI enforces, the measure flags, today's status row; through docs-steward
.documentation/project.json              # refreshed by docs-steward
```

**Structure Decision**: every change sits in the shared script and its existing callers, so no new file is added outside the spec folder.
Pinning Node in the build job also changes the environment of archline's and the root's measure steps and of every other step in that job, from the latest 22.x to 22.24.0, which is today's latest, so nothing moves to an older Node; the major version stays 22, and `pages.yml` and `publish.yml` are not touched.

## Batch pull requests

Each batch in the spec's table is one later pull request on its own branch from main, run through specflow as a bug-free refactor.
Each one, in order:

1. Runs `node scripts/measure.js products/eventline <its files> --all` and, for a P0 change, `node products/eventline/scripts/bench.js` three times, before any change.
2. For a coverage function, adds tests through the public API that reach the uncovered blocks, and changes no source.
3. For a complexity function, splits it in its own file into pure pieces each at or under the tier's CRAP limit, with budget blocks marked "measured" only for values the script produced.
4. Deletes or lowers every entry it touched in `measure.allow`.
5. Runs `npm test` from the root, `node products/eventline/scripts/build-site.js` with no diff, `node products/eventline/scripts/bundle-sizes.js --base origin/main`, and bench and measure again, and puts the before and after tables in the pull request.

B0 adds SVG, Mermaid and DOT text goldens for every example to the guarantee fixtures before B5, B6 and B8 start.

## Complexity Tracking

| Choice | Why | Simpler option rejected |
|---|---|---|
| A tier mode in `measure.js` | the standard has a limit per tier | a flat `--max-crap 10` would fail 3 P1 and P2 functions that meet their own limits, and a flat 25 would miss 49 P0 offenders |
| Ordinals for repeated names | three files hold two functions with one name | one entry per name would let a sibling grow up to the recorded value unseen |
