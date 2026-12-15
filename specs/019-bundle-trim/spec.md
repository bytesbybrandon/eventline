# Feature Specification: Strip code comments from the built browser bundle

**Feature Directory**: `specs/019-bundle-trim`

**Created**: 2026-12-14

**Status**: Implemented

**Input**: User description: "Issue #116 (https://github.com/bytesbybrandon/eventline/issues/116): with #85, #96 and #106 merged, `site/eventline.js` measures about 61.0 kB gzip, over the 60 kB budget in PERFORMANCE-STANDARDS.md. Have `scripts/build-site.js` drop block and line comments when it writes `site/eventline.js`, keeping the code byte-for-byte otherwise and keeping any license header. Keep `lib/` unchanged. Confirm the site tests, the docs-site and the playground still work, and record the new size in PERFORMANCE-STANDARDS.md. Optional: add a test that fails when the built bundle exceeds 60 kB gzip."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The browser bundle is back under budget (Priority: P1)

A visitor opens the landing page or the app, which loads `site/eventline.js` before anything can be checked.
The bundle carries no source comments, so it downloads at about 50 kB gzip instead of 61 kB.

**Why this priority**: the bundle is over the 60 kB budget in PERFORMANCE-STANDARDS.md today.

**Independent Test**: Run `node scripts/build-site.js`, then `node scripts/bench.js`, and read the bundle line.

**Acceptance Scenarios**:

1. **Given** the current `lib/`, **When** `node scripts/build-site.js` runs, **Then** `site/eventline.js` contains no line or block comments from `lib/` and measures at or under 60 kB gzip.
2. **Given** the stripped bundle, **When** the site tests run, **Then** for each of the four files in `examples/` the bundle's `parse`, `check` and `render(..., 'eventmodel', 'svg', 'dark')` give the same results as the library.
3. **Given** a string, template literal or regular expression in `lib/` that contains `//` or `/*`, **When** the bundle is built, **Then** that literal is in the bundle unchanged.
4. **Given** a built bundle over 60 kB gzip, **When** `npm test` runs, **Then** the budget test fails and names the budget.

---

### User Story 2 - Contributors keep their comments (Priority: P1)

A contributor reads `lib/` and finds every comment, including the "Performance & Risk Budget" blocks, where it was.

**Why this priority**: the comments are for contributors; only the browser copy drops them.

**Independent Test**: `git diff --stat main -- lib/` is empty.

**Acceptance Scenarios**:

1. **Given** this change, **When** it merges, **Then** no file under `lib/` has changed.

---

### Edge Cases

- A `//` inside a string, such as `'https://bytesbybrandon.github.io/eventline/docs/rules/#'` in `lib/rules/index.js`.
- A `//` inside a template literal, such as the SVG namespace URL in `lib/diagram/svg.js`, and template literals with nested `${ ... }`.
- A regular expression literal containing `/`, `//` or `/*`, and a division operator that a naive scanner would read as the start of a regular expression.
- A line comment after code on the same line (`foo(); // why`): the code stays, the comment goes.
- A multi-line template literal: its blank lines and indentation are content and stay as written.
- A comment that is the whole of a line: the line goes, so the bundle does not fill with blank lines.

## Clarifications

### Session 2026-12-14

- Q: Should a test fail when the built bundle exceeds 60 kB gzip, or does the budget stay a review-time check? → A: A test fails when the built bundle exceeds 60 kB gzip.
- Q: Which header comment stays in the bundle: the existing build banner only, the banner plus an MIT license line, or none? → A: The existing build banner only.
- Q: Strip comments only, or also strip indentation and blank lines? → A: Comments only; indentation and blank lines stay as written.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-000**: The stripping MUST live in its own module, `scripts/strip-comments.js`, exporting one function from source text to stripped text with no side effects; `scripts/build-site.js` requires it, so unit tests import the function without rewriting `site/`.
- **FR-001**: `scripts/build-site.js` MUST remove every line comment and block comment from each `lib/` module it bundles into `site/eventline.js`, using a scanner that skips string literals, template literals (including nested `${ ... }`) and regular expression literals, so no literal changes.
- **FR-001b**: A `/` MUST be read as the start of a regular expression when the previous significant token is a punctuator other than `)` or `]` (so `}` counts), after a keyword such as `return`, `typeof` or `case`, or at the start of input; after an identifier, a number, a string, a template, `)` or `]` it is division. Known limit: `if (x) /re/.test(y)` would be misread; no module in `lib/` has that form, a unit test pins the documented reading, and a future misread would most likely surface as a bundle that fails to load or differs from the library in the site tests.
- **FR-002**: What each comment leaves behind MUST be exactly this:
  - A line comment (`// ...` to the end of the line) leaves nothing; the newline that ends it stays.
  - A block comment with no newline inside it leaves one space, so `a/*x*/b` becomes `a b`.
  - A block comment with a newline inside it leaves one newline, so code before it stays on its line and code after it starts the next line with the characters that followed `*/`.
  - On any line where a comment was removed, trailing spaces and tabs are trimmed, and if the line is then empty or only whitespace it is dropped.
  - Every other character, including indentation, blank lines that held no comment, and the content of string, template and regular expression literals, stays as written.
