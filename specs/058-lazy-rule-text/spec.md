# Feature Specification: Strip rule explanations from the site bundle to free budget room

**Feature Directory**: `specs/058-lazy-rule-text`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description: "Issue #213 (https://github.com/bytesbybrandon/eventline/issues/213): `site/eventline.js` is 62,087 bytes gzip against its 62,500 budget, so the next feature of any size hits the limit. `lib/rules/catalogue.js` is about 12.8 KB gzip on its own, and most of it is prose: each rule's long explanation and its fix. The board and the checks need only each rule's id, profile, severity, category and short title. Keep the data the checks and the board need in the main bundle. Move the long explanations and fixes into a file the site loads only when someone opens a finding's explanation, the same way `site/diagrams.js` loads the non-board diagrams (#196). The command line, `eventline-axi rules`, `docs/RULES.md` and the library API keep every field, unchanged. Keep the 62,500 budget, so the room freed is available to features. Report the main bundle and the new file's gzip sizes before and after."

The scope was narrowed by owner decision (see Clarifications): nothing on the site shows rule text, so the text leaves the browser bundle and no on-demand file is added.

## Measurements

Measured on `main` at 00ee8a9 with the test's own method, `zlib.gzipSync` of the whole file.
`site/eventline.js` on `main` is 200,835 bytes raw and 62,087 bytes gzip; `site/diagrams.js` is 22,570 raw and 7,533 gzip; `site/format.js` is 5,041 raw and 2,254 gzip.

A scratch build that replaced the catalogue with plain data lacking the named fields, minified with the build's terser options, gives these sizes for `site/eventline.js`.
The scratch build of the unchanged bundle measured 62,031, 56 bytes under the real file because it had no banner, so each row is accurate to about 100 bytes.

| Variant | gzip |
|---|---:|
| `main` today | 62,087 |
| `why` and `fix` stripped | about 55,470 |
| `why`, `fix` and `example` stripped (chosen) | about 53,240 |

A prototype of the chosen strip in `scripts/build-site.js` (a scratch change, not on this branch) built `site/eventline.js` at 171,132 bytes raw and 53,244 bytes gzip, 8,843 under `main`, with `site/diagrams.js` and `site/format.js` byte-identical.

The catalogue has 93 rules; 41 of them carry an `example` with a bad and a good model.
Nothing under `site/` reads `why`, `fix` or `example`: the playground's "why" on each finding is a link that opens the rule's section of the docs site in a new tab (`site/playground.js`, `paintIssueList`).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The landing page loads less (Priority: P1)

A visitor opens the landing page and edits the playground model.
The page loads a smaller `site/eventline.js` than today, and the checks, the board and the findings list behave exactly as before.

**Why this priority**: the issue exists to give back room under the 62,500 budget for features.

**Independent Test**: Build the site, measure `site/eventline.js`, and compare the playground's findings for every example with `lib/`.

**Acceptance Scenarios**:

1. **Given** the built site, **When** `test/site.test.js` runs, **Then** `site/eventline.js` is at or under 62,500 bytes gzip and holds none of the rules' `why`, `fix` or `example` text.
2. **Given** a model with findings in the playground, **When** the visitor reads the findings list, **Then** every finding, its category, its line button and its "why" link to the docs site are as on `main`.

---

### User Story 2 - Everything outside the page is unchanged (Priority: P1)

A Node user calls `require('eventline-axi').RULES`, runs `eventline-axi rules`, or reads `docs/RULES.md`.
Every rule has every field it has today, with the same values.

**Why this priority**: the issue fixes the CLI, `docs/RULES.md` and the library API as unchanged.

**Independent Test**: Compare `RULES` from `lib/index.js`, the output of `eventline-axi rules` in each format, and `docs/RULES.md` with `main`.

**Acceptance Scenarios**:

1. **Given** the change, **When** a test serializes `RULES` from `lib/index.js`, **Then** it equals `main`'s, field for field.
2. **Given** the change, **When** `node scripts/build-rules-doc.js` runs, **Then** `docs/RULES.md` is byte for byte unchanged.

---

### Edge Cases

