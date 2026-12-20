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
3. **Given** a folder with one unformatted file, **When** `format <folder> --check` runs, **Then** the exit code is non-zero, the unformatted file is named and no file is written.
4. **Given** a file that does not parse, **When** any form runs, **Then** the parse error names the file and line, the file is not written, and the exit code is non-zero.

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

- Tabs in indentation become spaces; tabs inside a line are kept.
- A line that starts inside a multi-line string, a block comment or an extension block body is kept byte for byte, trailing spaces included, because the parser keeps that text as written.
- The arguments of a namespaced annotation `@ns.name(...)` are kept as written, because the parser hands them to the extension raw.
- A scenario body keeps its lines' relative indentation; the whole body moves by one amount so its least indented line sits one level inside the scenario, because the parser stores the body dedented by its smallest indent. Its closing `}` stays alone on its line.
- `system` and context attribute values run to the end of their line and are never joined or split.
- Inside brackets, `//` and a block comment open only after whitespace, an opener or a comma, so the formatter never adds or removes the character before one.
- A comment on a line of its own takes the indentation of the code line after it.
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

- **FR-001**: A pure function `format(text)` MUST return the formatted model and a parse error or null. It MUST NOT throw on a model that does not parse, and MUST touch no file or network. It MUST return `{ text, error }`, where `error` is the `ParseError` or null.
- **FR-002**: `format` MUST change layout only: the indentation at the start of each line, trailing whitespace, blank lines and the final line break. It MUST NOT move a line break, join or split lines, or change spacing inside a line. Long guard edges and event field lists keep the line breaks they were written with.
- **FR-003**: The parse of `format(text)` MUST equal the parse of `text`, compared as the model's JSON with `line` and `endLine` removed, when the input parses. `format` MUST verify this itself and return the text unchanged with an error when it does not hold, so a formatter bug can never change a model.
- **FR-004**: `format(format(text))` MUST equal `format(text)` for every input.
- **FR-005**: Indentation MUST be two spaces per level. A line inside `{ }`, `( )` or `[ ]` sits one level inside the line that opened the bracket, and a closing bracket at the start of a line sits at that line's level. Inside a context body or at the top level, the first line of a statement sits at the body's level and every further line of the same statement one level deeper.
- **FR-006**: Every comment MUST be kept with its text unchanged and on the same line as the code it shares a line with.
- **FR-007**: Text the parser keeps as written MUST stay byte for byte: lines inside multi-line strings, block comment bodies, extension block bodies and namespaced annotation arguments; scenario bodies keep their relative indentation (Edge Cases).
- **FR-008**: A run of blank lines MUST become one blank line, and blank lines at the start and end of the model MUST be dropped. Blank lines inside a verbatim region (FR-007) stay as written.
- **FR-009**: `eventline-axi format <file|folder>` MUST print the formatted model to stdout as DSL text, with `--write` to rewrite each file that changes and `--check` to write nothing and exit 1 when any file is not formatted, naming each such file. A parse error MUST name the file and line on stderr, leave the file untouched and exit 1. A folder with neither flag MUST print each `.dsl` file's formatted text in name order, each after a `// <file name>` comment line, so the output is itself a valid model equivalent to the folder.
- **FR-010**: The modeling app MUST offer a Format action that replaces the editor text with `format`'s result as one undoable edit, and leaves the text unchanged when the model does not parse.
- **FR-011**: EVENTLINE-AXI.md MUST document the command and the library function, and `docs/LANGUAGE.md` MUST state the layout the formatter produces. Docs stay one sentence per line with no em dashes.
- **FR-012**: `format` MUST live in a pure `lib/format.js`, published as its own package entry `eventline-axi/format` and NOT exported from `lib/index.js`. The CLI MUST use that entry. `scripts/build-site.js` MUST build `site/format.js` from it for the modeling app, reusing the parser and comment scanner already in `site/eventline.js` rather than bundling them again, and only the app MUST load it. `site/eventline.js` MUST stay at or under 64,000 bytes gzip; the PR reports its size before and after, and the gzip size of `site/format.js`.
- **FR-013**: The shipped examples MUST be reformatted with `format` in this PR, and a test MUST assert that every example is already formatted. The reformatting changes indentation only and no line count, so no guarantee golden changes; any quote of an example in the docs MUST be updated to match.
- **FR-014**: No version bump; the release note goes in the PR body. The change is a minor release: a new command and a new library function.

### Key Entities

- **Format result**: the formatted text and a parse error or null (FR-001).
- **Verbatim region**: a span of the input whose bytes the formatter never changes (FR-007).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: One acceptance test runs `format` on every model in `examples/`, every `.dsl` file under `test/fixtures/`, every model in `test/guarantee.test.js` (its `MODELS`, the inline ones included, and its `BROKEN` texts, which MUST come back unchanged with their parse error) and the messy model of US1, and asserts equivalence under FR-003 and idempotence under FR-004 for each. The list is read from those sources, so a new example or fixture is covered without editing the test.
- **SC-002**: A test model with comments in every position the comment scanner knows keeps every comment's text and line partner.
- **SC-003**: `npm test` passes from the root with every guarantee golden unchanged.
- **SC-004**: `format --check` exits 1 on an unformatted file and 0 on a formatted one.
- **SC-005**: `format` on a 30 kB model takes under 50 ms, including its two parses, measured with `node scripts/bench.js` or a one-off timing in the PR.
