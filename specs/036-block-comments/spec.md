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
2. **Given** a block comment of several lines inside a command's `on [ ... ]` list followed by a bad fact, **When** the model is parsed, **Then** the error names the command's line, as an error inside a multi-line list does with `//` today.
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
6. **Given** `/*` with no `*/` after it in the playground or the app, **When** the editor paints, **Then** everything from `/*` to the end of the text shows in the comment color.
7. **Given** a value such as `paths: src/*.dsl`, **When** the editor paints, **Then** nothing in it shows as a comment.

The editor scenarios are tested by running `site/playground.js` in a `node:vm` sandbox, as `test/diagram.test.js` does for the board tracer, and `site/app/complete.js` and `site/app/editing.js` as their existing tests do.

---

### User Story 5 - Know the Node version the docs site needs (Priority: P3)

A contributor on an older Node 22 builds `docs-site/` and learns the minimum before astro refuses.

**Why this priority**: a small fix folded in from #141; CI is unaffected because it uses the newest 22.x.

**Independent Test**: Read `docs-site/package.json` and CONTRIBUTING.md.

**Acceptance Scenarios**:

1. **Given** `docs-site/package.json`, **When** a test reads its `engines` field, **Then** it is `{ "node": ">=22.23.4" }`, and the root entry `packages[""].engines` of `docs-site/package-lock.json` says the same.
2. **Given** CONTRIBUTING.md, **When** a contributor reads it, **Then** one line says the docs site needs Node 22.23.4 or newer while the tests and the CLI do not.

---

### Edge Cases

- `/*` after `//` on the same line is part of the line comment and opens nothing.
- `//` and `"` inside a block comment are plain comment text: a quote inside a block does not open a string.
- A `*/` with no open block keeps today's error, `Expected a statement, found "*/..."`, where a statement is expected.
- `/*` inside a block comment is comment text; blocks do not nest, and the first `*/` closes the block.
- Unquoted values that contain `/*` inside bracket or attribute text, such as `paths: src/*.dsl` in a `system` block or a context attribute line: `/*` there follows a non-space character, so it is not a comment and the value is kept as today. No example, fixture or docs sample on main has an unquoted `/*` or `*/`.
- Between statements and between tokens, `/*` opens wherever `//` does today, including right after `)`, `]`, `}` or a name, as in `-> add(id)/* note */`.
- The first `*/` closes a block even inside quotes, because a block has no strings: wrapping `cron "*/5 * * * *"` or a value such as `src/**/*.dsl` in a block closes it early. docs/LANGUAGE.md warns about this.
- `/*` in scenario prose stays scenario text as written, as `//` does today. Inside the brackets and parentheses of a typed step line (`given [ ... ]`, `when name(...)`, `then [ ... ]`) a block comment follows the bracket rule.
- A block comment between a statement keyword and what follows, such as `event /* note */ item-added { id }`: every form that looks ahead with a pattern must read through it, since a block may go wherever whitespace may (FR-002 lists them).
- A block comment cannot span two files of a folder model, because each file is parsed alone first.
- A block comment that opens and closes on one line, between tokens: `-> add(/* qty */ id)`.
- Windows line endings inside a block comment count as one line each, as they do elsewhere.

## Clarifications

### Session 2026-12-16

- Q: What is the syntax? → A: `/* ... */`.
- Q: Where may a block comment start and end? → A: Wherever `//` may start today: at a token boundary anywhere, including right after a name or a closing bracket; inside bracket text and on context attribute lines with the guard `//` has there; never inside a quoted string; it closes at the first `*/`.
- Q: Do blocks nest? → A: No; the first `*/` closes the block.
- Q: What does an unclosed block report, and a stray `*/`? → A: `Unclosed "/*"` at the line where the block opened; a stray `*/` keeps today's error.
- Q: Is a block comment after a statement part of its source range? → A: No, as with a trailing `//` today.
- Q: Which editor and docs surfaces change? → A: All: playground and app highlighting, completion and auto-pairing quiet inside a block, event-name selection ignores commented lines, a `comment.block` rule in the docs grammar, and docs/LANGUAGE.md (comments section and the section 8 grammar).
- Q: Are block comments stripped from scenario prose? → A: No; scenario bodies stay as written, as `//` does there today.

### Session 2026-12-16 (build)

