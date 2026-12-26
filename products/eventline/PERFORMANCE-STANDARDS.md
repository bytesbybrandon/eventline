# eventline performance standards

> A model is checked and drawn while you type, so the edit loop must feel instant at the size people really write.

Stack: plain CommonJS on Node 22 with two runtime dependencies (`commander` and this repository's pure `@productline/kernel`), and the same `lib/` bundled for the browser as `site/eventline.js`, which the site build minifies with terser, a dev dependency.
There is no server, database or cache.
Domain: a developer tool, so the internal-tools tiers apply, with a tighter P0 because the Write one section and the app run on every edit.

## Tiers

| Tier | Budget | Operations here |
|---|---|---|
| P0 Interactive | < 50 ms at 30 kB of DSL | `parse`, `check` and one `render` together: the Write one section and app edit loop. One suggestion of the editor's completion, names included, takes < 10 ms at 26 kB while the text does not parse |
| P1 Responsive | < 300 ms | one CLI command end to end, Node start included (`validate`, `commands`, `deps`, `diagram`, `format`); `format` on the 50x model, one press of Format in the app |
| P2 Background | < 2 s | `diagrams` (all six), `node scripts/build-site.js`, `node scripts/build-rules-doc.js` |
| P3 Batch | < 5 min | `npm test`, the docs site build, a CI run |

### Scaling targets for P0

Sizes are copies of `examples/twitter-pure.dsl` (2.7 kB), made by `scripts/bench.js`.
Each copy renames its events, commands and boundaries and keeps its annotation names, so 10x is 25.9 kB and 50x is 131.6 kB.

| Size | Budget for parse + check + board |
|---|---|
| 3 kB (one example) | < 5 ms |
| 30 kB (10x) | < 50 ms |
| 130 kB (50x) | < 250 ms |

P0 must stay close to linear in model size: the work per edit grows with the model, never with the square of it.

### Bundle budget

`site/eventline.js` is loaded by the landing page and the app before anything can be checked.
Its rule catalogue leaves out each rule's `why`, `fix` and `example`, which only `docs/RULES.md` and the CLI show (#213); `scripts/build-site.js` generates that catalogue from `lib/rules/catalogue.js` on every build.

`site/diagrams.js` holds every diagram but the board: the system diagram builders, the flow diagram, the graph drawing and the Mermaid and DOT export (#196).
The page loads it the first time it opens another tab, turns links on, or checks a model whose `@link` names another diagram, and it uses the modules `site/eventline.js` shares instead of copies.
A new diagram kind goes in this file, not in `site/eventline.js`.

`site/format.js`, the formatter the app loads after `site/eventline.js` (#30), holds `lib/format.js` alone and uses the parser in `site/eventline.js`.

Each bundle's gzip limit is in `bundle-limits.json`, and nowhere else.
`test/site.test.js` fails when a bundle is over its limit, or when the site build writes a bundle that file gives no limit.
On every pull request CI reports each bundle's gzip size, its limit and its change against the base commit, in the job summary and in one pull request comment, and fails only when a limit is crossed.
The test, the CI report and `node scripts/bench.js` measure the same way, through `scripts/bundle-sizes.js`: `zlib.gzipSync` of the committed file at its default level.
A bundle may grow under its limit with no one's OK; crossing a limit, raising one, or adding one for a new bundle needs the owner's OK.

## How each budget is measured

| Budget | Command | Notes |
|---|---|---|
| P0 and scaling | `node scripts/bench.js` | Prints parse, check, board and edit loop time at 1x, 10x and 50x, parse and board time on the large fixture of 20 contexts whole (`large`) and for its Stock context (`large-ctx`), and each bundle's gzip size and limit. The check and board columns include a parse; the loop column is the P0 number. The format column is the P1 time of `format`, its two parses included. The complete column is one suggestion, with its names, on a last line that does not parse. |
| Bundles | `node scripts/bundle-sizes.js [--base <commit>]` | Prints each bundle's gzip size, its limit in `bundle-limits.json` and its change against the commit; exits 1 when a bundle is over its limit. CI runs it on every pull request and push to `main`. |
| P1 | `/usr/bin/time -f %e node bin/eventline-axi validate examples/twitter-pure.dsl` | Take the slowest of three runs. |
| P2 | `/usr/bin/time -f %e node bin/eventline-axi diagrams examples/twitter-pure.dsl -o <dir>` | Same for the two build scripts. |
| P3 | The duration of the CI job | No local command; read it from the workflow run. |
| CC, branch coverage and CRAP per function | `npm run measure` | Runs the repository's `scripts/measure.js` on this package, with the paths and tiers from the `measure` field of `package.json`. Lists every function over its tier's limits, worst CRAP first; `--all` lists every function, `--json` prints JSON, `--max-cc N` exits 1 above N, `--max-crap N` exits 1 above N and `--max-crap tier` exits 1 above each function's tier limit, compared at one decimal; a function named in `measure.allow` passes up to the CRAP its entry records. This package's `npm run measure` passes `--max-cc 30 --max-crap tier`. It runs ESLint 9 through `npx` and `npm test` with V8 coverage. |

Timings are not asserted in `npm test`, because shared CI runners make them flaky.
Run the bench before and after a change to `lib/parser.js`, `lib/rules/`, `lib/diagram/` or `site/app/complete.js`, and put both tables in the PR.

## Complexity budget

- `parse` is one pass over the text: O(n) in characters.
- `check` and `render` index the model once (`Model.finalize()` builds the event index) and then look things up.
  Never rescan every command or event inside a loop over commands, events or boundaries.
- A rule or a diagram builder that needs "all X for this Y" builds a map once per call, not a filter per Y.
- Layout may be superlinear in the nodes of one diagram, but must not be in the size of the whole model.

## Change risk (CRAP)

CRAP(m) = comp(m)² × (1 − cov(m))³ + comp(m), where comp is cyclomatic complexity and cov is branch coverage.

| Tier | Max CC | Min branch coverage | Max CRAP |
|---|---|---|---|
| P0 (`lib/parser.js`, `lib/rules/`, `lib/diagram/`, `site/app/complete.js`) | 8 | 90% | 10 |
| P1 (`lib/commands/`, `bin/`) | 12 | 80% | 15 |
| P2 (`scripts/`, `lib/folder.js`) | 15 | 70% | 25 |

The hard ceiling is CRAP 30 everywhere, so any function with CC above 30 must be split.
CI enforces the ceiling and the tier limits for `lib/`, `scripts/` and `site/app/complete.js`: the build job runs `npm run measure` in this package, which fails on a function above CC 30, on a function over its tier's CRAP limit, and on an allowed function above the CRAP its entry records.
The build job pins Node 22.24.0, because V8 coverage, and with it every recorded CRAP, can change between Node releases.
Functions that were over their limit when the check began are in the `measure.allow` field of `package.json`, each as `{ "crap": <recorded CRAP>, "why": <the batch of specs/067 that removes it> }`.
A change that brings an allowed function under its limit deletes its entry, and one that only lowers its CRAP lowers the entry; the check prints a note for each entry to remove or lower.
An anonymous function is named after its nearest named enclosing function, and a name used more than once in a file gets an ordinal in source order, so an entry keeps matching when lines move.
Measure CC, coverage and CRAP per function with `npm run measure`.
Every rule already needs a test (see [CONTRIBUTING.md](../../CONTRIBUTING.md)); a new branch in a rule needs a case in that test.

## Annotation format

Every exported function and every hot-path function carries a budget block in its doc comment.
A function you add or change gets one too; trivial accessors, generated code and test helpers are exempt.

```js
/**
 * Events each command in the boundary emits.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(c) where c = commands (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 95% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
```

Keep targets apart from measurements: write "measured" only for a value a tool produced, and give the target beside it.
CC comes from ESLint's `complexity` rule and branch coverage from V8 block coverage over `npm test`, counted as c8 counts it; `npm run measure` produces both, and a value no tool produced is a target.
`scripts/build-site.js` minifies `site/eventline.js` with terser, which drops every comment, these blocks included, so they never grow the bundle.

## Red flags in review

1. `model.commands.filter(...)` or `.find(...)` inside a loop over commands, events, boundaries or policies.
2. A rule that calls a diagram builder per statement instead of once per check.
3. A new runtime dependency, or file system access in the library path from `lib/index.js` (it breaks the browser bundle).
4. A changed P0 function with no bench numbers in the PR.

## Audit

| Component | Tier | Last measured | Result | Status |
|---|---|---|---|---|
| `parse` | P0 | 2026-12-22 | 0.8 ms at 3 kB, 1.9 ms at 26 kB, 7.3 to 9.2 ms at 132 kB (`node scripts/bench.js`, one early parse per 50x cell, too noisy to tell #208 from the parse before it); warm, 1.34 ms at 26 kB and 6.2 to 6.5 ms at 132 kB, 6% to 7% above the parse before #51 (8.5% at 26 kB), where the parse before #208 was 11% to 13% above, and 440 kB less allocated per 132 kB parse; #208 narrows the cost #51 added but does not close it | Pass |
| board (`render` eventmodel) | P0 | 2026-12-16 | 1.7 to 2.2 ms at 3 kB, 15 to 16.5 ms at 30 kB, 116 to 144 ms at 130 kB (with or without `@link`; 128 to 149 ms with loose ends hidden) | Pass; an arrow that no route keeps inside the bracket rule stops at its proven floor after one try (#133); an arrow whose first try breaks the rule but a later one keeps it still searches channels and offsets (51 at 130 kB) |
| `check` | P0 | 2026-12-14 | 0.4 to 0.5 ms at 3 kB, 1.6 to 1.7 ms at 30 kB, 8 to 9.5 ms at 130 kB (no `@link`) | Pass |
| edit loop (parse, check, board on one model) | P0 | 2026-12-16 | 1.6 to 1.9 ms at 3 kB, 13 to 13.2 ms at 30 kB, 124 to 139 ms at 130 kB (with or without `@link`) | Pass; the route search of arrows that cannot keep the bracket rule stops at a proven floor (#133) |
| flows (`resolveSteps`, `flow-step`, `flow-gap`, `render` flow) | P0 | 2026-12-19 | the folder fixture `test/fixtures/flows` (two files, one five-step flow), warm: load 0.96 ms, check 0.40 ms, flow diagram 0.70 ms; a model with no flows skips all of it, and `parse` at 130 kB moved 3.4% (median of 50 alternating runs, under the 5% gate) (#34) | Pass |
| completion (`suggest` with `namesAt`) | P0 | 2026-12-25 | 0.4 ms at 2.4 kB, 2 ms at 24 kB, 7 to 14 ms at 121 kB, on a last line that does not parse | Pass |
| `format` | P1 | 2026-12-19 | 1 ms at 3 kB, 5.5 ms at 26 kB, 22 to 26 ms at 132 kB (two parses included) | Pass |
| CLI `validate` | P1 | 2026-12-14 | 30 ms | Pass |
| CLI `diagrams` | P2 | 2026-12-14 | 50 ms | Pass |
| CI build job (`npm test`, docs site build) | P3 | 2026-12-16 | 21 s ("Test and build the published site", PR #131) | Pass |
| Per-function CC and CRAP | All | 2026-12-25 | `node scripts/measure.js`: 1,704 functions in `lib/`, `scripts/` and `site/app/complete.js`, 172 over their tier's limits, 50 over their tier's CRAP limit (49 P0, 1 P1) and all of those on the allow list, none above CC 30 (highest 28, `unsourcedEventFields`) | Pass in CI with the allow list; tier CRAP limits still exceeded until specs/067 batches B1 to B10 land |

Ranges are three runs of `node scripts/bench.js` on Node 22 under WSL2; the CI number is the job duration on a GitHub runner.
`check` builds a diagram only for an `@link` that names it.
