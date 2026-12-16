# Feature Specification: Keep the browser bundle within its budget as the language grows

**Feature Directory**: `specs/025-bundle-budget`

**Created**: 2026-12-14

**Status**: Clarified

**Input**: User description: "Issue #124 (https://github.com/bytesbybrandon/eventline/issues/124): the browser bundle `site/eventline.js` keeps hitting its 60 kB gzip budget. Stripping comments (#116) and then indentation (with #88) each bought about 1 kB, and each new language feature adds about 1 to 1.5 kB, mostly rule catalogue text. Decide how the bundle stays within budget for the long run, and build it: a real minifier at site build (for example esbuild or terser as a dev dependency), keeping the site tests, the line-based playground features and the four examples run through the bundle green; or leaving catalogue text the browser does not use (rule examples, long reasons) out of the bundle; or a different budget, recorded in PERFORMANCE-STANDARDS.md with the reason. Put the bundle size before and after in the PR. The budget test in `test/site.test.js` stays."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The bundle has room for the next features (Priority: P1)

A contributor adds a language feature, runs `node scripts/build-site.js` and `npm test`, and the budget test passes without a bundle-trimming change in the same pull request.

**Why this priority**: the bundle is 59,405 bytes gzip against a 60,000-byte budget, so the next feature fails the budget test.

**Independent Test**: Run `node scripts/build-site.js`, then `node --test test/site.test.js`, and measure the size per FR-004b: `node -e "const b=require('fs').readFileSync('site/eventline.js');console.log(b.length, require('zlib').gzipSync(b).length)"` prints the raw and gzip bytes of the whole file.

**Acceptance Scenarios**:

1. **Given** today's `lib/`, **When** `node scripts/build-site.js` runs, **Then** `site/eventline.js` measures at or under 50,000 bytes gzip, at least 10 kB under the 60,000-byte budget.
2. **Given** the new bundle, **When** the site tests run, **Then** for each of the four files in `examples/` the bundle's `parse`, `check` and `render(..., 'eventmodel', 'svg', 'dark')` give the same results as the library, with `check` run in the core, eventmodeling and slicerm profiles.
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

- A string literal the site test checks by its exact quoting, such as `'https://bytesbybrandon.github.io/eventline/docs/rules/#'`: terser's default quoting re-quotes it with double quotes; `quote_style: 3` (FR-001) keeps the original quotes, so the checks keep their quotes.
- The build banner `/* eventline, bundled from lib/ by scripts/build-site.js. Do not edit. */`: terser drops it unless it is given as `preamble` (FR-001).
- `ParseError` is a class; terser's default mangling renamed it to `s` in a prototype, so `err.constructor.name` changed. Nothing reads it today, but `keep_classnames: true` (FR-001) keeps every class name, so errors read the same in the browser as in Node.
- A `require('./...')` inside a comment in `lib/`: without the comment-stripping pre-pass, the bundler's `require` rewrite would see it. No `lib/` module has one today; a prototype without the pre-pass gave byte-identical output to one with it.
- terser is not installed (for example `npm install --omit=dev`): `node scripts/build-site.js` stops with a message naming terser and `npm ci`, and writes nothing; `npm test` still runs, since the tests read the committed `site/eventline.js`.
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

- **FR-001**: `scripts/build-site.js` MUST pass the whole bundled source (after module wrapping) through terser's `minify` with exactly these options, and write its output plus a final newline to `site/eventline.js`:
  - `compress: true` and `mangle: true`, terser's defaults for both;
  - `keep_classnames: true`, so `ParseError` keeps its name;
  - `format: { preamble: '/* eventline, bundled from lib/ by scripts/build-site.js. Do not edit. */', quote_style: 3, comments: false }`, so the banner is the first line, every string keeps its original quotes, and no source comment survives.
