# Feature Specification: Strip code comments from the built browser bundle

**Feature Directory**: `specs/019-bundle-trim`

**Created**: 2026-12-14

**Status**: Clarified

**Input**: User description: "Issue #116 (https://github.com/bytesbybrandon/eventline/issues/116): with #85, #96 and #106 merged, `site/eventline.js` measures about 61.0 kB gzip, over the 60 kB budget in PERFORMANCE-STANDARDS.md. Have `scripts/build-site.js` drop block and line comments when it writes `site/eventline.js`, keeping the code byte-for-byte otherwise and keeping any license header. Keep `lib/` unchanged. Confirm the site tests, the docs-site and the playground still work, and record the new size in PERFORMANCE-STANDARDS.md. Optional: add a test that fails when the built bundle exceeds 60 kB gzip."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The browser bundle is back under budget (Priority: P1)

A visitor opens the landing page or the app, which loads `site/eventline.js` before anything can be checked.
The bundle carries no source comments, so it downloads at about 50 kB gzip instead of 61 kB.

**Why this priority**: the bundle is over the 60 kB budget in PERFORMANCE-STANDARDS.md today.

**Independent Test**: Run `node scripts/build-site.js`, then `node scripts/bench.js`, and read the bundle line.

**Acceptance Scenarios**:

1. **Given** the current `lib/`, **When** `node scripts/build-site.js` runs, **Then** `site/eventline.js` contains no line or block comments from `lib/` and measures at or under 60 kB gzip.
2. **Given** the stripped bundle, **When** the site tests run, **Then** the bundle parses, checks and draws every example exactly as the library does.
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

- **FR-001**: `scripts/build-site.js` MUST remove every line comment and block comment from each `lib/` module it bundles into `site/eventline.js`, using a scanner that skips string literals, template literals (including nested `${ ... }`) and regular expression literals, so no literal changes.
- **FR-002**: A line left empty only because its comment was removed MUST be dropped; every other character of the code, including indentation, blank lines that held no comment, and the content of template literals, MUST stay as written.
- **FR-003**: The stripping MUST replace the current `PERF_BLOCK` regular expression in `scripts/build-site.js`, since removing all comments covers those blocks.
- **FR-004**: No file under `lib/` MUST change, and the build MUST add no dependency.
- **FR-005**: The bundle MUST keep the build banner `/* eventline, bundled from lib/ by scripts/build-site.js. Do not edit. */` as its first line and MUST gain no other header comment.
- **FR-006**: `test/site.test.js` MUST replace the assertion that ordinary comments stay in the bundle with one that the bundle contains no comments from `lib/`, and MUST cover each edge case above, either through the real bundle or through the stripping function on a small input.
- **FR-007**: `test/site.test.js` MUST fail when `zlib.gzipSync` of `site/eventline.js` is over 60,000 bytes, with a message that names the 60 kB gzip budget in PERFORMANCE-STANDARDS.md, and PERFORMANCE-STANDARDS.md MUST say that this test enforces the budget.
- **FR-008**: PERFORMANCE-STANDARDS.md MUST record the new measured bundle size in its measurements table, and its sentence that `scripts/build-site.js` strips the performance blocks MUST say that it strips all comments.
- **FR-009**: The docs MUST stay one sentence per line with no em dashes.
- **FR-010**: The release note in the PR body MUST say the browser bundle no longer carries source comments; the version is not bumped in this change.

### Key Entities

- **Browser bundle**: `site/eventline.js`, built from `lib/index.js` by `scripts/build-site.js` and loaded by the landing page, the playground and the app.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `node scripts/bench.js` reports `site/eventline.js` at or under 60 kB gzip; a prototype measured 214.5 kB raw, 61.0 kB gzip before and 186.0 kB raw, 50.0 kB gzip after stripping comments only.
- **SC-002**: The site test that renders the example boards with the bundle and with the library gives identical output, and `npm test` passes.
- **SC-003**: `git diff main -- lib/` is empty.

## Assumptions

- `lib/` has no license or copyright comment today; the only header in the bundle is the build banner `/* eventline, bundled from lib/ by scripts/build-site.js. Do not edit. */` that `scripts/build-site.js` writes.
- The "Performance & Risk Budget" blocks are already stripped by `PERF_BLOCK`; the 61.0 kB is ordinary comments and code.
- The issue's request to drop all comments supersedes the earlier site test assertion that ordinary comments stay in the bundle.
- The docs-site does not read `site/eventline.js`; the landing page, `site/playground.js` and `site/app/index.html` load it.
