# Feature Specification: Load rule explanations on demand to free site bundle room

**Feature Directory**: `specs/058-lazy-rule-text`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description: "Issue #213 (https://github.com/bytesbybrandon/eventline/issues/213): `site/eventline.js` is 62,087 bytes gzip against its 62,500 budget, so the next feature of any size hits the limit. `lib/rules/catalogue.js` is about 12.8 KB gzip on its own, and most of it is prose: each rule's long explanation and its fix. The board and the checks need only each rule's id, profile, severity, category and short title. Keep the data the checks and the board need in the main bundle. Move the long explanations and fixes into a file the site loads only when someone opens a finding's explanation, the same way `site/diagrams.js` loads the non-board diagrams (#196). The command line, `eventline-axi rules`, `docs/RULES.md` and the library API keep every field, unchanged. Keep the 62,500 budget, so the room freed is available to features. Report the main bundle and the new file's gzip sizes before and after."

## Measurements

Measured on `main` at 00ee8a9 with the test's own method, `zlib.gzipSync` of the whole file.
`site/eventline.js` on `main` is 200,835 bytes raw and 62,087 bytes gzip; `site/diagrams.js` is 22,570 raw and 7,533 gzip; `site/format.js` is 5,041 raw and 2,254 gzip.

The rows below are estimates from a scratch build that replaced the catalogue with plain data lacking the named fields, minified with the build's terser options.
The scratch build of the unchanged bundle measured 62,031, so each row is accurate to about 100 bytes.

| Variant | `site/eventline.js` gzip | text file gzip |
|---|---:|---:|
| `main` today | 62,087 | none |
| `why` and `fix` moved out | about 55,400 | about 8,050 |
| `why`, `fix` and `example` moved out | about 53,200 | about 10,050 |

The catalogue has 93 rules; 41 of them carry an `example` with a bad and a good model.
Nothing under `site/` reads `why`, `fix` or `example` today: the playground's "why" on each finding is a link that opens the rule's section of the docs site in a new tab (`site/playground.js`, `paintIssueList`).
So this change both moves the text out of the main bundle and adds the in-page explanation the issue describes.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The landing page loads less (Priority: P1)

A visitor opens the landing page and edits the playground model.
The page loads a smaller `site/eventline.js` than today and no rule text file.

**Why this priority**: the issue exists to give back room under the 62,500 budget for features.

**Independent Test**: Load the landing page in a real browser, edit the model so it has findings, and list the scripts the page requested.

**Acceptance Scenarios**:

1. **Given** the landing page with a model that has findings, **When** the visitor edits the model and never opens a finding's explanation, **Then** the page never requests the rule text file.
2. **Given** the built site, **When** `test/site.test.js` runs, **Then** `site/eventline.js` is at or under 62,500 bytes gzip and the rule text file is at or under its own budget (FR-009).

---

### User Story 2 - A finding explains itself in place (Priority: P1)

A modeler sees the finding "A command never records an event" under the playground editor and wants to know why it matters and how to fix it.
They open the finding's explanation; the rule text file loads once, and the explanation appears.
Opening a second finding's explanation shows it at once.

**Why this priority**: it is the moment the issue names for the load, and without it the text file has no reader.

**Independent Test**: In a browser, open the explanation of a finding, compare the text shown with the rule's `why` and `fix` in `lib/rules/catalogue.js`, then open another one and check that no second request was made.

**Acceptance Scenarios**:

1. **Given** a finding in the playground's findings list, **When** the modeler opens its explanation for the first time on the page, **Then** the page requests the rule text file once, shows that the explanation is loading in its place, and then shows the rule's explanation and its fix, word for word as `docs/RULES.md` gives them. [NEEDS CLARIFICATION: Q1, where and how the explanation is opened and shown; Q2, whether the bad and good example is shown too.]
2. **Given** the rule text file has loaded, **When** the modeler opens any other finding's explanation, **Then** no further request is made and the explanation shows at once.
3. **Given** an open explanation, **When** the modeler closes it or edits the model, **Then** the findings list behaves as today: it repaints from the new findings, and keyboard and screen reader users can open and close each explanation.
4. **Given** the modeling app, which mounts the same playground, **When** the modeler opens a finding's explanation there, **Then** it behaves the same, loading the file relative to the app's `../` base.

---

### User Story 3 - A failed load says so (Priority: P2)

A modeler on a flaky connection opens a finding's explanation and the rule text file fails to load.

**Why this priority**: a silent empty explanation would look like a missing rule.

**Independent Test**: In a browser, block the rule text file, open an explanation, then unblock it and open the explanation again.

**Acceptance Scenarios**:

1. **Given** the rule text file cannot be fetched, **When** the modeler opens a finding's explanation, **Then** a message in place of the explanation says it did not load, offers the rule's section of the docs site as a link, and the editor, the board and the checks keep working.
2. **Given** a failed load, **When** the modeler opens an explanation again with the connection back, **Then** the page tries the load again and shows the explanation.

---

### User Story 4 - Everything outside the page is unchanged (Priority: P1)

A Node user calls `require('eventline-axi').RULES`, runs `eventline-axi rules`, or reads `docs/RULES.md`.
Every rule has every field it has today, with the same values.

**Why this priority**: the issue fixes the CLI, `docs/RULES.md` and the library API as unchanged.

**Independent Test**: Compare `RULES` from `lib/index.js`, the JSON output of `eventline-axi rules`, and `docs/RULES.md` with `main`.

**Acceptance Scenarios**:

1. **Given** the change, **When** a test serializes `RULES` from `lib/index.js`, **Then** it equals `main`'s, field for field.
2. **Given** the change, **When** `node scripts/build-rules-doc.js` runs, **Then** `docs/RULES.md` is byte for byte unchanged.

---