- Q: The block-comment timing missed "within 10% of the plain 50x parse"; accept the cost, fold comment recognition into the parser, or keep optimizing? → A: Accept the cost (option a): FR-009 now reads within 10% of the plain parse with one header block, and under 1 ms extra parse time at 30 kB. Measured medians (5 x 40 parses, 3 sessions): at 50x (132 kB, plain 4.9 to 5.2 ms) one header block +6% (session ratios 0.99, 1.13, 1.06; median of the three 1.06), a block before every 20th statement +15% (1.08, 1.19, 1.15), a block before every statement +32% (1.32, 1.35, 1.29; the same text with `//` comments +2 to +6%); at 30 kB (plain 0.95 to 1.04 ms) one header block -0.06 to +0.05 ms (ratios 1.05, 0.94, 0.97), every 20th statement +0.09 to +0.18 ms, every statement +0.35 to +0.42 ms, all under 1 ms.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The parser MUST accept a block comment written as `/* ... */` that spans one or more lines, and treat it as whitespace.
- **FR-002**: A block comment MUST open at `/*` wherever `//` opens today, and close at the first `*/`.
  At a token boundary (between statements and between tokens) `/*` opens as `//` does, with no guard, including right after `)`, `]`, `}` or a name.
  Inside bracket text (`( )`, `{ }`, `[ ]`), `/*` opens only at the start of a line or after whitespace, `(`, `{`, `[` or `,`, the same guard `//` has there, so `src/*.dsl` stays a value, as `https://` and `db://` do.
  On a context attribute line, `/*` opens at the start of the value or after whitespace, the guard `//` has there (`lib/parser.js`, the attribute value's `//` strip). A block opened in an attribute value that runs past the line end MUST be consumed through its `*/`, advancing the scanner, so the next line never parses comment text, and its line breaks count toward every later line number. Text after the block's closing `*/` belongs to the value, the same as text around a one-line block, with whitespace collapsed to one space at the join: `role: core /* x */ extra` gives `core extra`, and `description: a /* note` then ` more */ b` on the next line gives `a b`. An attribute block that never closes reports `Unclosed "/*"` at its opening line, per FR-004.
  `/*` inside a quoted string is never a comment.
  Inside a block, `//`, `"` and `/*` are plain comment text.
  Scenario prose stays as written; inside the brackets and parentheses of a typed step line the bracket rule applies.
  A block may go wherever whitespace may, and every form that looks ahead with a pattern MUST read through it: the NAMED forms (`context`, `system`, `actor`, `service`, `boundary`, `view`, `readmodel`), `policy Name =`, `event` declarations, `every`, `cron`, `readmodel from [`, the scenario head, `keywordBracket` (`on [`, `from [`), `in Boundary(`, `reject CODE`, the `(` after `-> name`, `from [` automations, and context attribute lines.
- **FR-003**: Block comments MUST NOT nest: the first `*/` closes the block.
- **FR-004**: A block comment that is never closed MUST stop the parse with an error naming the line where it opened, worded `Unclosed "/*"` as today's `Unclosed "{"`. A `*/` outside a block MUST keep today's parse error.
- **FR-005**: Every line number the tools report MUST stay the line as written after a block comment: parse errors, findings, the `line` and `endLine` of commands, read models and policies, the `@link` and source ranges the diagrams and the board use, and the file and line a folder model locates. Text the parser takes from inside `( )`, `{ }` or `[ ]` MUST keep the line breaks of any block comment in it, so line counts inside a statement stay right. A block comment after a statement MUST NOT be part of that statement's `endLine` or source range, as with a trailing `//`.
- **FR-006**: A model with no `/*` in it MUST parse to exactly the model it parses to today, and every existing test and guarantee golden MUST pass unchanged.
- **FR-007**: These MUST show and describe block comments:
  - the playground and app editor highlighting (`site/playground.js`, used by both), including the `HEAD` keyword line that `scripts/build-site.js` regenerates from the `after` patterns in `lib/keywords.js`, which MUST accept a block comment where they accept `//` today;
  - the docs grammar (`docs-site/src/code/eventline.tmLanguage.json`, loaded through `eventline-grammar.mjs`);
  - `docs-site/src/code/eventline-source.mjs`, which MUST still recognize a sample as eventline source when it holds block comments;
  - docs/LANGUAGE.md (the "Strings, comments and repeated blocks" section, with the early-close warning, and the normative grammar in section 8).
  The agreement check in `test/keywords.test.js` MUST keep passing.
  The editors MUST follow the parser's rule exactly, in all three regimes: at a token boundary `/*` opens anywhere, including right after a name (`event item-added/* c */`); inside bracket text it takes the guard of `//` there, so not after `)`, `]` or `}` and not inside a value such as `src/*.dsl`; on a context attribute line it opens only at the start of the value or after whitespace; never inside a string. A test MUST check that the editor's comment ranges match the parser's on the SC-001 fixture set.
  The keyword highlight for a declaration with a block comment between keyword and name, such as `event /* note */ item-added`, is out of scope: the `HEAD` pattern need not color `event` there, by intent, though the parser accepts it. Completion (`site/app/complete.js`) and auto-pairing (`site/app/editing.js`) MUST stay quiet inside a block comment, and event-name selection (`rangesOf` in `site/playground.js`) MUST ignore commented text, as each does after `//` today.
- **FR-008**: The parser's header comment in `lib/parser.js` MUST describe block comments beside `//`.
- **FR-009**: The parse functions are P0: `node scripts/bench.js` MUST be run five times before and five times after on the same machine, and the medians of the parse and loop columns compared; both tables go in the PR. A one-off timing MUST time the new path; it passes when the parse median with one header block is within 10% of the plain parse median, and block comments add under 1 ms of parse time at the 30 kB size.
- **FR-010**: `site/eventline.js` MUST stay under the 60,000-byte gzip budget; the PR reports its size.
- **FR-011**: `docs-site/package.json` MUST declare `"engines": { "node": ">=22.23.4" }`, the minimum astro 7.5.2 states in `docs-site/package-lock.json`, and CONTRIBUTING.md MUST say in one line that building the docs site needs Node 22.23.4 or newer while the tests and the CLI do not. The root entry `packages[""].engines` of `docs-site/package-lock.json` MUST be refreshed to match, and a test reads the `engines` field.
- **FR-012**: Docs MUST stay one sentence per line with no em dashes.
- **FR-013**: The change adds syntax and changes no existing output, so it ships as a minor version, set at merge, with a release note in the PR body.
- **FR-014**: `suggest` in `site/app/complete.js` and `plain` in `site/app/editing.js` are P0 with O(L) budgets over the caret line, and knowing whether the caret is inside a block needs earlier lines. The change MUST keep them within the P0 edit loop, for example with a native backward search for the last `/*` and `*/` before the caret or a comment map built once per edit and shared, and MUST update their budget comments to the measured complexity. If neither fits the budget, the work stops and reports before building.

### Key Entities

- **Block comment**: a span of source text from its opener to its closer, possibly over several lines, that the parser treats as whitespace and the editors paint as a comment. It has no entry in the parsed model.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every model in the fixture set parses, with block comments inserted, to the same model as before except that every `line` and `endLine` is shifted by exactly the inserted lines above it.
  The fixture set is `examples/`, `site/examples/`, `test/fixtures/`, the bad and good examples in `lib/rules/catalogue.js`, the eventline model blocks in `docs/`, and the inline model sources in `test/guarantee.test.js`, excluding only the texts in `test/fixtures/guarantee/parse-errors.json`, which are meant not to parse.
  The insertion points are: between top-level statements, between statements inside a context, between a command and its scenario, and on a line of its own before a branch, a policy rule and an event declaration. No line is inserted inside a typed scenario body, where a `//` line fails today too.
- **SC-002**: All existing tests pass with no golden regenerated.
- **SC-003**: The medians of five after runs of the 50x parse and loop columns are within the spread of five before runs on the same machine (before medians on the lane machine: parse 6.79 ms, range 5.97 to 8.05; loop 140.82 ms, range 133.88 to 155.16).
- **SC-004**: `site/eventline.js` stays under 60,000 bytes gzip (51.0 kB before).

## Assumptions

- Line comments with `//` keep today's rule unchanged.
- The CLI, the parser and the browser bundle share one parser, so a parser change reaches every tool at once.
- The docs site builds code samples with the grammar from `eventline-grammar.mjs`, so the tmLanguage rule covers docs pages.
- The engines minimum follows astro's own stated engines; it moves when astro is upgraded.
