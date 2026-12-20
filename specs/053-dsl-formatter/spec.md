# Feature Specification: a formatter for .dsl models

**Feature Directory**: `specs/053-dsl-formatter`

**Created**: 2026-12-19

**Status**: Draft

**Input**: User description: "Issue #30 (https://github.com/bytesbybrandon/eventline/issues/30): Add a formatter for .dsl models. eventline can parse, check and draw a model, but it cannot format one. Models written by hand drift in indentation, spacing and blank lines, which makes diffs and reviews noisier than they need to be. Add `format(text) -> text` in `lib/`, pure and safe to bundle for the browser, like `parse`; `eventline-axi format <file|folder>` that prints the formatted model, with `--write` to rewrite files and `--check` to exit non-zero when a file is not formatted (for CI); and a Format action in the modeling app at `/eventline/app/`. Formatting never changes meaning: `parse(format(text))` equals `parse(text)`. It is idempotent: `format(format(text)) === format(text)`. Comments are kept and stay with the statement they belong to. Two-space indentation, matching the examples. A model that does not parse is returned unchanged, with the parse error. Open questions: how to lay out long guard edges and event field lists (one line until a width limit, or always one item per line), and whether blank lines between statements are normalised to one."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Format a model from the library (Priority: P1)

A tool author calls `format(text)` on a hand-written model whose indentation drifts (tabs, three spaces, flush-left continuation lines, trailing spaces) and gets back the same model laid out with two-space indentation.

```text
context Billing {
	description: Invoices
   Customer -> openInvoice(accountId: id)
--[default]-->  [invoice-opened { accountId }]   
}
```

becomes

```text
context Billing {
  description: Invoices
  Customer -> openInvoice(accountId: id)
    --[default]-->  [invoice-opened { accountId }]
}
```

**Why this priority**: every other surface (CLI, app) is a thin wrapper over this function, and the safety guarantees live here.

**Independent Test**: Call `format` on the messy model above and on every example, fixture and guarantee model, and compare parses.

**Acceptance Scenarios**:

1. **Given** any model that parses, **When** `format` runs, **Then** the parse of the result is equivalent to the parse of the input (FR-003).
2. **Given** the result of `format`, **When** `format` runs on it again, **Then** the text is byte-for-byte the same.
3. **Given** a model with `//` and block comments on their own lines, at the end of a line and inside brackets, **When** `format` runs, **Then** every comment is kept with its text unchanged, on the same statement as before.
4. **Given** a model that does not parse, **When** `format` runs, **Then** the text comes back unchanged together with the parse error.

---

### User Story 2 - Format and check files from the CLI (Priority: P1)

A modeler runs `eventline-axi format model.dsl` to see the formatted model, `--write` to rewrite it, and adds `eventline-axi format models/ --check` to CI so an unformatted file fails the build.

**Why this priority**: CI enforcement is what actually keeps diffs quiet.

**Independent Test**: Run the three forms on a messy file and on a folder of two files, one formatted and one not.

**Acceptance Scenarios**:

1. **Given** a messy file, **When** `format <file>` runs, **Then** stdout is the formatted model, the file is unchanged and the exit code is 0.
2. **Given** a messy file, **When** `format <file> --write` runs, **Then** the file holds the formatted model and a second run reports nothing to change.
3. **Given** a folder with one unformatted file, **When** `format <folder> --check` runs, **Then** the unformatted file is named on stdout, no file is written and the exit code is 1.
4. **Given** a file that does not parse, **When** any form runs, **Then** the parse error names the file and line on stderr, no file is written, and the exit code is 1.

---

### User Story 3 - Format in the modeling app (Priority: P2)

A modeler in the modeling app at `/eventline/app/` presses Format and the editor text is replaced by its formatted form, as one undoable edit.

**Why this priority**: the app already indents while typing; reformatting a pasted or old model is a convenience on top of the CLI.

**Independent Test**: Load a messy model in the app, press Format, then undo.

**Acceptance Scenarios**:

