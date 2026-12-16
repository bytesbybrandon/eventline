# Research: block comments

## R1: One comment scanner or one per surface

- **Decision**: one pure function, `blockComments(text)` in `lib/comments.js`, decides every block comment for the parser and for every editor feature.
- **Rationale**: Principle III asks the site and the CLI to agree about what a model means, and FR-007 asks the editor's comment ranges to match the parser's. With one function they match by construction, and the agreement test checks that the parser actually honours the spans.
- **Alternatives considered**: guards written into `Scanner.ws()`, `balanced()` and the context attribute read, plus a second scanner in `site/playground.js` kept equal by a test. Rejected: two implementations of the same rule, the drift Principle III forbids.

## R2: How the scanner knows the regime

- **Decision**: a single left-to-right pass with a small stack, using the same syntax the parser uses to switch regimes:
  - token regime at the top level and inside a context body: `//` runs to the line end, `"` opens a string, `/*` opens a block anywhere;
  - a `{` that follows `context Name` pushes a context body (token regime); any other `(`, `{` or `[` pushes bracket regime until its partner, where `/*` and `//` open only at a line start or after whitespace, `(`, `{`, `[` or `,`, and strings are skipped;
  - `scenario "name" {` at the end of a line switches to a scenario body until a line that is only `}`, as `parseScenario` reads it; a body with no line matching the parser's `STEP_START` is prose and has no comments, quotes included; in a typed body each step line is read as one line in bracket regime inside its `[ ]` and `( )`, so a block in a step closes on that line or the step's bracket stays open and the parser reports it as today;
  - in a context body, `name:` at a token boundary starts an attribute value to the line end, where `/*` and `//` open only at the value start or after whitespace; a block that runs past the line end continues the value to the end of the line where it closes; `"` opens a string in the value, and `/*` inside it is never a comment, because the spec says so for every string (`//` in an attribute value keeps today's quote-blind rule, unchanged);
  - each regime is its own small function, so no function goes over the P0 CC target of 8 (PERFORMANCE-STANDARDS.md); the pass itself only dispatches.
- **Rationale**: these are the points where the parser itself changes how it reads text (the statement word `context`, `scenario` with its head, `name:` at a statement position in a context body) (`ws()`, `balanced()`, `parseScenario`, the context attribute regex), so the scanner follows the grammar rather than guessing.
- **Risk and its test**: the scanner's regime tracking can drift from the parser. The tests are differential: for each regime, parsing a text with blocks equals parsing the same model written by hand without them, with the line breaks kept, comparing the parsed models as JSON with whitespace runs inside strings squashed, because a masked block leaves spaces in fields kept as written (a field list's raw text, for one) where a deleted one leaves none; text valid today (the SC-001 set) parses unchanged; prose containing `/*`, `*/` and an odd `"`, and `src/*.dsl` in a bracket value, an attribute value and a string, parse as written. Because the editors call the same function, the editor-agreement test of FR-007 checks that painted spans equal `blockComments` spans on the fixture set, and the differential tests check that those spans are what the parser honours.
- **Alternatives considered**: a plain `/\/\*[\s\S]*?\*\//` over the text outside strings. Rejected: it would comment out `src/*.dsl` in values and misread quotes in scenario prose.

## R3: Teaching the parser about the spans

- **Decision**: when the text contains `/*`, `parse` builds a masked copy with every span replaced by spaces of the same length, line breaks kept, and parses that.
- **Rationale**: offsets and line starts are unchanged, so `lineAt`, `endLine`, `balanced()`, sub-scanner line offsets and every lookahead form (NAMED forms, `policy Name =`, `event` declarations, `every`, `cron`, `readmodel from [`, the scenario head, `keywordBracket`, `in Boundary(`, `reject CODE`, the `(` after `-> name`, `from [`) read through a block without one change each. `endLine` already walks back over blank lines, so a trailing block is outside the range (FR-005). Without `/*` the parser sees the original string, so output is unchanged (FR-006).
- **Alternatives considered**: a `/*` branch in `ws()` and `balanced()` plus a comment-aware head view for each lookahead form. Rejected: about a dozen touch points, each a chance to miss one, and the regime logic would be duplicated from R2.

## R4: Error text and placement

- **Decision**: `blockComments` returns the offset of an unclosed opener, and `parse` throws `Unclosed "/*"` at that opener's line before parsing. `fail()` quotes the original text, not the masked one, so a "found" snippet shows what the writer wrote. A stray `*/` is not a span, so it reaches the parser and keeps today's error.
- **Rationale**: matches FR-004 and today's `Unclosed "{"` wording. An unclosed block swallows the rest of the model, so any error the parser would find after it (a command whose branches were swallowed, for one) misleads.
- **Alternatives considered**: parsing first and reporting the unclosed block only if nothing else fails. Rejected: for the reason above, the first error would usually be a consequence of the open block.

## R5: Context attribute values