- A rule added to or edited in the catalogue without `node scripts/build-site.js`: the freshness test fails, as today.
- A rule given a new prose field later: it stays in the browser bundle unless it is added to the stripped list, so the strip never drops a field the checks read.
- `check()` in the browser reads only `severity`, `category` and `profile` of a rule, through `BY_ID` and the host definition, so its findings are unchanged.
- The host definition in `lib/rules/host.js` copies `why` and `fix` into its rule list; in the browser those are absent, and nothing in the browser reads them.

## Clarifications

### Session 2026-12-21

- Q: The site shows no rule text today. Add an in-page explanation that loads the text on demand, or strip the text? → A: Strip `why`, `fix` and `example` from the rules in the browser bundle at build time, add no in-page explanation and no new file, and keep the "why" link to the docs site as it is.
- Q: What does `window.eventline.RULES` hold in the browser? → A: Every field but `why`, `fix` and `example`; the Node library, `eventline-axi rules` and `docs/RULES.md` stay byte for byte.
- Q: Budgets? → A: `site/eventline.js` stays at 62,500 bytes gzip; there is no second budget.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `scripts/build-site.js` MUST build `site/eventline.js` with the rules' `why`, `fix` and `example` removed, at build time.
- **FR-002**: `site/eventline.js` MUST keep every other catalogue field of every rule (`id`, `namespace`, `tier`, `profile`, `severity`, `category`, `title`, `slicerm` where present), the categories, the profile list and the profile definitions, in the catalogue's order.
- **FR-003**: `check()` in `site/eventline.js` MUST return exactly what `check()` from `lib/` returns, in every profile, for every playground example.
- **FR-004**: The library path from `lib/index.js`, the CLI (`eventline-axi rules` in every format) and `docs/RULES.md` MUST stay byte for byte as on `main`: same exports, same fields, same values, no new runtime dependency, no file or network access.
  The rule text stays authored in one place, `lib/rules/catalogue.js`, as `AGENTS.md` tells contributors.
- **FR-005**: `site/playground.js`, `site/diagrams.js` and `site/format.js` MUST NOT change; the "why" link stays a link to the rule's section of the docs site.
- **FR-006**: `test/site.test.js` MUST compare `window.eventline.RULES` with `lib`'s `RULES` minus `why`, `fix` and `example`, field for field, and MUST fail if any rule in `site/eventline.js` carries one of those fields.
- **FR-007**: `test/site.test.js` MUST keep `site/eventline.js` at or under 62,500 bytes gzip, unchanged.
- **FR-008**: `PERFORMANCE-STANDARDS.md` (the measurements table) and `docs/ARCHITECTURE.md` MUST say that the browser bundle carries the rules without their text, with the new size.
- **FR-009**: No P0 function in `lib/` changes its body; if the plan finds one must, `node scripts/bench.js` runs before and after with both tables in the PR.

### Key Entities

- **Rule text**: a rule's `why`, `fix` and `example`, the fields `docs/RULES.md` and `eventline-axi rules` show and the site does not.
- **Browser catalogue**: the catalogue as `site/eventline.js` holds it, every rule without its rule text.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `site/eventline.js` is at or under 62,500 bytes gzip and at least 8,000 bytes smaller than `main`'s 62,087 (the prototype measured 53,244).
- **SC-002**: The freshness test compares every kept field of all 93 rules between the bundle and `lib/`, with zero differences, and `check()` output for every example in every profile, with zero differences.
- **SC-003**: `RULES` from `lib/index.js`, `eventline-axi rules` output and `docs/RULES.md` are identical to `main`'s.
- **SC-004**: `npm test` passes from the root with no golden regenerated.

## Assumptions

- "Library API" in the issue means the npm package's `lib/index.js`; `window.eventline` in the browser is the site's own bundle, as #196 treated it when its stubs began to throw `NOT_LOADED`.
- The practice review in the modeling app and the board's finding marks show no rule text and are unaffected.
- The 62,500 budget is not lowered; the room freed stays for features, so the constitution's Principle IV is unchanged.
- Lane #212 also rebuilds `site/eventline.js`; whichever merges second rebuilds the bundles after rebasing.
