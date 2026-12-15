# Implementation Plan: Strip code comments from the built browser bundle

**Branch**: `feat/bundle-trim-116` | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

## Summary

A new side-effect-free module `scripts/strip-comments.js` exports `stripComments(source)`, a single-pass scanner that copies strings, template literals and regular expression literals unchanged and removes line and block comments by the rules in FR-002.
`scripts/build-site.js` requires it and calls it on each module in place of the `PERF_BLOCK` regular expression, which is deleted.
A new `test/strip-comments.test.js` pins every edge case with exact expected output.
`test/site.test.js` drops the "ordinary comments stay" assertion and adds: known comment text absent, known literals present, the line oracle of FR-002a over every bundled module, all four examples through the bundle, and the 60,000-byte gzip budget.
PERFORMANCE-STANDARDS.md records the new size and names the test that enforces the budget.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: none new; `node:zlib` and `node:vm` in tests only.
**Storage**: none.
**Testing**: `npm test` (`test/strip-comments.test.js` new, `test/site.test.js` changed, `test/playground.test.js` and `test/docs-site.test.js` unchanged).
**Target Platform**: build script on Node; the output runs in the browser.
**Project Type**: library plus CLI plus static site.
**Performance Goals**: bundle at or under 60,000 bytes gzip (prototype: 50,088); the scanner is P2 (`scripts/`), O(n) in source length, runs only at build time.
**Constraints**: `lib/` unchanged; `scripts/strip-comments.js` has no I/O; P2 limits per function (CC <= 15, branch coverage >= 70%, CRAP <= 25); docs one sentence per line, no em dashes.
**Scale/Scope**: one new script, one changed script, one new test file, one changed test file, one doc, one rebuilt bundle.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `lib/` untouched; the stripper lives in `scripts/` | pass |
| II. Model is the source of truth | no model or diagram change; bundle draws what the library draws for all four examples | pass |
| III. One implementation | the browser still runs the same `lib/` code, only without comments | pass |
| IV. Performance | brings the bundle back under budget and adds a test that enforces it | pass |
| V. Generated docs | no generated doc changes | pass |
| VI. Verified changes | unit tests per edge case, line oracle, bundle tests, `npm test` | pass |

After design: unchanged.

## Design

`stripComments(source)` walks the text once with an index and an output buffer.
At each position it dispatches to one small helper, so no function goes above the P2 CC limit:

- `copyString(s, i)`: from a `'` or `"` to the matching unescaped quote; throws on end of input or a raw newline.
- `copyTemplate(s, i, stack)`: from a backtick, or from the `}` that closes a `${`, up to the next backtick or `${`; a stack of brace depths tracks nesting, so `}` inside a nested expression is handled; throws on end of input.
- `copyRegex(s, i)`: from `/` to the closing unescaped `/` outside a character class, then the flags; throws on newline or end of input.
- `regexAllowed(prev)`: FR-001b, from the last significant token (punctuator, keyword or other).
- Comments: a line comment is skipped to the newline; a block comment is skipped to `*/` (throws if missing) and leaves a marker plus one space, or a marker plus one newline if it spanned lines.
- `dropEmptied(out)`: per line, a line with a marker loses its markers and trailing whitespace and is dropped if blank; other lines pass through untouched.

The marker is `\0`, which cannot occur in `lib/` source; the function throws if its input contains one, so the marker can never collide.

`build-site.js` changes one call: `fs.readFileSync(file, 'utf8')` is passed through `stripComments` before the `require` rewrite, and `PERF_BLOCK` goes.
The `require` rewrite runs after stripping, so a `require(...)` inside a removed comment can no longer pull a module into the bundle.

The FR-002a line oracle in `test/site.test.js` reads each module's original source, strips it, and checks that each output line is the next matching original line with only allowed runs deleted.
It is written independently of the scanner: it only knows the comment openers and closers, not literals.

## Project Structure

### Documentation (this feature)

```text
specs/019-bundle-trim/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/bundle.md
```

### Source Code (repository root)

```text
scripts/strip-comments.js      # new: stripComments(source), no I/O, P2 budget block
scripts/build-site.js          # requires strip-comments; PERF_BLOCK removed
test/strip-comments.test.js    # new: one test per FR-006 edge case, exact outputs
test/site.test.js              # comment-absent, literal-present, line oracle, four examples, 60,000-byte budget
PERFORMANCE-STANDARDS.md       # new bundle measurement; budget enforced by test/site.test.js; strip sentence updated
site/eventline.js              # rebuilt
```

**Structure Decision**: the stripper is its own module because `build-site.js` rebuilds `site/` when required, and unit tests must not.

## Complexity Tracking

None.