- **Decision**: the attribute read keeps its regex on the masked text. When a span starts inside the value and ends past the line end, the read extends to the end of the line holding `*/`, and the value is the masked text with each span's run of whitespace collapsed to one space at the join (`core /* x */ extra` gives `core extra`; a block from line 1 closing before ` b` on line 2 gives `a b`).
- **Rationale**: FR-002's attribute rule; the scanner advances past the block, so the next line never parses comment text, and the masked newlines keep later lines counted.
- **Alternatives considered**: leaving the value cut at the first line break. Rejected: the text after `*/` would parse as a statement.

## R6: Editor cost (FR-014)

- **Decision**: each editor script memoizes `blockComments` for the last text (one entry). The playground's paint, completion's `suggest` and editing's `plain`/`isCode` see the same textarea value, so the O(t) scan runs once per edit in each script and each further call is O(1) plus an O(log B) binary search for the caret. The budget blocks become O(L + log B) per call with O(t) once per edit, measured in the build on the 30 kB bench model.
- **Rationale**: the caret-in-block question needs earlier lines; a shared map answers it without rescanning on every keystroke.
- **Alternatives considered**: a native backward search for the last `/*` and `*/` before the caret. Rejected: it cannot tell a value like `src/*.dsl` or a string from a comment, so completion would go quiet in the wrong places.
- **Loading**: `site/app/complete.js` already takes `root.eventline` (the bundle) in the browser and `lib/keywords.js` in Node. `site/app/editing.js` has no dependency today; it gains `blockComments` the same way, `require('../../lib/comments.js')` in Node and `root.eventline` in the browser, where `site/app/index.html` loads `eventline.js` before both. The playground on the home page paints `//` only, as today, until the bundle loads, and repaints when it arrives.
- **Scenario text**: `parseScenario` reads typed steps from the masked text and stores the scenario `text` from the original, so a block in a step is kept in the stored text as written, as `//` is.

## R7: Editor painting

- **Decision**: `paintMirror` gets the spans, paints each span as `t-cm`, and hands `hlLine` each line with spans blanked, so keyword, event and string tokens around a block color as they do around nothing. The `event` entry's `after` pattern in `lib/keywords.js` also accepts `/*` where it accepts `//`, as FR-007 asks, and `node scripts/build-site.js` regenerates `HEAD`; the docs grammar reads the same pattern. An unclosed block paints to the end of the text. `rangesOf` tests each masked line, so an event named only in a comment is not selected.
- **Rationale**: FR-007; `test/keywords.test.js` keeps passing because the parser accepts the same declarations.
- **Out of scope**: `nodeAtCaret` picks an event by the word under the caret even inside a comment, as it does inside `//` today; the spec does not ask to change it.

## R8: Docs grammar

- **Decision**: a `comment.block.eventline` rule with `begin: "/\\*"`, `end: "\\*/"`, included before `string`.
- **Rationale**: TextMate rules cannot track the bracket and attribute regimes; the docs samples are written by us and none has an unquoted `/*`. `eventline-source.mjs` recognizes samples by shape per line and by the real parser, so it needs no change; a test confirms a sample with a block comment is still recognized.
- **Alternatives considered**: a look-behind guard. Rejected: it would still be wrong at token boundaries after a name.

## R9: Benchmark

- **Decision**: five runs of `node scripts/bench.js` before (taken on main) and five after, on the same machine; medians of the parse and loop columns at 50x compared; plus a one-off timing of the 50x model with a block comment inserted between each pair of statements, which passes when its parse median is within 10% of the plain 50x parse median.
- **Amended 2026-12-16** (owner, option a): the timing passes when one header block keeps the parse median within 10% of the plain parse and block comments add under 1 ms at the 30 kB size; a block before every statement costs about 30% at 50x, recorded in the spec Clarifications.
- **Rationale**: run-to-run spread is about 30%; medians of five are the comparison the spec sets.

## R10: Node minimum for the docs site

- **Decision**: `"engines": { "node": ">=22.23.4" }` in `docs-site/package.json` and in the lockfile root `packages[""]`, edited by hand rather than by `npm install`, plus one CONTRIBUTING.md line under Standards.
- **Rationale**: astro 7.5.2's own `engines` in the lockfile; the lane does not run npm install.

## R11: Public API and architecture docs

- **Decision**: `lib/index.js` exports `blockComments` only; `maskComments` stays internal to `lib/`, and each editor script keeps its own one-entry memo over `blockComments` (owner decision at plan review). `docs/ARCHITECTURE.md` gets a row for `lib/comments.js`.
- **Rationale**: the bundle exposes `lib/index.js` as `window.eventline`, which is how the editors reach the scanner; a memo is a site concern, not part of the API; `test/api.test.js` does not pin the export list.

## R12: Version

- **Decision**: minor, set at merge; release note in the PR body.
- **Rationale**: new syntax, no output change for existing models.
