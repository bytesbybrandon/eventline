# Implementation Plan: a formatter for .dsl models

**Branch**: `feat/formatter-30` | **Date**: 2026-12-19 | **Spec**: [spec.md](./spec.md)

## Summary

A new pure module `lib/format.js` exports `format(text) -> { text, error }` and `FormatError`.
It parses the input once, derives the raw lines (FR-007) and the statement-start lines (FR-005) from the parse result, `blockComments` and its own string and annotation skip, computes each line's level in one pass, rewrites indentation, trailing whitespace and blank lines, then parses the result and compares the two models without line numbers (FR-003).
`package.json` exports it as `eventline-axi/format`; `lib/index.js` does not change.
A new `lib/commands/format.js` and a `format <target>` command in `bin/eventline-axi` print, `--write` or `--check` a file or a folder.
`scripts/build-site.js` builds `site/format.js` from `lib/format.js` with `./parser` and `./comments` resolved to `window.eventline`, so it bundles nothing but the formatter.
The modeling app loads it after `../eventline.js` and gains a Format button in the editor bar that applies the result as one undoable edit.
The guarantee models move to a shared fixture module, the examples are reformatted, and the docs, bench and performance standards gain the formatter.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22; the browser for `site/format.js`.
**Primary Dependencies**: none new; `commander` for the command, terser for the site build.
**Storage**: files only on the CLI side (`lib/commands/format.js`, `bin/`).
**Testing**: `npm test` from the root; a new `products/eventline/test/format.test.js` (library, raw-text probes, acceptance over every source), CLI cases in `test/cli.test.js` style in the same file, site cases in `test/site.test.js` and `test/playground.test.js`, the purity check in `test/api.test.js`.
**Target Platform**: Node CLI and the modeling app at `/eventline/app/`.
**Project Type**: library plus CLI plus static site, in the npm workspace under `products/eventline/`.
**Performance Goals**: `format` is P1, under 300 ms on the 50x model (131.6 kB), measured by a new format column in `node scripts/bench.js`; O(n log n) in characters at worst.
**Constraints**: the `lib/index.js` path stays pure and unchanged; `site/eventline.js` does not grow (63,197 bytes gzip on main, budget 64,000); `site/format.js` at most 4,000 bytes gzip; `lib/comments.js` and `lib/parser.js` do not change, so no P0 function changes and no P0 bench is required; docs one sentence per line, no em dashes; no version bump.
**Scale/Scope**: one new library module, one new command module, one command in `bin/`, the site build, the app, four examples, three docs, one shared fixture module, tests.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `lib/format.js` requires only `./parser` and `./comments`; `test/api.test.js` proves it pulls in no Node built-in; files are read and written only in `lib/commands/format.js` and `bin/` | pass |
| II. Model is the source of truth | the formatter draws nothing; its self-check proves the model is unchanged | pass |
| III. One implementation | the app runs the same `lib/format.js`, bundled by the same bundler against the same parser in `site/eventline.js`; `site/format.js` is rebuilt and a freshness test fails when it is stale | pass |
| IV. Performance | `parse`, `check` and the board are untouched; `site/eventline.js` does not grow; `format` gets a P1 budget block and a bench column | pass |
| V. Generated docs | no rule changes, so `RULES.md` is untouched; EVENTLINE-AXI.md and LANGUAGE.md gain one-sentence-per-line sections with no em dashes; no new file in `docs/` | pass |
| VI. Verified changes | test-first; goldens unchanged; site rebuilt; bench row in the PR | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/053-dsl-formatter/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── library.md
│   └── cli.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
products/eventline/lib/format.js                    # new: format(text), FormatError; P1 budget block
products/eventline/lib/commands/format.js           # new: print, --write, --check for a file or a folder
products/eventline/bin/eventline-axi                # format <target> [--write] [--check]
products/eventline/package.json                     # exports "./format": "./lib/format.js"
products/eventline/scripts/build-site.js            # bundle() takes an entry, a global and externals; builds site/format.js
products/eventline/site/format.js                   # generated
products/eventline/site/app/index.html              # <script src="../format.js"> after ../eventline.js; Format button in the editor bar
products/eventline/site/app/app.js                  # the Format action
products/eventline/site/app/editor.js               # exposes its single-step applyEdit to the app (whole-text replace)
products/eventline/scripts/bench.js                 # format ms column
products/eventline/examples/{billing,payment-webhook,rate-limiter,twitter-pure}.dsl   # reformatted
products/eventline/site/examples/*.dsl, site/twitter-pure.dsl                         # regenerated copies
products/eventline/docs/LANGUAGE.md                 # "Layout" section: the layout the formatter produces
products/eventline/docs/EXAMPLES.md, README.md      # quotes of reformatted examples, where any
products/eventline/EVENTLINE-AXI.md                 # the format command and the eventline-axi/format entry
products/eventline/PERFORMANCE-STANDARDS.md         # format in the P1 tier, the format.js bundle budget, audit rows
products/eventline/test/fixtures/guarantee/models.js   # new: MODELS and BROKEN, moved from guarantee.test.js
products/eventline/test/guarantee.test.js           # imports them; goldens unchanged
products/eventline/test/format.test.js              # new
products/eventline/test/api.test.js                 # purity check also loads lib/format.js
products/eventline/test/site.test.js                # format.js freshness and size budget
products/eventline/test/playground.test.js          # app script list gains ../format.js
```

**Structure Decision**: `lib/format.js` sits beside `lib/parser.js` and requires it, so Node and the bundler resolve the same files; the browser gets the parser from `window.eventline` instead of a second copy.
The command follows the `lib/commands/<name>.js` `run()` shape, but reads files itself because it formats parts, not the joined model.

## Algorithm (FR-005, FR-007, FR-008)

The reviewer's prototype (spec review, idempotent with no `FormatError` on `forms.dsl` and all 7 examples) is the reference; the implementation keeps its steps and fixes its cost and gaps:

1. Normalise `\r\n` and `\r` to `\n`; parse; on `ParseError` return `{ text: input, error }`.
2. Line starts array; `lineOf(offset)` by binary search.
3. Raw lines and opaque offset spans, collected into one array sorted by start:
   - block comments from `blockComments(text).spans`: lines after the opener's line through the closer's line are raw, the opener's line keeps its trailing whitespace;
   - multi-line strings, found by the formatter's own left-to-right skip, which ignores `//` comments and block-comment spans exactly as the bracket pass does;
   - annotation argument lists that span lines, plain or namespaced (`@name(` or `@ns.name(`), found by the same pass with its own paren match that skips strings and block comments: opaque from after `(` to before `)`, raw lines from the line after `(` through the line of `)`, and the `(` line keeps its trailing whitespace;
   - extension blocks from `model.extensionBlocks` (`line`, `endLine`): raw from the line after `{` through `endLine`, `{` line keeps trailing whitespace, opaque from after `{` to before the final `}`;
   - scenarios from `scenarios` of every command and read model: raw from the line after the head through the closing `}` line, opaque over the body.
4. Statement starts: the `line` of system, contexts, actors, services, workers, extension blocks, boundaries, read models, commands, policies and declared events. Context-body `{` lines are the context `line`s.
5. One pass over lines with a bracket stack of `{ level, ctx }` and a cursor into the sorted opaque spans, so each character is visited once:
   - leading closers (not on raw lines) pop the stack, and the line takes the popped opener's level (rule 1);
   - otherwise the level is the owner's level + 1, or 0 with no owner, plus 1 when the owner is none or a context `{` and the line is code that is not a statement start, not a context attribute and not comment-only (rule 3);
   - then the rest of the line counts brackets net, skipping strings, `//` comments where they may open, and opaque spans; text after an opaque span's end on the same line counts (rule 4);
   - a scenario head is not a statement start, so it gets the further-line level.
6. Comment-only lines take the level of the next code line, computed in one backward pass (not a forward scan per line); with no next code line, the level a code line would have there.
7. Output: raw lines verbatim; other lines re-indented, trailing whitespace trimmed unless kept, tabs in leading indentation dropped with the rest of it; runs of blank lines outside raw text collapse to one; leading and trailing blank lines dropped; one final `\n`.
8. Parse the result and compare `JSON.stringify({ ...m.toJSON(), declarations: m.declarations }, drop line and endLine)`; on failure return `{ text: input, error: new FormatError(...) }`.

The prototype's per-character `find` over all spans is O(n·k); the sorted cursor makes the pass linear after the O(k log k) sort.

## Bundle

`site/eventline.js` is not touched: `lib/index.js` does not change, so the bundle bytes stay 63,197 gzip.
`bundle(entry, global, externals)` gains two optional arguments: the global to assign (`eventline` by default) and a per-bundle map of resolved files to replacement sources, kept apart from the global `STUBS`.
`site/format.js` is `bundle(lib/format.js, 'eventlineFormat', { lib/parser.js: 'module.exports = window.eventline;', lib/comments.js: 'module.exports = window.eventline;' })`, which works because `window.eventline` already exports `parse`, `ParseError` and `blockComments`.
Estimate: 1.5 to 2 kB gzip, under the 4,000 budget; the PR reports the measured size.

## App

`site/app/index.html` gains a `Format` button in the editor bar (`.pg__bar`) and `<script src="../format.js">` right after `../eventline.js`.
`app.js` on click calls `eventlineFormat.format(textarea.value)`; on success with a changed text it replaces the whole text through the editor's single-step edit (select all, `execCommand('insertText')`), so one undo restores it and the usual input event re-checks and saves; on a `ParseError` it does nothing, since the editor already shows that error; on a `FormatError` it shows the message through the app's existing notice area.

## CLI

See [contracts/cli.md](./contracts/cli.md).
The command validates a folder with `folder.load(target)` first (each part parses alone, then the joined model), and a file with `parse`, before formatting anything, so an error writes nothing.
It takes no `--extension` and never reads sidecars.

## Review notes on the plan

1. `site/index.html` holds a hand-written listing of `examples/twitter-pure.dsl` that `test/site.test.js` compares line for line, leading whitespace included; it is updated to the reformatted example.
2. Docs that quote reformatted examples are updated: `README.md` (line 13), `docs/EXAMPLES.md` (line 40), `docs/INTERVIEW_SIMULATION.md` (line 511), and `docs/TWITTER-TRANSLATION.md` (lines 73 and 78) where they quote the example layout. `docs/LANGUAGE.md` code blocks that are complete models are reformatted with the formatter so they agree with the new Layout section; fragments that do not parse alone are left as written when reformatting would mislead, and the PR lists them. After the doc changes, `.documentation/project.json` is refreshed with docs-steward in maintain mode and its `root` is set back to `"."` before committing, as #97 established.
3. Externals are a per-bundle map passed to `bundle()`, separate from the global `STUBS`, so `site/eventline.js` stays byte-identical. The `site/format.js` freshness test runs `site/eventline.js` and then `site/format.js` in one `vm` context and compares `window.eventlineFormat.format` with `lib/format.js` on every example and every SC-006 raw-text probe.
4. Comment-only lines: (a) a comment with no code line after it takes the level of the innermost open bracket's body, 0 at the top level; (b) a comment just before a closer takes the body's level, one deeper than the closer; (c) "next code line" skips raw lines; (d) a line is comment-only when every non-space character is inside a comment, so `/* x */ A -> c()` is code. Each has a test.
5. App Format: `textarea.focus()` first; no `open(false)` completion popup; the edit replaces only the span between the common prefix and the common suffix of the old and new text, so it is one undo step without inserting the whole model; the caret stays on its line (same line index, column clamped); the button is disabled and the action a no-op while the playground is read-only (`setReadOnly`). A playground test covers the button where the existing setup allows.
6. A folder error from the joined-model parse maps its line back through the part list (`folder.load`'s `locate`) to `<file>: <message> (line N)` in that file's numbering, with a test.
7. Bench: the format column on 50x is run alternating with main and both tables go in the PR; the `site/format.js` size is enforced by `test/site.test.js`, not the bench.

## Complexity Tracking

| Choice | Simpler alternative | Why rejected |
|---|---|---|
| A second bundle `site/format.js` | export from `lib/index.js` | measured 944 bytes gzip over the 64,000 budget (spec Q1) |
| `bundle()` gains externals | a hand-written browser copy of `format.js` | two implementations would break Principle III |