### Edge Cases

- Two playgrounds on one page, or one playground opening several explanations while the file is loading: the file loads once.
- A page that has already put the rule text in place itself (a test, or a page with its own script tag): no second load, as `loadDiagrams` does for `window.eventlineDiagrams`.
- The modeler edits the model while an explanation is loading: the findings list repaints as today, and the load still completes so the next open is immediate.
- A finding from a rule with no entry in the rule text (an extension's rule, which the browser cannot load, or the kernel's `rule-failed`): its explanation says there is no explanation in the page and keeps the docs link; never an empty box. [NEEDS CLARIFICATION: Q1 covers whether such findings show an explanation control at all.]
- The findings list shows its first eight findings; an explanation opened under "Show all" behaves the same.
- `window.eventline.RULES` read in the browser before the file has loaded. [NEEDS CLARIFICATION: Q3, what it holds.]

## Requirements *(mandatory)*

### Functional Requirements

#### Bundles

- **FR-001**: `scripts/build-site.js` MUST write a new script, the rule text file (named in Q4), that holds the moved text of every catalogue rule, keyed by rule id, minified like the other bundles with a banner of its own.
- **FR-002**: `site/eventline.js` MUST NOT contain the moved text: `why` and `fix` of every rule [NEEDS CLARIFICATION: Q2, and `example`].
  It MUST keep every other catalogue field: `id`, `namespace`, `tier`, `profile`, `severity`, `category`, `title`, `slicerm`, the categories, the profile list and the profile definitions.
- **FR-003**: `check()` in `site/eventline.js` MUST return exactly what `check()` from `lib/` returns, in every profile, for every playground example, before the rule text file has loaded.
- **FR-004**: The library path from `lib/index.js`, the CLI (`eventline-axi rules` in every format) and `docs/RULES.md` MUST stay byte for byte as on `main`: same exports, same fields, same values, no new runtime dependency, no file or network access.
  The rule text stays authored in one place, `lib/rules/catalogue.js`, as `AGENTS.md` tells contributors.

#### When the page loads the rule text file

- **FR-005**: The page MUST request the rule text file only when the modeler opens a finding's explanation.
- **FR-006**: One loader in `site/playground.js` MUST own the rule text file for the whole page, with the behaviour of `loadDiagrams`: one load at a time, no load when the text is already in place, a file that loads but sets nothing counts as a failure, and after a failure only a new open of an explanation tries again.
- **FR-007**: While the file loads, the opened explanation MUST say it is loading; on success it MUST show the rule's text; on failure it MUST say the explanation did not load and give the docs link.
- **FR-008**: The explanation control MUST be a native button or disclosure with an accessible name that names the rule, reachable by keyboard, with its expanded state exposed to assistive technology. [NEEDS CLARIFICATION: Q1 fixes its form.]

#### Budgets and freshness

- **FR-009**: `test/site.test.js` MUST hold `site/eventline.js` at or under 62,500 bytes gzip, unchanged, and the rule text file at or under its own budget [NEEDS CLARIFICATION: Q4], each measured as `zlib.gzipSync` of the whole file.
- **FR-010**: The rule text file MUST have a freshness test: its text for every rule equals the catalogue's in `lib/`, and it holds an entry for every rule, so a rule added or edited without `node scripts/build-site.js` fails the test.
- **FR-011**: The test that compares `window.eventline.RULES` with `lib`'s `RULES` MUST be updated to the answer to Q3 and stay a freshness test for every field the main bundle keeps.
- **FR-012**: Tests MUST pin the loader and the explanation in `test/playground.test.js` over the fake DOM: no request before an explanation is opened, one request for several opens, the loading, shown and failed states, and retry on a new open after a failure.
- **FR-013**: The budget text MUST match the new numbers in `PERFORMANCE-STANDARDS.md` (Bundle budget and the measurements table) and `docs/ARCHITECTURE.md`, and `scripts/bench.js` MUST print the rule text file's size beside the other bundles.
- **FR-014**: No P0 function in `lib/` changes its body; if a plan finds one must, `node scripts/bench.js` runs before and after with both tables in the PR.

### Key Entities

- **Rule text**: for one rule id, its `why` and `fix` [Q2: and `example` when it has one], the same strings as the catalogue entry.
- **Rule text file**: a script the site loads on demand that puts every rule's text on one global, keyed by rule id.
- **Explanation**: the in-page view of one finding's rule text, opened from the findings list.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `site/eventline.js` is at or under 62,500 bytes gzip and at least 6,000 bytes smaller than `main`'s 62,087 (estimates: about 55,400 with `why` and `fix` moved, about 53,200 with `example` too).
- **SC-002**: A real-browser run of the landing page with findings shows no request for the rule text file until an explanation is opened, and exactly one after several are opened.
- **SC-003**: The freshness tests compare every field of every one of the 93 rules between the bundles and `lib/`, with zero differences.
- **SC-004**: `RULES` from `lib/index.js`, `eventline-axi rules --format json` and `docs/RULES.md` are identical to `main`'s.
- **SC-005**: `npm test` passes from the root with no golden regenerated.

## Assumptions

- "Library API" in the issue means the npm package's `lib/index.js`; `window.eventline` in the browser is the site's own bundle, as #196 treated it when its stubs began to throw `NOT_LOADED`.
- The practice review in the modeling app prints findings as plain text and is out of scope; it gains no explanation.
- The board's finding marks, whose SVG titles list the finding messages, are out of scope.
- The "why" link's target, the rule's section on the docs site, stays available as the fallback and the full reference.
- The 62,500 budget is not lowered; the room freed stays for features, as the issue asks, so the constitution's Principle IV is unchanged.
- Lane #212 also rebuilds `site/eventline.js`; whichever merges second rebuilds the bundles after rebasing.
