# Research: a formatter for .dsl models

## R1: Where the formatter lives

- **Decision**: a pure `lib/format.js`, exported as `eventline-axi/format`, not from `lib/index.js`; the app loads `site/format.js`.
- **Rationale**: a prototype exported from `lib/index.js` grew `site/eventline.js` from 63,197 to 64,141 bytes gzip, over the 64,000 budget, and the landing page does not need a formatter.
- **Alternatives considered**: raising the budget, trimming other bytes, CLI only; all declined by the owner (spec Clarifications).

## R2: How `site/format.js` gets the parser without bundling it

- **Decision**: `bundle()` gains an externals map; `lib/parser.js` and `lib/comments.js` resolve to `module.exports = window.eventline;`.
- **Rationale**: `window.eventline` already exports `parse`, `ParseError` and `blockComments`, the only names `lib/format.js` uses, so the second bundle holds the formatter alone and the same parser runs in both.
- **Alternatives considered**: bundling `lib/comments.js` into `format.js` (1,606 bytes gzip of duplicate code, not needed); exporting `maskComments` from `lib/index.js` (grows `site/eventline.js`, forbidden).

## R3: Which lines are raw, and from what

- **Decision**: extension blocks and scenarios from the parse result; block comments from `blockComments`; multi-line strings and multi-line annotation argument lists from the formatter's own skip in `lib/format.js`.
- **Rationale**: the parser stores extension text, scenario text and annotation arguments as written (`sc.raw`, `scenarios[].text`, `namespaced[].raw`, and plain annotation values as written between the parentheses), so their bytes, trailing whitespace on the opener's line included, are part of the model. The parse result gives extension and scenario extents directly; plain annotations carry no offsets, and namespaced ones carry theirs only on a non-enumerable property, so a small skip finds both kinds the same way. `lib/comments.js` stays unchanged (spec FR-007).
- **Alternatives considered**: a new scanner export in `lib/comments.js` (a P0 module change and bundle bytes); a full second grammar (forbidden by the review).

## R4: Which lines start a statement

- **Decision**: the `line` of every top-level element in the parse result, plus context attributes by the regex `parseContext` uses; scenario heads are further lines.
- **Rationale**: the parser already knows where each statement starts, so the formatter never guesses from leading tokens; a missed start would only add one level, which the self-check accepts and the fixture test exposes.
- **Alternatives considered**: a leading-token list (`--[`, `@`, `on [`, `from [`), rejected because `from [` and `on [` also start statements.

## R5: Equivalence

- **Decision**: compare `{ ...model.toJSON(), declarations: model.declarations }` serialised without `line` and `endLine` keys.
- **Rationale**: it is the shape `test/guarantee.test.js` pins, and blank-line collapsing moves lines.
- **Alternatives considered**: a deep compare of the live `Model`, rejected because it holds Maps and non-enumerable helpers.

## R6: Cost

- **Decision**: one sorted span list walked with a cursor; comment-only levels in one backward pass.
- **Rationale**: the reviewer's prototype scans every span per character and every later line per comment line, which is O(n·k) and O(L²) on a 131.6 kB model; P1 is 300 ms with two parses of about 7 ms each.

## R7: Applying the result in the app

- **Decision**: replace the whole text through the editor's `execCommand('insertText')` path.
- **Rationale**: it is how the editor already makes each edit one step in the browser's undo history and fires the input event the app saves on.
- **Alternatives considered**: setting `textarea.value`, rejected because it clears undo.

## R8: Version

- **Decision**: no bump; the PR body carries a minor release note (a new command and a new library entry).