- **FR-001a**: terser's `minify` returns a promise; `scripts/build-site.js` MUST await it (an async main or a top-level `.then`), MUST write `site/eventline.js` only after it resolves, and MUST exit non-zero with the terser error if minification fails.
- **FR-001b**: If `require('terser')` fails, `scripts/build-site.js` MUST stop before writing any file, exit non-zero, and print a message that names terser as a dev dependency and says to run `npm ci`.
- **FR-001c**: `scripts/strip-comments.js` MUST be deleted, since terser removes every comment and all indentation; `test/strip-comments.test.js` and the line-oracle test in `test/site.test.js` ("stripping deletes only comments") MUST be deleted with it, together with the `derives` helper that only that test uses. The site test that known comment text (`System diagrams inferred from a model`, `# Performance & Risk Budget`) is absent from the bundle MUST stay.
- **FR-002**: terser MUST be added to `devDependencies` at an exact version (no `^` or `~`), `package-lock.json` MUST be updated in the same commit so `npm ci` installs that version, and the change MUST add no runtime dependency; terser is required only by `scripts/build-site.js`, never by `lib/`.
- **FR-003**: The browser bundle's rule catalogue MUST keep every field of every rule, so `window.eventline.RULES` equals the library's `RULES`.
- **FR-004**: The budget MUST stay 60,000 bytes gzip, `specs/constitution.md` MUST NOT change, and the budget test in `test/site.test.js` MUST stay, still enforcing 60,000 bytes.
- **FR-004a**: After this change `site/eventline.js` MUST measure at or under 50,000 bytes gzip, at least 10 kB under the budget. This is this change's acceptance target only; no test enforces 50,000 bytes.
- **FR-004b**: Every size in this spec, the PR and PERFORMANCE-STANDARDS.md MUST be measured the same way before and after: raw is the byte length of the whole `site/eventline.js` file, and gzip is `zlib.gzipSync` with Node's default level on the whole file, as the budget test computes it.
- **FR-005**: For each of the four files in `examples/`, the site test MUST check that the bundle's `parse`, `check` with `{ profile }` for each of `core`, `eventmodeling` and `slicerm`, and `render(..., 'eventmodel', 'svg', 'dark')` give the same results as the library, and that the bundle's `RULES` deep-equals the library's.
- **FR-006**: After this change the site test MUST assert, unchanged in wording: that `site/eventline.js` starts with the banner line followed by a newline; that the known comment text named in FR-001c is absent; and that the three literals are present with their original quotes: `'https://bytesbybrandon.github.io/eventline/docs/rules/#'`, `xmlns="http://www.w3.org/2000/svg"` and `'Write https://... or a path.'`.
- **FR-007**: The library path from `lib/index.js` MUST stay pure, and the npm package's `lib/` MUST keep every catalogue field, so `eventline-axi rules` and `docs/RULES.md` do not change.
- **FR-008**: The build MUST stay deterministic: running `node scripts/build-site.js` twice gives the same `site/eventline.js`, and any minifier is pinned to an exact version so contributors build the same bytes.
- **FR-009**: These docs MUST change:
  - PERFORMANCE-STANDARDS.md line 94: say that `scripts/build-site.js` minifies `site/eventline.js` with terser, which drops every comment, these blocks included, instead of naming `scripts/strip-comments.js`.
  - PERFORMANCE-STANDARDS.md line 5 (stack): add that terser is the one dev dependency the site build uses, and keep `commander` as the one runtime dependency.
  - PERFORMANCE-STANDARDS.md line 115, the `site/eventline.js` row, which still gives 186.4 kB raw and 50,088 bytes gzip from before #88: replace it with the date, the measured size after this change, and the size before (214,038 bytes raw, 59,405 bytes gzip), measured per FR-004b.
  - `docs/ARCHITECTURE.md` line 102: say the build minifies the bundle with terser, instead of naming `scripts/strip-comments.js`.
- **FR-010**: The PR body MUST give the bundle size before and after, raw and gzip per FR-004b, and MUST carry the release note; the version in `package.json` is not bumped in this change.
- **FR-011**: The docs MUST stay one sentence per line with no em dashes.

### Key Entities

