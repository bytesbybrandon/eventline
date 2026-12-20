# Feature Specification: Load diagram kinds on demand to free the site bundle budget

**Feature Directory**: `specs/055-lazy-diagrams`

**Created**: 2026-12-20

**Status**: Draft

**Input**: User description: "Issue #196 (https://github.com/bytesbybrandon/eventline/issues/196): the landing page loads one script, `site/eventline.js`, and `test/site.test.js` keeps it under a gzip budget that went from 60,000 to 64,000 (#157) and to 66,000 (#34); flows left 97 bytes free (65,903). Keep in `site/eventline.js` only what the landing page needs on first load: the parser, the checks the playground runs, and the event model board. Move the other diagram kinds (context, containers, data flow, deployment, context map and flow) into files that load the first time their tab is opened, the way `site/format.js` loads for the formatter (#30). The library path from `lib/index.js` is unchanged for npm users; only the site bundling changes."

Acceptance on the issue: measure first; every tab in the playground and the modeling app still draws the same output, and links between diagrams still work across a lazy load; the page makes no request for a diagram file until its tab is opened, and a failed load shows an error in place of the diagram; `site/eventline.js` drops well below the limit, with a new budget for it and a budget for each split file in `test/site.test.js`, lowering the main limit if the saving allows; each split file has a freshness test like `site/eventline.js` and `site/format.js`.

## Measurements

Measured on `main` at 3ef7022 with the test's own method, `zlib.gzipSync` of the whole file, by rebuilding `site/eventline.js` with the bundler in `scripts/build-site.js` once per row with that part replaced by an empty stub.
Each row is the part's marginal cost: rows overlap (a helper shared by two parts counts in neither), so they do not add up to the total.
`site/eventline.js` on `main` is 214,298 bytes raw and 65,903 bytes gzip; a rebuild gives the same 65,903.

| Part | gzip bytes it adds |
|---|---:|
| context diagram builder (`system.js` `people`, `context`) | 341 |
| containers diagram builder (`system.js` `workersOf`, `containers`) | 615 |
| data flow diagram builder (`system.js` `recorderIndex`, `inlineFeeds`, `dataflow`) | 608 |
| deployment diagram builder (`system.js` `boundaryIndex` to `regionWorkers`, `deployment`) | 905 |
| context map builder (`system.js` `contextMap`) | 327 |
| flow diagram builder (`lib/diagram/flow.js`) | 302 |
| all six of those builders together | 3,528 |
| graph drawing the six share (`svg.js` `layoutLayered` and `renderGraph`, `layout.js`) | 1,656 |
| Mermaid and DOT export (`lib/diagram/export.js`) | 995 |
| links between diagrams (`links.js` `linkMap`, `sourceRanges`) | 1,531 |
| event model board builder (`board.js`) | 5,729 |
| event model board geometry (`geometry.js`) | 5,235 |
| event model board drawing (`svg.js` `renderBoard`, `legendItems`) | 1,253 |
| flow resolution and paths (`lib/flows.js`) | 1,049 |
| flow checks (`lib/rules/flows.js`) | 292 |
| rule catalogue (`lib/rules/catalogue.js`) | 11,369 |
| the catalogue's bad and good examples alone (38 pairs) | 1,965 |
| parser (`lib/parser.js`) | 9,239 |

A working prototype of the split proposed below (a scratch copy, not on this branch) gives these whole-file sizes, gzip:

| Variant | `site/eventline.js` | split file |
|---|---:|---:|
| `main` today | 65,903 | none |
| six builders, graph drawing and export split out (recommended) | 60,093 | 7,384 |
| the same with export kept in `site/eventline.js` | 61,085 | about 6,400 |
| the same with graph drawing kept in `site/eventline.js` | 61,655 | about 5,800 |

In the prototype, every kind in every example and in a model with `@link` drew byte for byte as `lib/` does in SVG, Mermaid and DOT with links on and off once the split file had loaded, and `check()` gave the same findings in every profile.
Before the split file loads, the event model board without links draws; everything else listed in FR-005 needs the split file.

The catalogue (11,369) is the largest part outside the parser, and its examples alone are 1,965; trimming it is out of scope here and noted as a possible follow-up.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The landing page loads less (Priority: P1)

