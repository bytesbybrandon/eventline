# Feature Specification: Keep the browser bundle within its budget as the language grows

**Feature Directory**: `specs/025-bundle-budget`

**Created**: 2026-12-14

**Status**: Clarified

**Input**: User description: "Issue #124 (https://github.com/bytesbybrandon/eventline/issues/124): the browser bundle `site/eventline.js` keeps hitting its 60 kB gzip budget. Stripping comments (#116) and then indentation (with #88) each bought about 1 kB, and each new language feature adds about 1 to 1.5 kB, mostly rule catalogue text. Decide how the bundle stays within budget for the long run, and build it: a real minifier at site build (for example esbuild or terser as a dev dependency), keeping the site tests, the line-based playground features and the four examples run through the bundle green; or leaving catalogue text the browser does not use (rule examples, long reasons) out of the bundle; or a different budget, recorded in PERFORMANCE-STANDARDS.md with the reason. Put the bundle size before and after in the PR. The budget test in `test/site.test.js` stays."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The bundle has room for the next features (Priority: P1)

A contributor adds a language feature, runs `node scripts/build-site.js` and `npm test`, and the budget test passes without a bundle-trimming change in the same pull request.

**Why this priority**: the bundle is 59,405 bytes gzip against a 60,000-byte budget, so the next feature fails the budget test.

**Independent Test**: Run `node scripts/build-site.js`, then `node --test test/site.test.js`, and read the gzip size from `node scripts/bench.js`.

**Acceptance Scenarios**:

1. **Given** today's `lib/`, **When** `node scripts/build-site.js` runs, **Then** `site/eventline.js` measures at or under 50,000 bytes gzip, at least 10 kB under the 60,000-byte budget.
2. **Given** the new bundle, **When** the site tests run, **Then** for each of the four files in `examples/` the bundle's `parse`, `check` and `render(..., 'eventmodel', 'svg', 'dark')` give the same results as the library.
3. **Given** a built bundle over the budget, **When** `npm test` runs, **Then** the budget test fails and names the budget.

---

### User Story 2 - Visitors see the same playground and app (Priority: P1)

A visitor uses the landing page playground and the app, and sees the same findings, boards, line highlights and keyword colors as before.

**Why this priority**: the bundle is the playground's and the app's only copy of the parser, the checks and the renderer.

**Independent Test**: Load the landing page and `site/app/`, open each example, switch profiles, and compare findings and boards with `main`.

**Acceptance Scenarios**:

1. **Given** a model with findings, **When** the playground shows them, **Then** each finding shows its severity, category, message, line and "why" link as today.
2. **Given** a board, **When** a box is clicked or the caret moves, **Then** the `data-lines` ranges select the same DSL lines as today, since they are model line numbers and do not depend on the bundle's own lines.
3. **Given** the app editor, **When** it completes keywords, **Then** it reads `KEYWORDS` and `SERVICE_KINDS` from the bundle as today.

---

### User Story 3 - The CLI and the rules reference keep every word (Priority: P2)

A user runs `eventline-axi rules` or reads `docs/RULES.md` and sees each rule's title, reason, fix and example as today.

**Why this priority**: the catalogue text is the documentation of every rule, and the browser bundle keeps it too.

**Independent Test**: `node scripts/build-rules-doc.js` leaves `docs/RULES.md` unchanged, and `eventline-axi rules` prints the same output as on `main`.

**Acceptance Scenarios**:

1. **Given** this change, **When** `node scripts/build-rules-doc.js` runs, **Then** `docs/RULES.md` does not change.

---

### Edge Cases

- A string literal the site test checks by its exact quoting, such as `'https://bytesbybrandon.github.io/eventline/docs/rules/#'`: a minifier keeps its text but may re-quote it with double quotes.
- The build banner `/* eventline, bundled from lib/ by scripts/build-site.js. Do not edit. */`: a minifier drops it unless told to keep it.
- `ParseError` is a class whose name a mangling minifier may shorten; nothing in `lib/`, `site/` or the tests reads `constructor.name`, and the class sets no `name` of its own.
- `window.eventline.RULES` is exported by the bundle, and no file in `site/` or `docs-site/` reads it; findings carry only `rule`, `category`, `profile`, `severity` and the message, and the playground's "why" link goes to the docs site.
- A pull request touching only `site/`, `scripts/` and `test/` skips the Pages `build` check; this change also updates `docs/ARCHITECTURE.md`, which describes the build, so the check runs.

## Clarifications

### Session 2026-12-14

