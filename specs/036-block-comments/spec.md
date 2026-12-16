# Feature Specification: Block comments that span several lines

**Feature Directory**: `specs/036-block-comments`

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "Issue #137 (https://github.com/bytesbybrandon/eventline/issues/137): a model can only comment one line at a time, with `//` on every line; add block comments that can span several lines, decide the syntax, where a block may start and end, nesting, the error for an unclosed block, keep every reported line number right, and update the editors, the docs grammar and docs/LANGUAGE.md; models without `/*` parse exactly as today. Folds in issue #141 (https://github.com/bytesbybrandon/eventline/issues/141): state the Node version the docs site needs, with an `engines` field in `docs-site/package.json` and a line in CONTRIBUTING.md."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Write a note that spans several lines (Priority: P1)

A modeler writes a longer note above a command, or switches off a block of model while trying an idea, without putting `//` on every line.
The parser skips the whole block and the model checks and draws as if the block were not there.

**Why this priority**: this is the ask of the issue; today `/*` stops the parse with `Expected a statement, found "/* ..."`.

**Independent Test**: Parse a model with a block comment between statements, one inside a bracket list, and one that comments out a whole command; compare with the same model with those parts deleted.

**Acceptance Scenarios**:

1. **Given** a block comment of several lines between two statements, **When** the model is parsed, **Then** the model equals the model with the comment removed.
2. **Given** a block comment that wraps a whole command, **When** the model is checked and drawn, **Then** the command is absent from the findings and the board.
3. **Given** a block comment inside `[ ... ]`, `( ... )` or `{ ... }` of a statement, **When** the model is parsed, **Then** the facts, parameters or fields are those written outside the comment.
4. **Given** `/*` inside a quoted string, such as `"src/*.dsl"`, **When** the model is parsed, **Then** the string keeps `/*` and nothing is commented out.
5. **Given** a model with no `/*` in it, **When** it is parsed, checked and drawn, **Then** every output is byte-for-byte what it is today.

---

### User Story 2 - Line numbers stay right after a block comment (Priority: P1)

A modeler reads a parse error, a finding, or follows an `@link` or a board selection back to the source, in a model that has block comments.
Every line number points at the line as written in the file.

**Why this priority**: a wrong line number after a comment sends the reader to the wrong statement, which is worse than no comment support.

**Independent Test**: Put a block comment of several lines before, inside and after statements, then compare the reported lines of parse errors, findings, `line`/`endLine` of commands, read models and policies, and the source ranges `@link` and the board use, against the file.

**Acceptance Scenarios**:

1. **Given** a block comment of five lines above a command with an error, **When** the model is parsed, **Then** the error names the command's own line.
2. **Given** a block comment of several lines inside a command's `on [ ... ]` list followed by a bad fact, **When** the model is parsed, **Then** the error names the line of the bad fact.
3. **Given** a finding on a statement below a block comment, **When** `validate` runs, **Then** the finding names the statement's line.
4. **Given** a block comment right after a command, read model or policy, **When** the source ranges are built, **Then** the range of that statement ends at its own last line and does not include the comment, as with a trailing `//` today.
5. **Given** a folder model whose second file has a block comment, **When** a finding is located, **Then** it names the right file and line.

---

### User Story 3 - Get told where an unclosed block comment opened (Priority: P1)

A modeler opens `/*` and forgets `*/`.
The parser says so and names the line where the block opened, not the end of the file.

**Why this priority**: an unclosed block silently swallows the rest of the model, so the error must point at its start.

**Independent Test**: Parse a model with `/*` on line 4 and no `*/`.

**Acceptance Scenarios**:

1. **Given** `/*` on line 4 with no `*/` after it, **When** the model is parsed, **Then** the parse fails with `Unclosed "/*"` naming line 4.
2. **Given** a folder model whose first file opens `/*` and never closes it, **When** the folder is loaded, **Then** the error names that file and the opening line, and the block does not run on into the next file.

---

### User Story 4 - See block comments in the editors and the docs (Priority: P2)

A modeler types a block comment in the playground or the app and sees every line of it in the comment color.
A reader of the docs sees block comments highlighted in code samples and described in docs/LANGUAGE.md.

