# Implementation Plan: Keep the browser bundle within its budget as the language grows

**Branch**: `feat/bundle-budget-124` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

## Summary

`scripts/build-site.js` keeps its dependency-free CommonJS bundler, drops the `stripComments` pre-pass, and passes the whole wrapped bundle through terser's `minify` with the FR-001 options before writing `site/eventline.js`.
terser 5.51.4 is added to `devDependencies` at that exact version, with `package-lock.json` updated.
`scripts/strip-comments.js`, `test/strip-comments.test.js` and the line-oracle test in `test/site.test.js` are deleted.
`test/site.test.js` widens the bundle comparison to three profiles plus `RULES`, keeps the banner, comment-absent and quoted-literal checks as written, and gains one test that the build stops cleanly when terser cannot be loaded.
PERFORMANCE-STANDARDS.md and `docs/ARCHITECTURE.md` describe the terser build and record the sizes before and after.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: terser 5.51.4, new dev dependency, required only by `scripts/build-site.js`; `commander` stays the only runtime dependency.
**Storage**: none.
**Testing**: `npm test` (`test/site.test.js` changed, `test/strip-comments.test.js` deleted, other tests unchanged).
**Target Platform**: build script on Node; the output runs in the browser.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: bundle at or under 50,000 bytes gzip (prototype: 49,229); the budget test stays at 60,000; `node scripts/build-site.js` is P2 (< 2 s), and minification takes about 0.4 s.
**Constraints**: `lib/` unchanged; `specs/constitution.md` unchanged; P2 limits for `scripts/` (CC <= 15, branch coverage >= 70%, CRAP <= 25); docs one sentence per line, no em dashes.
**Scale/Scope**: one changed script, one deleted script, one deleted test file, one changed test file, `package.json` and `package-lock.json`, two docs, one rebuilt bundle.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `lib/` untouched; terser is required only from `scripts/` | pass |
| II. The Model Is the Only Source of Truth | no model or diagram change; the bundle draws what the library draws for all four examples | pass |
| III. One Implementation, Browser and CLI | the browser runs the same `lib/` code, minified; the site test compares parse, check in three profiles, render and `RULES` | pass |
| IV. Performance Is Part of Correctness | bundle from 59,405 to about 49,229 bytes gzip; the 60,000-byte budget and its test stay | pass |
| V. Rules and Docs Are Generated | catalogue unchanged, so `docs/RULES.md` does not change | pass |
| VI. Verified Changes, Public by Default | site tests, missing-terser test, `npm test`, sizes before and after in the PR | pass |

The constitution's "commander as the only runtime dependency" holds: terser is a dev dependency.
After design: unchanged.

## Design

### Build (`scripts/build-site.js`)

- At the top, before any file is written, load terser in a `try`; on failure print `build-site: terser is not installed. It is a dev dependency of the site build: run npm ci.` to stderr and exit 1 (FR-001b).
- `bundle(entry)` stays synchronous and unchanged except that it reads each module with `fs.readFileSync` and no `stripComments` call; it returns the wrapped source without the banner, since the banner is terser's `preamble`.
- The file's top-level steps move into `async function main()`; the steps that write `twitter-pure.dsl`, the board SVG and the example copies run first as today, then `const { code } = await minify(bundle(...), OPTIONS)` and `fs.writeFileSync(..., code + '\n')`, then the `playground.js` HEAD line (FR-001a).
- `main().catch((err) => { console.error(err.message); process.exitCode = 1; })`, so a terser error fails the build; `site/eventline.js` is written only after `minify` resolves.
- `OPTIONS` is one constant holding exactly the FR-001 options: `compress: true`, `mangle: true`, `keep_classnames: true`, `format: { preamble: BANNER, quote_style: 3, comments: false }`.

### Tests (`test/site.test.js`)

- The bundle comparison test loops over `['core', 'eventmodeling', 'slicerm']` for `check(..., { profile })` and adds `assert.deepEqual(b.RULES, lib.RULES)` (FR-005).
  `RULES` crosses a `vm` context, so the comparison is `JSON.stringify` equality, as the existing checks use.
- The banner, comment-absent and quoted-literal test stays as written (FR-006).
- The line-oracle test and its `derives` helper are deleted (FR-001c).
- A new test runs `node -r <preload> scripts/build-site.js` with `child_process.spawnSync`, where the preload makes `require('terser')` throw `MODULE_NOT_FOUND`; it asserts exit status 1, stderr naming terser and `npm ci`, and an unchanged `site/eventline.js` (FR-001b).
  The preload is a small file under `test/fixtures/` that wraps `Module._resolveFilename`; the build exits before writing, so the test does not touch `site/`.

### Deleted

- `scripts/strip-comments.js` and `test/strip-comments.test.js`; nothing else requires them (checked with grep: only `scripts/build-site.js`, `test/site.test.js` and the two doc sentences in FR-009 name them; `specs/019-bundle-trim/` stays as history).

### Docs

- The four sentences and the row named in FR-009, then `docs-steward` in maintain mode to refresh `.documentation/project.json`, as AGENTS.md asks after a docs change.

### Verification of P0

No P0 function in `lib/` changes, so `node scripts/bench.js` before and after tables are not required; the PR still gives the bundle sizes per FR-004b.

## Project Structure

### Documentation (this feature)

```text
specs/025-bundle-budget/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/bundle.md
```

### Source Code (repository root)

```text
scripts/build-site.js              # terser minify with FR-001 options, async main, missing-terser stop; no stripComments
scripts/strip-comments.js          # deleted
test/strip-comments.test.js        # deleted
test/site.test.js                  # three profiles plus RULES; line oracle deleted; missing-terser test
test/fixtures/no-terser.js         # new: preload that makes require('terser') fail
package.json, package-lock.json    # terser 5.51.4 in devDependencies, exact
PERFORMANCE-STANDARDS.md           # lines 5, 94 and 115
docs/ARCHITECTURE.md               # line 102
site/eventline.js                  # rebuilt
```

**Structure Decision**: terser runs once on the whole wrapped bundle rather than per module, so it can see across the module table, and the bundler stays the dependency-free one the repo already has.

## Complexity Tracking

None.