- **FR-002a**: "Byte-for-byte otherwise" MUST be tested by an oracle that does not reuse the scanner: for every module under `lib/` the bundle includes, each line of the stripped output, read in order, MUST equal some line of the original, in order, with zero or more runs deleted, where each deleted run starts with `//` or `/*`, or starts the line and ends with `*/`, and with the single space or newline that FR-002 inserts allowed in place of a deleted block comment. Literal safety, which this oracle cannot see, is covered by FR-006.
- **FR-002b**: Unterminated input (a string, template, regular expression or block comment with no end) MUST make the function throw an error naming the position, never loop or truncate. Input containing a NUL character, which the function uses internally as a marker and which no `lib/` module contains, MUST also throw.
- **FR-003**: The stripping MUST replace the current `PERF_BLOCK` regular expression in `scripts/build-site.js`, since removing all comments covers those blocks.
- **FR-004**: No file under `lib/` MUST change, and the build MUST add no dependency.
- **FR-005**: The bundle MUST keep the build banner `/* eventline, bundled from lib/ by scripts/build-site.js. Do not edit. */` as its first line and MUST gain no other header comment.
- **FR-006**: A new `test/strip-comments.test.js` MUST hold one unit test per edge case, each with an exact expected output:
  - strings containing `//` and `/*`, in single and double quotes, with escaped quotes;
  - URLs in strings and in template literals;
  - template literals with nested `${ ... }`, including a `}` or a backtick inside the nested expression's own string or template;
  - regular expression literals after `(`, `,`, `=`, `!`, `&&`, `return` and `}`, and after `)` the pinned FR-001b reading;
  - a regular expression containing `*/`, as `IDENT` in `lib/parser.js` does (`/[A-Za-z_][A-Za-z0-9_]*(?:-[A-Za-z0-9_]+)*/y`);
  - division after an identifier, a number, `)` and `]`, which must not be read as a regular expression;
  - a trailing line comment, a comment-only line, an inline block comment, a multi-line block comment sharing lines with code, and a blank line with no comment, each giving FR-002's exact result;
  - unterminated input throwing per FR-002b.
- **FR-006a**: `test/site.test.js` MUST replace the assertion that ordinary comments stay in the bundle with checks that known comment text is absent (`System diagrams inferred from a model` and `# Performance & Risk Budget`), that known literals stay (the `DOCS` URL in `lib/rules/index.js`, the SVG namespace `http://www.w3.org/2000/svg` in `lib/diagram/svg.js`, and the `https://` text in the `link-url` rule in `lib/rules/catalogue.js`), and that the FR-002a oracle holds for every bundled module.
- **FR-006b**: The site test that compares the bundle with the library MUST cover all four files in `examples/`, as User Story 1 scenario 2 states.
- **FR-007**: `test/site.test.js` MUST fail when `zlib.gzipSync` of `site/eventline.js` is over 60,000 bytes, with a message that names the 60 kB gzip budget in PERFORMANCE-STANDARDS.md, and PERFORMANCE-STANDARDS.md MUST say that this test enforces the budget.
- **FR-008**: PERFORMANCE-STANDARDS.md MUST record the new measured bundle size in its measurements table, and its sentence that `scripts/build-site.js` strips the performance blocks MUST say that it strips all comments.
- **FR-009**: The docs MUST stay one sentence per line with no em dashes.
- **FR-010**: The release note in the PR body MUST say the browser bundle no longer carries source comments; the version is not bumped in this change. The PR body MUST NOT repeat the issue's claim that the "Performance & Risk Budget" blocks are in the bundle, since `PERF_BLOCK` already removes them.

### Key Entities

- **Browser bundle**: `site/eventline.js`, built from `lib/index.js` by `scripts/build-site.js` and loaded by the landing page, the playground and the app.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `node scripts/bench.js` reports `site/eventline.js` at or under 60 kB gzip. A prototype that follows FR-002 exactly measured 214.5 kB raw and 60,986 bytes gzip before, and 186.4 kB raw and 50,088 bytes gzip after.
- **SC-001a**: The budget test compares exact bytes against 60,000, while `bench.js` rounds to 0.1 kB, so a bundle of 60,040 bytes prints `60.0 kB gzip` and still fails the test; the test is the authority.
- **SC-002**: The site test that renders the example boards with the bundle and with the library gives identical output, and `npm test` passes.
- **SC-003**: `git diff main -- lib/` is empty.

## Assumptions

- `lib/` has no license or copyright comment today; the only header in the bundle is the build banner `/* eventline, bundled from lib/ by scripts/build-site.js. Do not edit. */` that `scripts/build-site.js` writes.
- The "Performance & Risk Budget" blocks are already stripped by `PERF_BLOCK`; the 61.0 kB is ordinary comments and code.
- The issue's request to drop all comments supersedes the earlier site test assertion that ordinary comments stay in the bundle.
- The docs-site does not read `site/eventline.js`; the landing page, `site/playground.js` and `site/app/index.html` load it.
