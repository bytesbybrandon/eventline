# eventline performance standards

> A model is checked and drawn while you type, so the edit loop must feel instant at the size people really write.

Stack: plain CommonJS on Node 22 with two runtime dependencies (`commander` and this repository's pure `@productline/kernel`), and the same `lib/` bundled for the browser as `site/eventline.js`, which the site build minifies with terser, a dev dependency.
There is no server, database or cache.
Domain: a developer tool, so the internal-tools tiers apply, with a tighter P0 because the Write one section and the app run on every edit.

## Tiers

| Tier | Budget | Operations here |
|---|---|---|
| P0 Interactive | < 50 ms at 30 kB of DSL | `parse`, `check` and one `render` together: the Write one section and app edit loop |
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
Keep it at or under 62.5 kB gzip.
`test/site.test.js` enforces it: the test fails when the gzipped bundle is over 62,500 bytes, and `node scripts/bench.js` rounds to 0.1 kB, so near the limit the test is the authority.
It may only grow when `lib/` gains a feature, and the PR says by how much.
Its rule catalogue leaves out each rule's `why`, `fix` and `example`, which only `docs/RULES.md` and the CLI show (#213); `scripts/build-site.js` generates that catalogue from `lib/rules/catalogue.js` on every build.

`site/diagrams.js` holds every diagram but the board: the system diagram builders, the flow diagram, the graph drawing and the Mermaid and DOT export (#196).
The page loads it the first time it opens another tab, turns links on, or checks a model whose `@link` names another diagram, and it uses the modules `site/eventline.js` shares instead of copies.
Keep it at or under 5,000 bytes gzip; `test/site.test.js` enforces it.
A new diagram kind goes in this file, not in `site/eventline.js`.

`site/format.js`, the formatter the app loads after `site/eventline.js` (#30), holds `lib/format.js` alone and uses the parser in `site/eventline.js`.
Keep it at or under 4,000 bytes gzip; `test/site.test.js` enforces it.

## How each budget is measured

| Budget | Command | Notes |
|---|---|---|
| P0 and scaling | `node scripts/bench.js` | Prints parse, check, board and edit loop time at 1x, 10x and 50x, and the bundle size. The check and board columns include a parse; the loop column is the P0 number. The format column is the P1 time of `format`, its two parses included. |
| P1 | `/usr/bin/time -f %e node bin/eventline-axi validate examples/twitter-pure.dsl` | Take the slowest of three runs. |
| P2 | `/usr/bin/time -f %e node bin/eventline-axi diagrams examples/twitter-pure.dsl -o <dir>` | Same for the two build scripts. |
| P3 | The duration of the CI job | No local command; read it from the workflow run. |
| CC, branch coverage and CRAP per function | `npm run measure` | Runs the repository's `scripts/measure.js` on this package, with the paths and tiers from the `measure` field of `package.json`. Lists every function over its tier's limits, worst CRAP first; `--all` lists every function, `--json` prints JSON, `--max-cc N` exits 1 above N and `--max-crap N` exits 1 above N. It runs ESLint 9 through `npx` and `npm test` with V8 coverage. |

Timings are not asserted in `npm test`, because shared CI runners make them flaky.
Run the bench before and after a change to `lib/parser.js`, `lib/rules/` or `lib/diagram/`, and put both tables in the PR.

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
| P0 (`lib/parser.js`, `lib/rules/`, `lib/diagram/`) | 8 | 90% | 10 |
| P1 (`lib/commands/`, `bin/`) | 12 | 80% | 15 |
| P2 (`scripts/`, `lib/folder.js`) | 15 | 70% | 25 |

The hard ceiling is CRAP 30 everywhere, so any function with CC above 30 must be split.
CI enforces the CC part for `lib/`: the build job runs `node scripts/measure.js products/eventline lib --max-cc 30 --no-coverage` from the repository root and fails above it.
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
4. A bundle that grows with no feature to show for it.
5. A changed P0 function with no bench numbers in the PR.

## Audit

| Component | Tier | Last measured | Result | Status |
|---|---|---|---|---|
| `parse` | P0 | 2026-12-22 | 0.8 ms at 3 kB, 1.9 ms at 26 kB, 7.3 to 9.2 ms at 132 kB (`node scripts/bench.js`, one early parse per 50x cell, too noisy to tell #208 from the parse before it); warm, 1.34 ms at 26 kB and 6.2 to 6.5 ms at 132 kB, 6% to 7% above the parse before #51 (8.5% at 26 kB), where the parse before #208 was 11% to 13% above, and 440 kB less allocated per 132 kB parse; #208 narrows the cost #51 added but does not close it | Pass |
| board (`render` eventmodel) | P0 | 2026-12-16 | 1.7 to 2.2 ms at 3 kB, 15 to 16.5 ms at 30 kB, 116 to 144 ms at 130 kB (with or without `@link`; 128 to 149 ms with loose ends hidden) | Pass; an arrow that no route keeps inside the bracket rule stops at its proven floor after one try (#133); an arrow whose first try breaks the rule but a later one keeps it still searches channels and offsets (51 at 130 kB) |
| `check` | P0 | 2026-12-14 | 0.4 to 0.5 ms at 3 kB, 1.6 to 1.7 ms at 30 kB, 8 to 9.5 ms at 130 kB (no `@link`) | Pass |
| edit loop (parse, check, board on one model) | P0 | 2026-12-16 | 1.6 to 1.9 ms at 3 kB, 13 to 13.2 ms at 30 kB, 124 to 139 ms at 130 kB (with or without `@link`) | Pass; the route search of arrows that cannot keep the bracket rule stops at a proven floor (#133) |
| flows (`resolveSteps`, `flow-step`, `flow-gap`, `render` flow) | P0 | 2026-12-19 | the folder fixture `test/fixtures/flows` (two files, one five-step flow), warm: load 0.96 ms, check 0.40 ms, flow diagram 0.70 ms; a model with no flows skips all of it, and `parse` at 130 kB moved 3.4% (median of 50 alternating runs, under the 5% gate) (#34) | Pass |
| `format` | P1 | 2026-12-19 | 1 ms at 3 kB, 5.5 ms at 26 kB, 22 to 26 ms at 132 kB (two parses included) | Pass |
| `site/format.js` | Bundle | 2026-12-20 | 5,041 bytes raw, 2,254 bytes gzip (#30; unchanged by #196) | Pass |
| `site/diagrams.js` | Bundle | 2026-12-22 | 12,997 bytes raw, 4,884 bytes gzip after #202 and #203 (the containers and data flow diagrams gone; -1,617 from 6,501); the owner lowered the budget to 5,000 bytes gzip in #203; earlier: 19,226 bytes raw, 6,501 bytes gzip after #198 (one system diagram fewer; -1,032 from 7,533); the owner lowered the budget from 8,500 to 7,000 bytes gzip in #198; earlier: 22,500 bytes raw, 7,442 bytes gzip (#196: the five system builders, the flow builder, graph drawing, Mermaid and DOT export) | Pass |
| CLI `validate` | P1 | 2026-12-14 | 30 ms | Pass |
| CLI `diagrams` | P2 | 2026-12-14 | 50 ms | Pass |
| CI build job (`npm test`, docs site build) | P3 | 2026-12-16 | 21 s ("Test and build the published site", PR #131) | Pass |
| `site/eventline.js` | Bundle | 2026-12-22 | 166,560 bytes raw, 52,014 bytes gzip after #208 (performance work with no feature: the name index records repeats as it is built; +113 from 51,901, an owner-approved exception); earlier: 166,405 bytes raw, 51,901 bytes gzip after #202 and #203 (five annotations, two diagram kinds and their links removed; -753 from 52,654); earlier: 168,564 bytes raw, 52,473 bytes gzip after #213 (the rule catalogue without each rule's why, fix and example; -8,708 from 61,181); the budget stays 62,500 bytes gzip, leaving the room for features; earlier: 197,962 bytes raw, 61,181 bytes gzip after #197, #198 and #199 (removed constructs, a diagram kind and a rule; -926 from 62,107); earlier: 62,087 bytes gzip after #51 (context-scoped names: the resolver lib/scopes.js, ambiguous-name, unknown-context and cross-context-read, box names in the board, links and system diagrams; +1,765 from 60,322); the owner raised the budget from 62,000 to 62,500 bytes gzip in #51; earlier: 194,604 bytes raw, 60,196 bytes gzip after #196 (every diagram but the board moved to `site/diagrams.js`; -5,707 from 65,903); the owner lowered the budget from 66,000 to 62,000 bytes gzip in #196; earlier: 214,298 bytes raw, 65,903 bytes gzip after #34 (flows: the statement, step resolution and connections, flow-step and flow-gap, the flow diagram, its links and flowPaths; +2,706 from 63,197); the owner raised the budget from 64,000 to 66,000 bytes gzip in #34 because the parser and check alone measured 64,146; earlier: 195,843 bytes raw, 60,547 bytes gzip after #158 (extension blocks: the statement, the braces-only reader, the braces-only block in the comment scanner, the keyword and the block count in unchecked-namespace; +329 from 60,218; the extension step stays behind the browser stub); earlier: 194,694 bytes raw, 60,218 bytes gzip after #157 (namespaced annotations, the known annotation list, unknown-annotation and unchecked-namespace, and the kernel's nearest-match; +1,411 from 58,807); the owner raised the budget from 60,000 to 64,000 bytes gzip in #157 to leave room for 1.23's #158, #160 and #161; earlier: 190,422 bytes raw, 58,807 bytes gzip after #156, which bundles the kernel's id form (+34 bytes gzip from 58,773, owner-approved); earlier: 180,479 bytes raw, 56,004 bytes gzip, minified with terser, after #145, #66 and #68 (each adds a feature); #133 added 101 bytes gzip and #127 added 197, both performance work with no feature and both owner-approved exceptions to the rule that the bundle grows only with a feature; 214,038 bytes raw, 59,405 bytes gzip before terser at #127 (comments and indentation stripped) | Pass |
| Per-function CC and CRAP | All | 2026-12-14 | `node scripts/measure.js`: 1,124 functions in `lib/` and `scripts/`, 132 over their tier's limits, none above CC 30 (highest 28, `unsourcedEventFields`) | Pass at the hard ceiling; tier limits still exceeded |

Ranges are three runs of `node scripts/bench.js` on Node 22 under WSL2; the CI number is the job duration on a GitHub runner.
`check` builds a diagram only for an `@link` that names it.
