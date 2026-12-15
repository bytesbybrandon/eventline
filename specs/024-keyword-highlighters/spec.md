# Feature Specification: Build the playground highlighter and docs grammar from the keyword list

**Feature Directory**: `specs/024-keyword-highlighters`

**Created**: 2026-12-14

**Status**: Clarified

**Input**: User description: "Issue #95 (https://github.com/bytesbybrandon/eventline/issues/95): the playground highlighter (`HEAD` in `site/playground.js`) and the docs grammar (`docs-site/src/code/eventline.tmLanguage.json`) are only checked against `lib/keywords.js` by `test/keywords.test.js`, so a new keyword still means editing them by hand. Build both from the list: the playground highlighter, accepting a brief uncolored moment before the lazily loaded library arrives or finding a way around it, and the docs grammar's declaration pattern, generated or patched at docs build, without changing how event names are colored. Keep the test that checks every editor feature against the list."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Add a keyword in one place (Priority: P1)

A contributor adds a statement keyword to `lib/keywords.js` and teaches the parser.
The playground and the docs color it as a keyword without anyone editing the highlighter or the grammar by hand.

**Why this priority**: this is the whole issue; today the two copies of the pattern drift unless the keyword test catches them.

**Independent Test**: Add a throwaway keyword entry to the list in a test, build the playground pattern and the docs grammar pattern from it, and check both color the sample and leave the name form alone.

**Acceptance Scenarios**:

1. **Given** the keyword list, **When** the playground paints the editor, **Then** every keyword sample's first line starts with a keyword span and every `<word> -> go()` line does not.
2. **Given** the keyword list, **When** the docs site builds its code blocks, **Then** the grammar colors every keyword sample's first word as `keyword.control.eventline` and leaves `<word> -> go()` uncolored as a keyword.
3. **Given** a keyword added to the list, **When** the contributor runs the documented build steps, **Then** no hand edit to `site/playground.js` or the grammar is needed and `npm test` passes.

---

### User Story 2 - Coloring looks the same as today (Priority: P1)

A reader of the playground or the docs sees the same colors as before the change.

**Why this priority**: the issue asks for the source of the pattern to move, not for the coloring to change.

**Independent Test**: Highlight the playground starter model and every docs example before and after; the output is identical.

**Acceptance Scenarios**:

1. **Given** the `event item-added { id }` declaration in a docs block, **When** it is highlighted, **Then** `event` is a keyword and `item-added` keeps its event color, not the declared-name color.
2. **Given** a declaration such as `actor User`, **When** it is highlighted in the docs, **Then** `User` keeps `entity.name.type.eventline`.
3. **Given** annotations `@name` and `#tag`, **When** highlighted in either place, **Then** they keep their annotation color.

---

### Edge Cases

- `readmodel from [Cart]`, `event from [...]` and `policy x == y` are not declarations; their lookaheads come from the list, so they stay uncolored.
- A keyword whose `after` source contains characters special inside a JSON string (`"`, `\`) still builds a valid grammar.
- The playground before the library has loaded colors keywords, because `HEAD` is committed (FR-002).

## Clarifications

### Session 2026-12-14

- Q: How does the playground get the keyword pattern before the lazily loaded library arrives? → A: `node scripts/build-site.js` rewrites the one `const HEAD = /.../;` line in `site/playground.js` from the keyword list; the line is committed, so keywords are colored from first paint.
- Q: How much of the docs grammar is built from the list? → A: Only the `declaration` and `eventDeclaration` patterns, built by a small module that both `docs-site/ec.config.mjs` and the test import; the rest of `eventline.tmLanguage.json` stays hand-written.
- Q: Are the generated patterns committed or built? → A: Mixed: the playground `HEAD` line is committed and a test fails when it is stale; the docs patterns are built in memory at docs build, never committed, and their `match` values leave the JSON file.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The playground highlighter's keyword pattern MUST be built from `lib/keywords.js`, as `^(\s*)(word(?=after)|...)`, in list order, so adding a keyword to the list needs no hand edit to `site/playground.js`.
- **FR-002**: `node scripts/build-site.js` MUST rewrite the single `const HEAD = /.../;` line in `site/playground.js` from the keyword list and leave the rest of the file byte for byte unchanged, so the playground colors keywords from first paint, before the library loads. The line is committed. Running the build twice in a row MUST leave the file unchanged.
- **FR-003**: A small module, `docs-site/src/code/eventline-grammar.mjs`, MUST build the docs grammar from `eventline.tmLanguage.json` and `lib/keywords.js`: the `declaration` pattern from every keyword but `event`, with its optional declared-name capture as today, and the `eventDeclaration` pattern from `event` alone with no name capture, so event names keep their event color. `docs-site/ec.config.mjs` MUST load the grammar through this module. Every other rule in the JSON file stays hand-written and unchanged.
- **FR-004**: The docs patterns MUST be built in memory at docs build and never committed: the `match` values of `declaration` and `eventDeclaration` MUST be removed from `eventline.tmLanguage.json`, so the file cannot hold a stale copy. A test MUST fail when the committed playground `HEAD` line differs from the one the list builds.
- **FR-005**: `test/keywords.test.js` MUST keep one check per editor feature (parser, playground highlighter, docs grammar, docs code recognizer, completion) against every keyword's sample and name form, reading the pattern the feature actually uses: the committed `HEAD` line for the playground and the grammar the module builds for the docs.
- **FR-006**: The browser bundle `site/eventline.js` MUST stay under its 60 kB gzip budget, and `lib/index.js` MUST stay pure.
- **FR-007**: The change MUST touch `docs-site/**` or `lib/**` so the required "build" check in `.github/workflows/pages.yml` runs on the pull request; FR-003 already touches `docs-site/`.
- **FR-008**: `CONTRIBUTING.md` MUST say that a new keyword goes in `lib/keywords.js` only, and which build step carries it to the playground and docs; docs stay one sentence per line with no em dashes.
- **FR-009**: The change is internal tooling with no change to the language, CLI or output, so it ships as a patch version with a release note saying the highlighters now follow the keyword list.

### Key Entities

- **Keyword**: `{ word, after }` from `lib/keywords.js`, where `after` is a regular-expression source used as a lookahead right after the word.
- **Highlighter pattern**: `^(\s*)(word(?=after)|...)`, the shape `docs-site/src/code/eventline-source.mjs` already builds for the docs code recognizer.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Adding a keyword to `lib/keywords.js` (with its parser support) and running the documented build steps leaves `site/playground.js` and the grammar needing no hand edit, and `npm test` passes.
- **SC-002**: The highlighted output of the playground starter model and of every docs code block is unchanged.
- **SC-003**: `site/eventline.js` stays under 60 kB gzip.
