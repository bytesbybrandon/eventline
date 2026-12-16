# Implementation Plan: Block comments that span several lines

**Branch**: `feat/block-comments-137` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

## Summary

One new pure module, `lib/comments.js`, finds the block comments of a model text in one linear pass, following the three regimes of FR-002, and is the only place that decides what a block comment is.
`parse` calls it only when the text contains `/*`, then parses a masked copy of the text in which every block comment is replaced by spaces of the same length with its line breaks kept.
Every offset, line number, lookahead pattern and `endLine` walk then works unchanged, and a model without `/*` takes exactly today's path.
Two small parser changes remain: an unclosed block reports `Unclosed "/*"` at its opening line, and a context attribute value whose block runs past the line end is read through the line where the block closes.
The playground, the app's completion and its auto-pairing call `blockComments` from the bundle through a one-entry memo keyed on the text, kept in the site code, so the scan runs once per edit for each and each keystroke looks a span up by binary search.
The docs grammar gets a `comment.block` rule, docs/LANGUAGE.md and the parser header describe block comments, and `docs-site/package.json` states the Node minimum.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22; the site scripts are plain browser JavaScript.
**Primary Dependencies**: none new.
**Storage**: none.
**Testing**: `npm test` (new `test/block-comments.test.js`; `test/parser.test.js`, `test/app-complete.test.js`, `test/app-editing.test.js`, `test/playground.test.js`, `test/keywords.test.js`, `test/docs-site.test.js`, `test/site.test.js` keep passing), `node scripts/bench.js`.
**Target Platform**: Node CLI and the browser bundle `site/eventline.js`.
**Project Type**: library plus CLI plus static site and docs site.
**Performance Goals**: parse stays P0; a model without `/*` pays one native `includes('/*')`; a model with blocks pays one O(n) scan and one O(n) mask; editor keystrokes stay O(L + log B) after one O(t) scan per edit.
**Constraints**: `lib/` stays pure; bundle at or under 60,000 bytes gzip; docs one sentence per line, no em dashes; no golden regenerated.
**Scale/Scope**: one new lib module, parser changes in two places, three site scripts, one grammar file, three docs, one package file and its lockfile, one new test file.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `lib/comments.js` is pure string work, exported from `lib/index.js` | pass |
| II. Model is the source of truth | comments add nothing to the model or the diagrams | pass |
| III. One implementation, browser and CLI | one comment scanner in `lib/`, used by the parser and by every editor feature through the bundle | pass |
| IV. Performance | P0 budget blocks on the new and changed functions; five bench runs before and after; bundle size reported | pass |
| V. Generated docs | no rule changes; docs one sentence per line | pass |
| VI. Verified changes | `npm test`, `node scripts/build-site.js`, bench tables in the PR | pass |

After design: unchanged.
Principle III is the reason the editors do not get their own comment scanner (research R1).

## Project Structure

### Documentation (this feature)

```text
specs/036-block-comments/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── checklists/block-comments.md
```

### Source Code (repository root)

```text
lib/comments.js                 # new: blockComments(text) -> { spans, unclosed }; maskComments(text, spans), internal to lib
lib/index.js                    # exports blockComments only (owner decision at plan review)
lib/keywords.js                 # event after pattern accepts /* where it accepts //
lib/parser.js                   # header; parse() masks when text has "/*"; Unclosed "/*"; context attribute value through a closing line; scenario text from the original; fail() quotes the original text
site/playground.js              # a one-entry commentsOf memo over eventline.blockComments; paintMirror paints spans; hlLine works on the masked line; rangesOf ignores commented text; HEAD regenerated
site/app/complete.js            # its own one-entry memo over blockComments; suggest() quiet when the caret is in a span; budget block
site/app/editing.js             # plain()/isCode() quiet in a span; takes blockComments from the bundle or lib/comments.js, one-entry memo; budget block
docs-site/src/code/eventline.tmLanguage.json  # comment.block rule
docs/LANGUAGE.md                # comments section, early-close warning, section 8 grammar
docs/ARCHITECTURE.md            # a row for lib/comments.js
docs-site/package.json, docs-site/package-lock.json  # engines node >=22.23.4
CONTRIBUTING.md                 # one line on the docs site's Node minimum
test/block-comments.test.js     # new: regimes, errors, lines, ranges, folder, fixture-set shift, editor agreement, engines
site/eventline.js               # rebuilt
```

**Structure Decision**: the scanner is its own module because the parser, the playground and the app all need it, and only `lib/` reaches all three (the app and the playground get it from the bundle, Node tests from `require`).

## Complexity Tracking

None.