1. **Given** a messy model in the editor, **When** Format is pressed, **Then** the editor holds the formatted text and the board is unchanged.
2. **Given** a model with a parse error, **When** Format is pressed, **Then** the text is unchanged and the parse error is shown as it is today.
3. **Given** a formatted model, **When** undo is pressed, **Then** the previous text returns.

The app loads the formatter as its own small bundle, `site/format.js`, which reuses the parser already in `site/eventline.js` (FR-012).

---

### Edge Cases

- Tabs in indentation outside raw text become spaces; tabs inside a line are kept.
- Raw text (FR-007) is kept byte for byte, blank lines, tabs and trailing whitespace included:
  - `extension foo {  \n  a\n}` keeps the two spaces after `{`, the indentation of `  a` and the closing line, because the parser stores that text as `extensionBlocks[].text`.
  - `@acme.thing(\n  a\n  )`, `@note(hello\n  world)` and `@ops(owner=a,\n slo=b\n c)` keep every line after `(` through the line of `)`, the closing line's indentation included, because the parser keeps annotation arguments as written; the annotation's own first line is indented as usual.
  - A scenario body and its closing `}` line are kept as written, a blank-line run inside it included, because the parser stores the body as `scenarios[].text`. A bracket in its prose, such as `Given a (draft`, opens nothing. The scenario head itself sits one level deeper than the command or read model it follows.
- `system` and context attribute values run to the end of their line and are never joined or split.
- Inside brackets, `//` and a block comment open only after whitespace, an opener or a comma, so the formatter never adds or removes the character before one.
- A comment on a line of its own takes the level of the next code line; at the end of the file, or before a closing bracket, it takes the level the next code line would have, as FR-005 computes it.
- A folder part is formatted alone, as `folder.load` already parses each part alone to name the file of a parse error.
- `\r\n` line endings become `\n`, and the result ends with exactly one line break.
- An empty model, or one holding only comments, formats to itself with its trailing whitespace removed.

## Clarifications

### Session 2026-12-19

- Q: Where does `format()` live, given that bundling it in `site/eventline.js` measured 944 bytes gzip over budget? → A: A pure `lib/format.js` as its own entry `eventline-axi/format`, not exported from `lib/index.js`; the CLI uses it and the app loads a second bundle `site/format.js` that reuses the parser in `site/eventline.js`.
- Q: How much does the formatter normalise, and how are long guard edges and field lists laid out? → A: Layout only: leading indentation, trailing whitespace, blank lines and the final line break; line breaks and spacing inside a line stay as written.
- Q: Are blank lines normalised? → A: A run of blank lines becomes one, and leading and trailing blank lines are dropped; equivalence ignores line numbers.
- Q: What does `format <folder>` print with neither flag? → A: Each file's formatted text in name order, each after a `// <file name>` comment line.
- Q: What does the library function return? → A: `{ text, error }`, error the `ParseError` or null; it never throws.
- Q: Are the shipped examples reformatted here? → A: Yes, with a test that every example is already formatted.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A pure function `format(text)` MUST return `{ text, error }`. `error` is null on success, the `ParseError` when the input does not parse, or a `FormatError` when the self-check of FR-003 fails; in both error cases `text` is the input unchanged. `format` MUST NOT throw and MUST touch no file or network. `FormatError` is exported from `lib/format.js` beside `format`, and its message says the formatter would have changed the model and asks for a bug report.
- **FR-002**: Outside raw text (FR-007), `format` MUST change layout only: the indentation at the start of each line, trailing whitespace, blank lines and the final line break. It MUST NOT move a line break, join or split lines, or change spacing inside a line. Long guard edges and event field lists keep the line breaks they were written with.
- **FR-003**: When the input parses, `format` MUST parse its own result and compare it with the parse of the input as `{ ...model.toJSON(), declarations: model.declarations }` (the shape `test/guarantee.test.js` pins), serialised with every `line` and `endLine` key removed, because blank-line normalisation moves lines. When the result does not parse or does not compare equal, `format` MUST return the input unchanged with a `FormatError`, so a formatter bug can never change a model.
- **FR-004**: `format(format(text))` MUST equal `format(text)` for every input.
- **FR-005**: Indentation MUST be two spaces per level, computed per line outside raw text:
  1. A line that starts with one or more closers takes exactly the level of the line that opened the last bracket those closers close, and never an extra level for a further line of a statement. This holds at every depth, so a context's `}`, a top-level `]` and a `} @cache(...)` line sit at their opener's level.
  2. Any other line has an owner: the innermost bracket `{`, `(` or `[` still open at the start of the line. A line whose owner is none sits at level 0; any other line sits one level deeper than the line that opened its owner.
  3. When the owner is none or a context body's `{`, the line is a statement line. A statement line that starts a statement, or is a context attribute (`name: value`, as `parseContext` reads it, such as `description:`, `role:` or `publishes:`), gets no extra level; every further line of the same statement gets one extra level. Statement starts are the `line` of every element the parser returns: system, contexts, actors, services, workers, extension blocks, boundaries, read models, commands, policies and event declarations. A scenario head is a further line of the command or read model above it, one level deeper than its start; its body and closing line are raw (FR-007).
  4. Brackets count net: a line that opens two brackets and closes one leaves one open for the lines after it. Brackets inside strings and comments never count. Inside raw text (FR-007) nothing counts until the closer that ends it; text after that closer on the same line counts as usual, so `  b) --[default]--> [` opens a bracket after the annotation's `)`.
  5. A comment-only line takes the level of the next code line, as stated in Edge Cases.