A visitor opens the landing page and edits the playground model on the event model board.
The page loads a smaller `site/eventline.js` than today and no diagram file at all.

**Why this priority**: the issue exists to stop the first-load script from growing with every diagram feature.

**Independent Test**: Load the landing page in a real browser, edit the model on the board, and list the scripts the page requested.

**Acceptance Scenarios**:

1. **Given** the landing page with the board tab and links off, **When** the visitor scrolls to the playground and edits the model, **Then** the page requests `site/eventline.js` and never requests the diagram file.
2. **Given** the built site, **When** `test/site.test.js` runs, **Then** `site/eventline.js` is at or under its new budget (FR-010) and the test fails above it.

---

### User Story 2 - Every other tab draws the same, after one load (Priority: P1)

A modeler opens the containers tab in the playground or the modeling app.
The diagram file loads once, the diagram appears, and it is the same SVG the CLI draws; later tabs draw at once.

**Why this priority**: the split must not change a single drawn byte.

**Independent Test**: In a browser, open each non-board tab in turn on a model that can draw all seven kinds, and compare each SVG with `lib/` rendering the same model.

**Acceptance Scenarios**:

1. **Given** the playground on the board tab, **When** the modeler opens the containers tab for the first time, **Then** the page requests the diagram file once, shows that the diagram is loading in place of it, and then draws the diagram identical to `render(model, 'containers', 'svg', theme, opts)` from `lib/`.
2. **Given** the diagram file has loaded, **When** the modeler opens any other tab, **Then** no further diagram request is made and the tab draws at once.
3. **Given** an address that opens a non-board tab directly (`#play=...&d=deployment`), **When** the page loads, **Then** it loads both files and draws the deployment diagram.
4. **Given** a non-board tab is open, **When** the modeler downloads the SVG, **Then** the file is the diagram as the CLI writes it, as today.
5. **Given** the modeling app's practice review, **When** the modeler picks a non-board kind for the two side-by-side boards, **Then** both draw after one load.

---

### User Story 3 - Links between diagrams still work (Priority: P1)

A modeler turns links on, on the board, and follows a box to the containers diagram and back.

**Why this priority**: links are derived from every diagram's boxes, so they reach the split code even from the board.

**Independent Test**: In a browser, turn links on, on the board, follow a link to another diagram, and compare the links with `lib/`.

**Acceptance Scenarios**:

1. **Given** the board with links off, **When** the modeler turns links on, **Then** the diagram file loads (FR-005), and the board draws with the same link targets `lib/` gives.
2. **Given** links on, **When** the modeler follows a link to the containers diagram, **Then** the containers tab opens on the linked box.
3. **Given** a model with `@link(to="containers", node="view:Orders")`, **When** the playground checks it, **Then** the findings equal `check()` from `lib/`, including any `link-target` warning.

---

### User Story 4 - A failed load says so (Priority: P2)

A modeler on a flaky connection opens the deployment tab and the diagram file fails to load.

**Why this priority**: a silent blank board would look like a bug in the model.

**Independent Test**: In a browser, block the diagram file, open a non-board tab, then unblock it and open the tab again.

**Acceptance Scenarios**:

1. **Given** the diagram file cannot be fetched, **When** the modeler opens a non-board tab, **Then** an error in place of the diagram says it did not load and to check the connection and try again, and the event model board, the editor and the checks keep working.
2. **Given** a failed load, **When** the modeler opens a non-board tab again with the connection back, **Then** the page tries the load again and draws.

---

### Edge Cases

- The modeler switches tabs while the diagram file is loading: when it arrives, the tab open at that moment is drawn, never the one that started the load.
- Two playgrounds or a playground and a practice review on one page: the file loads once.
- A page that has already put `window.eventlineDiagrams` in place (a test, or a page that loads the file with its own script tag): no second load, as `loadEventline` does for `window.eventline`.
- A model the board cannot draw (nothing drawable) or that does not parse: no diagram load, as today nothing is drawn.
- A tab that is disabled because the model cannot draw it (no regions, no contexts, no flows): no load.
- A model with `@link` to the board only, `@link(to="eventmodel", ...)`, or with `url=` only: `check()` needs no split file.
- `window.eventline.render` called directly for a non-board kind, or for Mermaid or DOT, before the file loads: it throws an Error with `code` `NOT_LOADED` and a plain message, never a wrong result.