**Why this priority**: the language change is usable without it, but a comment that looks like code in the editor misleads.

**Independent Test**: Type a block comment of three lines in the playground; open a docs page whose sample has one.

**Acceptance Scenarios**:

1. **Given** a block comment of three lines in the playground or the app, **When** the editor paints, **Then** all three lines show in the comment color and nothing after `*/` does.
2. **Given** a docs code sample with a block comment, **When** the docs site builds, **Then** the block is scoped as a comment by `docs-site/src/code/eventline-grammar.mjs`.
3. **Given** docs/LANGUAGE.md, **When** a reader looks up comments, **Then** "Strings, comments and repeated blocks" describes block comments and the normative grammar shows the comment syntax.
4. **Given** the caret inside a block comment in the playground or the app, **When** the modeler types, **Then** completion offers nothing and brackets and quotes are not auto-paired, as after `//` today.
5. **Given** an event name written only inside a block comment, **When** that event is selected on the board, **Then** the commented lines are not highlighted as its source.

---

### User Story 5 - Know the Node version the docs site needs (Priority: P3)

A contributor on an older Node 22 builds `docs-site/` and learns the minimum before astro refuses.

**Why this priority**: a small fix folded in from #141; CI is unaffected because it uses the newest 22.x.

**Independent Test**: Read `docs-site/package.json` and CONTRIBUTING.md.

**Acceptance Scenarios**:

1. **Given** `docs-site/package.json`, **When** a contributor runs `npm install` there on Node older than 22.23.4, **Then** npm warns with the `engines` minimum.
2. **Given** CONTRIBUTING.md, **When** a contributor reads it, **Then** one line says the docs site needs Node 22.23.4 or newer while the tests and the CLI do not.

---

### Edge Cases

- `/*` after `//` on the same line is part of the line comment and opens nothing.
- `//` and `"` inside a block comment are plain comment text: a quote inside a block does not open a string.
- A `*/` with no open block keeps today's error, `Expected a statement, found "*/..."`, where a statement is expected.
- `/*` inside a block comment is comment text; blocks do not nest, and the first `*/` closes the block.
- Unquoted values that contain `/*` today, such as a glob in a `system` attribute (`paths: src/*.dsl`): `/*` there follows a non-space character, so it is not a comment and the value is kept as today. No example, fixture or docs sample on main has an unquoted `/*` or `*/`.
- `/*` inside a scenario body, which is kept as written today (a `//` there is kept too): it stays scenario text as written, as `//` does. A block comment inside a typed step line (`given [ ... ]`) follows the bracket rule.
- A block comment between a statement keyword and its name, such as `event /* note */ item-added { id }`: the statement forms that look ahead with a pattern (`event` declarations, `policy Name =`, `every`, `cron`, `readmodel from`) must read through it, since a block may go wherever whitespace may.
- A block comment cannot span two files of a folder model, because each file is parsed alone first.
- A block comment that opens and closes on one line, between tokens: `-> add(/* qty */ id)`.
- Windows line endings inside a block comment count as one line each, as they do elsewhere.

## Clarifications

### Session 2026-12-16