- Q: Which approach keeps the bundle within budget: a minifier, a slim browser catalogue, both, or a new budget? → A: A minifier, terser, at site build.
- Q: May the build add a dev dependency, and which one? → A: terser as a dev dependency, pinned to an exact version.
- Q: May the browser bundle lose catalogue text (examples, reasons, fixes, titles)? → A: No; the browser bundle keeps every catalogue field.
- Q: Does the budget number change? → A: No; the budget stays 60,000 bytes gzip and `specs/constitution.md` does not change.
- Q: How much headroom should the change leave? → A: At least 10 kB under the budget, so the bundle measures at or under 50,000 bytes gzip.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `scripts/build-site.js` MUST pass the bundled source through terser (compress and mangle) before it writes `site/eventline.js`.
- **FR-002**: terser MUST be added to `devDependencies` at an exact version (no range), and the change MUST add no runtime dependency; terser is required only by `scripts/build-site.js`, never by `lib/`.
- **FR-003**: The browser bundle's rule catalogue MUST keep every field of every rule, so `window.eventline.RULES` equals the library's `RULES`.
- **FR-004**: The budget MUST stay 60,000 bytes gzip, `specs/constitution.md` MUST NOT change, and the budget test in `test/site.test.js` MUST stay.
- **FR-004a**: After this change `site/eventline.js` MUST measure at or under 50,000 bytes gzip, at least 10 kB under the budget.
- **FR-005**: For each of the four files in `examples/`, the bundle's `parse`, `check` (in every profile) and `render(..., 'eventmodel', 'svg', 'dark')` MUST give the same results as the library.
- **FR-006**: `site/eventline.js` MUST still start with the build banner line, and the site test's literal checks MUST still find the docs URL, the SVG namespace and the `link-url` rule text, adjusted only for quoting if a minifier re-quotes them.
- **FR-007**: The library path from `lib/index.js` MUST stay pure, and the npm package's `lib/` MUST keep every catalogue field, so `eventline-axi rules` and `docs/RULES.md` do not change.
- **FR-008**: The build MUST stay deterministic: running `node scripts/build-site.js` twice gives the same `site/eventline.js`, and any minifier is pinned to an exact version so contributors build the same bytes.
- **FR-009**: PERFORMANCE-STANDARDS.md and `docs/ARCHITECTURE.md` MUST describe how the bundle is built and record the size before and after in the measurements table.
- **FR-010**: The PR body MUST give the bundle size before and after, raw and gzip, and the release note; the version is not bumped in this change.
- **FR-011**: The docs MUST stay one sentence per line with no em dashes.

### Key Entities

- **Browser bundle**: `site/eventline.js`, built from `lib/index.js` by `scripts/build-site.js` and loaded by the landing page, the playground and the app.
- **Rule catalogue**: `lib/rules/catalogue.js`, 67 rules with `id`, `profile`, `severity`, `category`, `title`, `why`, `fix`, and on some rules `example` and `slicerm`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `site/eventline.js` measures at or under 50,000 bytes gzip (a terser prototype measured 49,139 bytes, from 59,405), with the before and after sizes in the PR.
- **SC-004**: `window.eventline.RULES` in the bundle deep-equals the library's `RULES`.
- **SC-002**: `npm test` passes, including the four-example bundle comparison and the budget test.
- **SC-003**: `docs/RULES.md` and the output of `eventline-axi rules` do not change.

## Measurements (2026-12-14, `main` at the start of this work)

All sizes are `zlib.gzipSync` bytes of the whole bundle; each variant was run through the four examples and matched the library in `parse`, `check` (core, eventmodeling, slicerm) and `render`.

| Variant | Raw | Gzip | Under 60,000 by |
|---|---|---|---|
| Today (comments and indentation stripped) | 214,015 | 59,405 | 595 |
| Catalogue without `example` | 209,556 | 58,378 | 1,622 |
| Catalogue with only `id`, `profile`, `severity`, `category`, `slicerm` | 191,009 | 52,932 | 7,068 |
| esbuild 0.28.2, whitespace only | 191,453 | 56,858 | 3,142 |
| esbuild, whitespace and syntax | 186,444 | 56,239 | 3,761 |
| esbuild, full minify | 159,624 | 52,886 | 7,114 |
| terser 5.51.4, compress and mangle | 157,632 | 49,139 | 10,861 |
| Slim catalogue, then esbuild full minify | 136,944 | 46,446 | 13,554 |
| Slim catalogue, then terser | 134,680 | 42,606 | 17,394 |

Largest modules after today's stripping, gzip on their own: `parser.js` 9.6 kB, `rules/catalogue.js` 8.1 kB, `diagram/geometry.js` 6.9 kB, `diagram/board.js` 6.7 kB, `rules/core.js` 6.4 kB, `rules/profile.js` 6.3 kB, `diagram/svg.js` 5.4 kB.

Growth from #81 to #122 (19 merges that touched `lib/`, measured with today's stripping): about 18.3 kB gzip, of which the catalogue is about 2.7 kB and code about 15.6 kB; one merge (#119, board crossings) added 6.0 kB of code.
So growth is mostly code, not catalogue text: about 1 kB per feature, of which about 0.2 to 0.5 kB is catalogue.

With either minifier, `test/site.test.js` fails only on the banner check (the minifier drops the banner) and would fail on two literal checks that include single quotes (the minifier re-quotes them); every other site test passes.

## Assumptions

- The docs-site does not read `site/eventline.js`; the landing page, `site/playground.js` and `site/app/index.html` load it.
- CI runs `npm ci` before `npm test`, so a dev dependency is installed wherever the site tests run; no workflow runs `scripts/build-site.js`, so the committed bundle is what ships.
- `specs/constitution.md` states the 60 kB budget as a MUST, so a budget change is a constitution change.