## Clarifications

### Session 2026-12-20

[NEEDS CLARIFICATION: Q1. One split file or one file per diagram kind? Recommended: one file, `site/diagrams.js`, for all six kinds. Each kind is only 302 to 905 bytes gzip, all six share 1,656 bytes of graph drawing, and links on the board need all six at once, so per-kind files add requests and a seventh shared file for little saving. Other options: one file per kind plus a shared graph file (seven files); two files, the flow diagram apart from the five system diagrams.]

[NEEDS CLARIFICATION: Q2. Besides opening a non-board tab, two things need the diagram code: turning links on (the board's links are derived from every diagram's boxes, `linkMap` builds all six) and checking a model with an `@link` that names a non-board diagram (`check()` builds that diagram to know its boxes). The issue says "no request for a diagram file until its tab is opened". Recommended: load the file in those two cases too, and say so in the acceptance; the outputs stay identical. Other options: with links on, the board links only to itself until a non-board tab has been opened (changes the drawn links); skip the `link-target` check for non-board diagrams in the browser until the file loads (changes the findings).]

[NEEDS CLARIFICATION: Q3. The graph drawing the six kinds share (`layoutLayered` and `renderGraph`) lives in `lib/diagram/svg.js` beside the board drawing, and the bundler splits whole files. Recommended: move those two functions unchanged into a new `lib/diagram/graph.js`, with `svg.js` exporting the helpers they use; the public API of `lib/index.js`, the npm package's behaviour and every output stay the same, but it is a change inside `lib/`, not only site bundling. Other option: leave graph drawing in `site/eventline.js` (61,655 instead of 60,093 bytes gzip) and change nothing in `lib/`.]

[NEEDS CLARIFICATION: Q4. Mermaid and DOT export (`lib/diagram/export.js`, 995 bytes gzip) is used by no page; only `render(..., 'mermaid' | 'dot')` reaches it. Recommended: move it into the split file, so `window.eventline.render` to Mermaid or DOT throws `NOT_LOADED` until the file has loaded. Other option: keep it in `site/eventline.js` (61,085 bytes gzip).]

[NEEDS CLARIFICATION: Q5. New budgets. With the recommended answers the prototype measures 60,093 bytes gzip for `site/eventline.js` and 7,384 for `site/diagrams.js`. Recommended: `site/eventline.js` at or under 62,000 bytes gzip (about 1.9 kB for #51 and what follows) and `site/diagrams.js` at or under 8,500 (room for about one more diagram kind); lowering 66,000 to 62,000 amends the constitution's Principle IV (a MINOR version, as #157 and #34 did). Other options: 61,000 and 8,000 (tight; the next feature likely raises it again); keep 66,000 and add only the split file's budget (no constitution change, but the room is not kept).]

## Requirements *(mandatory)*

### Functional Requirements

#### Bundles

- **FR-001**: `scripts/build-site.js` MUST write a second script, `site/diagrams.js` (name per Q1), bundled from the five system diagram builders in `lib/diagram/system.js`, the flow diagram builder in `lib/diagram/flow.js`, the graph drawing (Q3) and the Mermaid and DOT export (Q4), minified with the same terser options and a banner of its own.
- **FR-002**: `site/eventline.js` MUST NOT contain the code of FR-001; in its place it MUST contain stubs that call into `site/diagrams.js` once it has loaded and, before that, throw an Error with `code` `NOT_LOADED`.
  `entryOf` in `lib/diagram/links.js` already rethrows every code it does not skip, so a `NOT_LOADED` from a stub reaches the caller of `check()`, `render()` or `linkMap()` and never becomes a missing diagram.
- **FR-003**: Code that both files need MUST be bundled once, in `site/eventline.js`: the split file reaches it through the per-bundle externals map that `site/format.js` uses (#30), extended so `site/eventline.js` publishes the shared internal modules the split file needs (such as `lib/model.js`, `lib/summary.js`, `lib/flows.js`, `lib/diagram/svg.js` and `lib/diagram/geometry.js`) on one window global.
  No loader framework, no module format and no new dependency are added.
- **FR-004**: The library path from `lib/index.js` and the npm package MUST behave exactly as today for Node users: same exports, same outputs, no new runtime dependency, no file or network access; the only `lib/` change allowed is the move in Q3.

#### When the page loads the split file

- **FR-005**: The page MUST request the split file only when a call needs it: drawing a non-board kind, drawing the board with links on, or checking a model with an `@link` that names a non-board diagram (Q2).
  It MUST NOT request it for the board with links off, for a model that does not parse or has nothing to draw, or for a tab that is disabled.
- **FR-006**: The split file MUST load at most once per page, by one script element added to the document head, resolved against the same `base` as `site/eventline.js` (`''` on the landing page, `'../'` in the modeling app); a failed load MUST be retried on the next call that needs it, as `loadEventline` does.
- **FR-007**: Every page caller of `render()` and `check()` MUST handle `NOT_LOADED` by starting the load, showing that the diagram is loading in place of it, and drawing again when the load finishes: the playground's board (`drawBoard`, used by the landing page and the modeling app), its SVG download, `drawStatic` (the practice review's two boards) and the practice review's findings.
  The redraw MUST draw the tab and view current when the file arrives.
- **FR-008**: A failed load MUST show, in place of the diagram, an error that says the diagram did not load and to check the connection and try again; the board tab, the editor and the checks of a model without such an `@link` MUST keep working.
- **FR-009**: The event model board's edit loop with links off MUST stay synchronous and make no new call per edit beyond today's; the P0 budget of `mount` is unchanged.

#### Budgets and freshness

- **FR-010**: `test/site.test.js` MUST hold `site/eventline.js` at or under its new budget and the split file at or under its own (Q5), each measured as `zlib.gzipSync` of the whole file.
- **FR-011**: The split file MUST have a freshness test like those of `site/eventline.js` and `site/format.js`: loaded after `site/eventline.js` in `node:vm`, every kind of every playground example, and of a fixture with `@link` to a non-board diagram, MUST render byte for byte as `lib/` does in SVG, Mermaid and DOT with links on and off, and `check()` MUST equal `lib/` in every profile; the test names `node scripts/build-site.js` in its failure message.
- **FR-012**: A test MUST pin that `site/eventline.js` alone draws the board without links for every example, throws `NOT_LOADED` for a non-board kind, and does not contain the split code (a marker string from it, as the format test does for the parser).
- **FR-013**: The budget text MUST match the new numbers in `PERFORMANCE-STANDARDS.md` (Bundle budget and the measurements table), `docs/ARCHITECTURE.md`, the constitution's Principle IV (if the main budget changes), and `scripts/bench.js` MUST print the split file's size beside `site/eventline.js`.
- **FR-014**: No P0 function's body changes; the Q3 move keeps `layoutLayered` and `renderGraph` byte for byte apart from where their helpers come from, and `node scripts/bench.js` runs before and after with both tables in the PR.

### Key Entities

- **Main bundle** (`site/eventline.js`): the parser, `check()`, the event model board, links and flow paths, the lazy stubs, and the shared modules it publishes.
- **Split file** (`site/diagrams.js`): the six non-board builders, graph drawing and export, using the main bundle's shared modules.
- **Diagram loader** (in `site/playground.js`): loads the split file once per page and retries after a failure.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `site/eventline.js` is at most about 60,100 bytes gzip with the recommended answers, at least 5,800 bytes under today's 65,903.
- **SC-002**: A real-browser run of the landing page with the board and links off shows no request for the split file; opening a non-board tab shows exactly one.
- **SC-003**: The freshness test compares at least every kind of every playground example in three formats with links on and off, with zero differences.
- **SC-004**: `npm test` passes from the root with no golden regenerated.

## Assumptions

- The site build and the tests are the only producers and judges of `site/*.js`; GitHub Pages serves `site/` as files, so a second script needs no server change.
- The docs site does not load `site/eventline.js`, so it is unaffected.
- No version bump in this PR; the release note goes in the PR body.
- The catalogue's size is out of scope and noted as a follow-up.