- Q: What is the syntax? → A: `/* ... */`.
- Q: Where may a block comment start and end? → A: Wherever `//` may start, with the same guard: at the start of a line or after whitespace, `(`, `{`, `[` or `,`, never inside a quoted string; it closes at the first `*/`.
- Q: Do blocks nest? → A: No; the first `*/` closes the block.
- Q: What does an unclosed block report, and a stray `*/`? → A: `Unclosed "/*"` at the line where the block opened; a stray `*/` keeps today's error.
- Q: Is a block comment after a statement part of its source range? → A: No, as with a trailing `//` today.
- Q: Which editor and docs surfaces change? → A: All: playground and app highlighting, completion and auto-pairing quiet inside a block, event-name selection ignores commented lines, a `comment.block` rule in the docs grammar, and docs/LANGUAGE.md (comments section and the section 8 grammar).
- Q: Are block comments stripped from scenario prose? → A: No; scenario bodies stay as written, as `//` does there today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The parser MUST accept a block comment written as `/* ... */` that spans one or more lines, and treat it as whitespace.
- **FR-002**: A block comment MUST open at `/*` only at the start of a line or after whitespace, `(`, `{`, `[` or `,`, the same guard `//` has inside brackets, never inside a quoted string, and close at the first `*/`. Inside a block, `//`, `"` and `/*` are plain comment text. A block may go wherever whitespace may, including inside a statement between tokens, and the statement forms that look ahead with a pattern MUST read through it. Block comments are not recognized inside scenario bodies, which stay as written, with the same care `//` takes for `https://` and `db://` in values.
- **FR-003**: Block comments MUST NOT nest: the first `*/` closes the block.
- **FR-004**: A block comment that is never closed MUST stop the parse with an error naming the line where it opened, worded `Unclosed "/*"` as today's `Unclosed "{"`. A `*/` outside a block MUST keep today's parse error.
- **FR-005**: Every line number the tools report MUST stay the line as written after a block comment: parse errors, findings, the `line` and `endLine` of commands, read models and policies, the `@link` and source ranges the diagrams and the board use, and the file and line a folder model locates. Text the parser takes from inside `( )`, `{ }` or `[ ]` MUST keep the line breaks of any block comment in it, so line counts inside a statement stay right. A block comment after a statement MUST NOT be part of that statement's `endLine` or source range, as with a trailing `//`.
- **FR-006**: A model with no `/*` in it MUST parse to exactly the model it parses to today, and every existing test and guarantee golden MUST pass unchanged.
- **FR-007**: The playground and app editor highlighting (`site/playground.js`, used by both), the docs grammar (`docs-site/src/code/eventline.tmLanguage.json`, loaded through `eventline-grammar.mjs`), and docs/LANGUAGE.md (the "Strings, comments and repeated blocks" section, the normative grammar in section 8) MUST show and describe block comments. Completion (`site/app/complete.js`) and auto-pairing (`site/app/editing.js`) MUST stay quiet inside a block comment, and event-name selection (`rangesOf` in `site/playground.js`) MUST ignore commented text, as each does after `//` today.
- **FR-008**: The parser's header comment in `lib/parser.js` MUST describe block comments beside `//`.
- **FR-009**: The parse functions are P0: `node scripts/bench.js` MUST be run before and after, both tables go in the PR, and the 50x parse time MUST stay within the run-to-run spread of the before runs.
- **FR-010**: `site/eventline.js` MUST stay under the 60,000-byte gzip budget; the PR reports its size.
- **FR-011**: `docs-site/package.json` MUST declare `"engines": { "node": ">=22.23.4" }`, the minimum astro 7.5.2 states in `docs-site/package-lock.json`, and CONTRIBUTING.md MUST say in one line that building the docs site needs Node 22.23.4 or newer while the tests and the CLI do not.
- **FR-012**: Docs MUST stay one sentence per line with no em dashes.
- **FR-013**: The change adds syntax and changes no existing output, so it ships as a minor version, set at merge, with a release note in the PR body.

### Key Entities

- **Block comment**: a span of source text from its opener to its closer, possibly over several lines, that the parser treats as whitespace and the editors paint as a comment. It has no entry in the parsed model.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every model in `examples/` and every test fixture, with one block comment of several lines inserted between each pair of statements, parses to the same model as before except that every `line` and `endLine` is shifted by exactly the inserted lines above it.
- **SC-002**: All existing tests pass with no golden regenerated.
- **SC-003**: The 50x parse time after the change is within the spread of the three before runs (5.4 to 8.1 ms on the lane machine).
- **SC-004**: `site/eventline.js` stays under 60,000 bytes gzip (51.0 kB before).

## Assumptions

- Line comments with `//` keep today's rule unchanged.
- The CLI, the parser and the browser bundle share one parser, so a parser change reaches every tool at once.
- The docs site builds code samples with the grammar from `eventline-grammar.mjs`, so the tmLanguage rule covers docs pages.
- The engines minimum follows astro's own stated engines; it moves when astro is upgraded.