- **FR-006**: Every comment MUST be kept with its text unchanged and on the same line as the code it shares a line with.
- **FR-007**: Raw text MUST stay byte for byte, every line of it, blank lines, tabs and trailing whitespace included, and is opaque to bracket counting (FR-005):
  - an extension block, from the whitespace after its `{` through its closing `}` line inclusive;
  - the argument list of any annotation, plain or namespaced, that spans lines (`@note(hello\n  world)`, `@ops(owner=a,\n slo=b\n c)`, `@acme.thing(\n  a\n  )`), from the whitespace after its `(` (the rest of the opening line, trailing whitespace included, as for an extension block's `{`) through the line of its `)`; the annotation's first line keeps its normal indentation;
  - a scenario body, from the line after its head through its closing `}` line inclusive;
  - a block comment, and a string that spans lines.
  The formatter MUST find extension blocks and scenarios from the parse result (`extensionBlocks`, `scenarios`) and block comments from `blockComments` in `lib/comments.js`. Annotation argument lists and multi-line strings it finds with its own small bracket and string skip in `lib/format.js`, which reads strings as `lib/comments.js` does. `lib/comments.js` MUST NOT change, and `site/eventline.js` MUST NOT grow. A blank-line run inside raw text is not collapsed (FR-008).
- **FR-008**: Outside raw text, a run of blank lines MUST become one blank line, and blank lines at the start and end of the model MUST be dropped.
- **FR-009**: `eventline-axi format <file|folder>` formats `.dsl` files only. A folder is first loaded with `lib/folder.js` as every other command loads it; sidecars and `--extension` modules are never formatted or printed. With no flag, a file prints its formatted text to stdout; a folder prints, for each `.dsl` file in name order, a `// <path relative to the folder>` line and then that file formatted, with one blank line between sections. Each section is its file formatted, nothing more. `--write` rewrites each file whose text changes and prints those files' names to stdout, one per line. The print form and `--write` exit 0 on success, for a file and for a folder. `--check` writes nothing: when every file is formatted it prints nothing and exits 0; otherwise it prints each unformatted file's name to stdout, one per line, and exits 1. Errors go to stderr: a parse error in any part, or in the joined folder model, names the file and line, and a `FormatError` names the file; in either case no file is written, in any mode, and the exit code is 1.
- **FR-010**: The modeling app MUST offer a Format action that replaces the editor text with `format`'s result as one undoable edit. On a `ParseError` it leaves the text unchanged and the parse error shows as it does today; on a `FormatError` it leaves the text unchanged and shows the error's message.
- **FR-011**: EVENTLINE-AXI.md MUST document the command and the library entry, and `docs/LANGUAGE.md` MUST state the layout the formatter produces. Docs stay one sentence per line with no em dashes.
- **FR-012**: `format` MUST live in a pure `lib/format.js`, NOT exported from `lib/index.js`, and `package.json` `exports` MUST gain `"./format": "./lib/format.js"`. The CLI MUST use it. `test/api.test.js`'s purity check MUST cover `lib/format.js`. `scripts/build-site.js` MUST build `site/format.js` from it for the modeling app:
  - it uses `window.eventline.parse` for parsing and the self-check and MUST NOT bundle the parser;
  - when it needs a scanner piece `window.eventline` does not expose, it bundles only that small module, such as `lib/comments.js`, and `site/eventline.js` MUST NOT grow;
  - `site/app/index.html` loads it right after `../eventline.js`, and only the app loads it; the script list in `test/playground.test.js` gains it;
  - a test MUST fail when `site/format.js` is stale, as the test for `site/eventline.js` does;
  - it MUST stay at or under 4,000 bytes gzip, enforced by a test; the prototype measured 1,161 bytes gzip for the formatter alone and 1,606 for `lib/comments.js`.
  `site/eventline.js` MUST stay at or under 64,000 bytes gzip. The PR reports both sizes.
- **FR-013**: The shipped examples MUST be reformatted with `format` in this PR, and a test MUST assert that every example is already formatted. The reformatting changes indentation only and no line count, so no guarantee golden changes; any quote of an example in the docs MUST be updated to match.
- **FR-014**: No version bump; the release note goes in the PR body. The change is a minor release: a new command and a new library entry.
- **FR-015**: `format` is a P1 function (< 300 ms) and carries a P1 budget block. `scripts/bench.js` MUST gain a format row on the 50x model, and PERFORMANCE-STANDARDS.md lists it in the P1 tier.
- **FR-016**: The guarantee models (`MODELS`) and the parse-error texts (`BROKEN`) MUST move out of `test/guarantee.test.js` into a shared fixture module under `test/fixtures/` that the guarantee test and the format test both import, with no change to any golden.

### Key Entities

- **Format result**: `{ text, error }`, error null, a `ParseError` or a `FormatError` (FR-001).
- **Raw text**: a span of the input the parser keeps as written, and whose bytes the formatter never changes (FR-007).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: One acceptance test runs `format` on every model in `examples/`, every `.dsl` file under `test/fixtures/`, every guarantee model from the shared fixture module of FR-016 (`MODELS`, the inline ones included, and `BROKEN`, which MUST come back unchanged with their `ParseError`) and the messy model of US1, and asserts equivalence under FR-003, no `FormatError`, and idempotence under FR-004 for each. The list is read from those sources, so a new example or fixture is covered without editing the test.
- **SC-002**: A test model with comments in every position the comment scanner knows keeps every comment's text and line partner.
- **SC-003**: `npm test` passes from the root with every guarantee golden unchanged.
- **SC-004**: `format --check` exits 1 and names the file on an unformatted file, and prints nothing and exits 0 on a formatted one.
- **SC-005**: `format` on the 50x model (131.6 kB) takes under 300 ms, its two parses included, in the format row of `node scripts/bench.js`; the PR gives the row.
- **SC-006**: `extension foo {  \n  a\n}`, `@acme.thing(\n  a\n  )`, `@note(hello\n  world)`, `@ops(owner=a,\n slo=b\n c)`, `event a { x } @note(hello   \n  world)` and `@acme.thing(  \n  a\n  )` each format with no error and keep the bytes of their raw lines exactly, each in its own test, and a scenario whose prose holds `Given a (draft` formats with no error, its body unchanged and the lines after it at their right level.
- **SC-007**: Every context and top-level closing line of the shipped examples, such as rate-limiter's `]` and `} @cache(...)` and billing's context `}`, sits at the level of the line that opened it after formatting.