- **Browser bundle**: `site/eventline.js`, built from `lib/index.js` by `scripts/build-site.js` and loaded by the landing page, the playground and the app.
- **Rule catalogue**: `lib/rules/catalogue.js`, 67 rules with `id`, `profile`, `severity`, `category`, `title`, `why`, `fix`, and on some rules `example` and `slicerm`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `site/eventline.js` measures at or under 50,000 bytes gzip per FR-004b, with the before and after sizes in the PR. Built with exactly the FR-001 options, the committed file measures 158,303 bytes raw and 49,229 bytes gzip (771 bytes inside the target), from 214,038 raw and 59,405 gzip on `main`.
- **SC-002**: `npm test` passes, including the four-example bundle comparison in three profiles and the budget test.
- **SC-003**: `docs/RULES.md` and the output of `eventline-axi rules` do not change.
- **SC-004**: `window.eventline.RULES` in the bundle deep-equals the library's `RULES`.
- **SC-005**: Running `node scripts/build-site.js` twice gives byte-identical `site/eventline.js`.

## Measurements (2026-12-14, `main` at the start of this work)

All sizes are `zlib.gzipSync` bytes of the whole bundle (the before and chosen rows are the committed files; the other rows were measured on the bundle text in memory, about 23 bytes shorter raw); each variant was run through the four examples and matched the library in `parse`, `check` (core, eventmodeling, slicerm) and `render`.

| Variant | Raw | Gzip | Under 60,000 by |
|---|---|---|---|
| Today (comments and indentation stripped) | 214,038 | 59,405 | 595 |
| Catalogue without `example` | 209,556 | 58,378 | 1,622 |
| Catalogue with only `id`, `profile`, `severity`, `category`, `slicerm` | 191,009 | 52,932 | 7,068 |
| esbuild 0.28.2, whitespace only | 191,453 | 56,858 | 3,142 |
| esbuild, whitespace and syntax | 186,444 | 56,239 | 3,761 |
| esbuild, full minify | 159,624 | 52,886 | 7,114 |
| terser 5.51.4, compress and mangle | 157,632 | 49,139 | 10,861 |
| Slim catalogue, then esbuild full minify | 136,944 | 46,446 | 13,554 |
| Slim catalogue, then terser | 134,680 | 42,606 | 17,394 |
| terser with exactly the FR-001 options, no comment-stripping pre-pass (chosen) | 158,303 | 49,229 | 10,771 |

Largest modules after today's stripping, gzip on their own: `parser.js` 9.6 kB, `rules/catalogue.js` 8.1 kB, `diagram/geometry.js` 6.9 kB, `diagram/board.js` 6.7 kB, `rules/core.js` 6.4 kB, `rules/profile.js` 6.3 kB, `diagram/svg.js` 5.4 kB.

Growth from #81 to #122 (19 merges that touched `lib/`, measured with today's stripping): about 18.3 kB gzip, of which the catalogue is about 2.7 kB and code about 15.6 kB; one merge (#119, board crossings) added 6.0 kB of code.
So growth is mostly code, not catalogue text: about 1 kB per feature, of which about 0.2 to 0.5 kB is catalogue.

With either minifier at default options, `test/site.test.js` fails only on the banner check (the minifier drops the banner) and would fail on two literal checks that include single quotes (the minifier re-quotes them); every other site test passes.
With exactly the FR-001 options the banner is first, all three quoted literals are present, no known comment text is present, `ParseError` keeps its name, the four examples match the library in all three profiles and `RULES` matches; the same options with the comment-stripping pre-pass give byte-identical output, and two runs give identical bytes; minification takes about 0.4 s.

## Assumptions

- The docs-site does not read `site/eventline.js`; the landing page, `site/playground.js` and `site/app/index.html` load it.
- CI runs `npm ci` before `npm test`, so a dev dependency is installed wherever the site tests run; no workflow runs `scripts/build-site.js`, so the committed bundle is what ships.
- `specs/constitution.md` states the 60 kB budget as a MUST, so a budget change is a constitution change.
