# Feature Specification: productline's app shell and the early test

**Feature Directory**: `specs/071-productline-app-shell`

**Created**: 2026-12-25

**Status**: Clarified 2026-12-25

**Input**: Lane C2 of the productline plan: "productline's app, grown from archline's, with a plain model text box beside archline's canvas, following typing live", on a project saved by the project store of [spec 069](../069-productline/spec.md) (`products/productline/src/project/`).
It is the tool for the test the [brief](../069-productline/brief.md) asks for under "Stop or narrow": live sync tried with a plain text box before eventline's editor is rebuilt.
The owner runs that test and makes the go-or-narrow call; this lane builds the tool and measures nothing about people.

## Summary

archline's React app moves to `products/productline/app/` and becomes productline's app.
One source tree builds it twice: once as archline's app at `/productline/archline/`, unchanged, and once as productline's app at `/productline/app/`.
productline's app opens a project with only the Model: a text box and one "Add Architecture" button.
With Architecture on, the text box sits in the left panel beside archline's canvas, and the diagram follows the text as it is typed.
`/productline/` stays the products page it is today; the landing page there is a later lane.
The app is reached by its address only: this lane adds no link to it from the products page or from eventline.

## Decisions

| # | Decision | Why |
|---|---|---|
| D1 | Move the app with `git mv` and build it twice, rather than make a new app that imports archline's components | archline's app is not a library: its components reach each other through the `@/` alias, its Tailwind and theme files, and its configs; archline's `test/dependencies.test.js` fails any app import that leaves `app/`, and `test/product-boundaries.test.js` fails a package that imports another's files by path. A second app would copy every config and break both guards; a second build needs a base, a route table and an output folder. |
| D2 | The archline build keeps its behaviour, its output folder (`dist/`) and its tests | archline's app must stay up at its address until the old-address lane (spec 069 D6); 33 e2e specs and the pixel references pin it |
| D3 | The productline build is chosen by Vite's mode, and code only one build uses is left out of the other | Each address loads only what it needs; the route weight check holds both |
| D4 | The project store is reached only through adapter files, as the engine is through `src/lib/archline.ts` and `src/lib/engine.ts` | The same boundary rule as `archline-axi` (archline spec 010 FR-003), so views never write storage themselves |
| D6 | The productline build never writes a key archline's app reads | Both apps share one origin's storage; archline's saved document and preferences must survive a visit to productline untouched |
| D5 | The app keeps the last text that drew in memory for the whole visit | The store writes `drawn` only when a burst ends, 2 seconds after the last key, but the diagram redraws after 140 ms; without its own copy the app would have no last good diagram in the middle of a burst |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Add Architecture with one click (Priority: P1)

An engineer opens `/productline/app/`, types or pastes a model into the text box, and presses "Add Architecture".
archline's diagram of the model appears beside the text, with archline's panels around it.

**Why this priority**: the brief's "Stop or narrow" test asks whether someone with a model adds Architecture once it takes one click; the owner runs that test with this tool.

**Independent Test**: Open the productline build in Chromium with empty storage, paste `products/eventline/examples/billing.dsl`, press "Add Architecture", and check the canvas.

**Acceptance Scenarios**:

1. **Given** a new project, **When** the app opens, **Then** it shows the text box and one "Add Architecture" button, and no canvas, Architecture tab, message or count (spec 069 FR-011).
2. **Given** `billing.dsl` in the text box, **When** the engineer presses "Add Architecture", **Then** the diagram of `billing.dsl` with archline's default `.arch` text appears, the text box stays in view beside it, and the project record gains `project.architecture` with `on: true`.
3. **Given** Architecture on, **When** the engineer presses "Hide Architecture", **Then** the app shows the Model alone again, and pressing "Add Architecture" brings back the same `.arch` text, positions and timeline (spec 069 FR-010).

---

### User Story 2 - Type and watch the diagram follow (Priority: P1)

With Architecture on, the engineer types a new command into the text box.
The diagram shows it moments later, boxes they moved stay where they put them, and a half-typed line leaves the last good diagram in place with a note that it is behind.

**Why this priority**: it is the promise of live sync (spec 069 D1) and the acceptance demo of this lane.

**Independent Test**: An e2e spec on the productline build types a command into `billing.dsl` one key at a time and times the diagram's change.

**Acceptance Scenarios**:

1. **Given** `billing.dsl` with Architecture on, **When** the engineer types a new command, **Then** the diagram shows the command's service and read model within 300 ms of the last key, the 140 ms pause included, as the in-page clock of SC-001 measures it (spec 069 FR-012, SC-003).
2. **Given** a box moved by hand, **When** the engineer edits the model, **Then** the box keeps its place (spec 069 FR-014).
3. **Given** a model that draws, **When** the engineer types half a line that does not parse, **Then** the last good diagram stays and the canvas says in words that it is behind the model, with the first error and its line (spec 069 FR-013).
4. **Given** the diagram is behind, **When** the line is finished, **Then** the note goes away and the diagram shows the new text.
5. **Given** a choice made in archline's panels, such as microservices or a cache on `OverdueInvoices`, **When** the engineer edits the model, **Then** the choice stays where it still applies, and a choice or position that names something the model no longer has is kept and named on screen (spec 069 FR-014).
6. **Given** a burst of typing, **When** the engineer presses Undo in the header, **Then** the whole burst is undone in one step, model and timeline together (spec 069 FR-018 to FR-020).

---

### User Story 3 - Reload, and a second tab (Priority: P1)

The engineer reloads the page, or opens the project in a second tab, and finds the same text, positions and choices.
When they type in one tab, the other follows.

**Why this priority**: the early test's last two steps, and what makes the project one thing rather than one view.

**Independent Test**: An e2e spec reloads after typing, moving a box and making a choice; a second spec opens two pages in one browser context and types in the first.

**Acceptance Scenarios**:

1. **Given** text typed, a box moved and a style chosen, **When** the page reloads, even within 2 seconds of the last key, **Then** the text, the box's place, the style and whether Architecture is on are as they were.
2. **Given** a reload while the text does not parse, **Then** the diagram is the last good one and says it is behind (spec 069 FR-004).
3. **Given** the same project open in two tabs, **When** the engineer types in the first and stops, **Then** the second shows the new text and diagram within 2.5 seconds of the last key, the store's 2-second burst included, as the in-page clock of SC-001 measures it; the second tab redraws at once when the stored record arrives, with no 140 ms pause.
4. **Given** the same project open in two tabs, **When** a box is moved in the first, **Then** the second shows it moved, and its undo list is kept (spec 069 FR-023).
5. **Given** both tabs typed into the model before either saved, **When** the second one saves, including the save that ends its burst when the first tab's record arrives, **Then** it keeps this tab's text on screen and asks whether to keep this tab's version, saving the other as a new project, or to load the other one (spec 069 FR-025).

---

### User Story 4 - archline's app stays as it is (Priority: P1)

Someone who uses archline's app at `/productline/archline/` sees no change.

**Why this priority**: spec 069 D6 keeps archline's app up until the old addresses forward to productline.

**Independent Test**: archline's whole e2e suite, pixel checks included, runs unchanged against the archline build in CI's pinned Playwright image.

**Acceptance Scenarios**:

1. **Given** the moved app, **When** CI runs the archline build's e2e suite, **Then** every spec passes with no change to what it checks, and no file under `e2e/visual/references/` changes.
2. **Given** a document saved by archline's app before the move, **When** archline's app opens, **Then** it opens as before.
3. **Given** a document and preferences saved by archline's app, **When** someone uses productline's app on the same origin (adds Architecture, types, moves a box, changes a style, resizes a panel, switches the animation), **Then** every key archline's app reads, `archline.document` included, is byte for byte what it was.

---

### User Story 5 - Pick another saved project (Priority: P2)

The engineer picks one of the models already saved in this browser, or starts a new project, from a list in the Model panel.

**Why this priority**: the test is for someone with a model, and models are already saved by eventline's app.

**Independent Test**: With two eventline records and two practice attempts, one running and one finished, in storage, the list shows the two models and "New project".

**Acceptance Scenarios**:

1. **Given** models saved by eventline's app, **When** the app opens, **Then** the list shows each by name, most recently changed first, and no practice attempt.
2. **Given** a model saved by eventline's app, **When** the engineer picks it and adds Architecture, **Then** eventline's app still opens it with its text (spec 069 SC-001).

---

### Edge Cases

- **Empty model with Architecture on:** archline's baseline is drawn, as archline's app shows with no model (spec 069 Edge Cases).
- **Architecture added while the text does not parse, with nothing drawn before:** the canvas says it needs a model it can read and draws as soon as there is one.
- **The `.arch` text becomes invalid after a model edit, or `decodeDocument` refuses the result:** the project opens, the Arch tab shows the text and the error, the canvas keeps the last good diagram with the reason, and nothing is lost (spec 069 FR-016).
- **Storage full or blocked:** the header says "Not saved", the app keeps working in memory, and the first failure shows a message (the `storage` result).
- **Project deleted in another tab:** the open tab keeps what it holds and offers to save it as a new project (the `deleted` result).
- **A `project` field saved by a newer productline, or damaged:** the Model opens; Architecture says it cannot be read and why, "Add Architecture" is not offered, and nothing in `project` is written until the engineer chooses to discard it (the `newer` and `damaged` results).
- **`#project=<id>` naming a running or paused practice attempt, or nothing:** the app says so and opens a new project instead (the `practice` and `deleted` results).
- **`#project=<id>` naming a finished practice attempt:** the store opens it read-only (`readOnly`); the app shows its text in a read-only text box with no "Add Architecture", says it is a finished attempt that eventline's app owns, and writes nothing (spec 069 FR-007).
- **A position or `.arch` line naming a node the model no longer has:** it is kept, and the canvas header names it.
- **A rename typed letter by letter:** what the old name had is kept and named as naming nothing, as spec 069 D7 says; nothing guesses a rename.
- **Ctrl+Z inside the text box:** the browser's own undo, whose result is an ordinary edit (spec 069 FR-021); outside a text field it is the project's undo.

## Clarifications

### Session 2026-12-25

Team lead calls:

- Q: Does this lane have a project list (User Story 5)? → A: Yes: a plain list of the saved projects in the Model panel, practice attempts left out, with "New project"; lane C3 replaces it with eventline's model list.
- Q: Are share links in this lane? → A: No: lane C3's "share and files" builds them, and `#project=<id>` is the only address this lane writes.
- Q: Does this lane offer to point a retyped name's choices at another element (spec 069 FR-017, first sentence)? → A: No: this lane names what a retyped name left behind (FR-033), and the offer waits for the rename work in the Model spec.
- Q: Move the app or make a new one that imports archline's components? → A: Move it and build it twice (D1), with the pure move as the first commit, opened as a draft pull request so CI's pinned image runs the pixel checks before the shell is built on it; if they fail, the work stops and is reported to the team lead, who decides (FR-003).

Spec review, 2026-12-25 (team lead):

- Q: Can the productline build write archline's keys? → A: Never: archline's persistence, document hook and share-link hook stay out of the productline build (FR-004), its preferences use `productline.v1.ui.*` keys (FR-042), and an e2e spec proves `archline.document` is byte-identical after editing in productline (User Story 4 scenario 3).
- Q: Does this lane measure whether people add Architecture? → A: No: the owner runs the early test and makes the go-or-narrow call; this lane builds the tool, reached by its address, with no link from the products page or eventline (FR-009).
- Q: How are the timings measured? → A: With the page's own clock (`performance.mark`), the second tab redrawing at once on a stored record, and the timing specs running in CI's pinned image (SC-001, FR-043).
- Q: What happens when the flush before taking another tab's record conflicts? → A: The conflict dialog, with this tab's text kept; the app acts on the flush result itself, since `external` discards it (FR-043).
- Q: How are finished practice attempts shown? → A: Read-only, as the store's `readOnly` says (Edge Cases, FR-044).

## Requirements *(mandatory)*

### The move and the two builds

- **FR-001**: The app MUST move from `products/archline/app/` to `products/productline/app/` with its history (`git mv`), as the private package `productline-app`, AGPL-3.0-only, listed in the root `package.json` workspaces in place of the old path.
  Note 2026-12-25: the owner changed this license to FSL-1.1-MIT (Functional Source License 1.1, MIT future license); the line above is history.
- **FR-002**: `npm run build` in the app MUST build archline's app into `dist/` at the address `pages.json` names `archline`, with today's routes, and productline's app into `dist-productline/` at a new `pages.json` key `productline`, `/productline/app/`, whose only route is `/`.
- **FR-003**: The archline build MUST behave as before the move: its e2e specs change only in paths, and this feature MUST NOT add, remove or rewrite any file under `e2e/visual/references/`.
  If the pixel checks fail after the move, the work MUST stop and be reported to the team lead, who decides what happens next, before anything else is built on it.
- **FR-004**: Each build MUST leave out the code only the other uses: archline's landing page, docs, `src/lib/persistence.ts`, `src/hooks/use-archline-document.ts` and `src/hooks/use-share-links.ts` (with its `#m=` listener) are not in the productline build, and the project store is not in the archline build; a build check MUST fail when one of them is.
- **FR-005**: `scripts/check-route-weights.mjs` MUST check both builds, the productline workspace against the same 285 kB ceiling as archline's `/app`.
- **FR-006**: `scripts/build-pages.js` MUST copy `dist-productline/` to the folder `productline` names, and refuse a `productline` folder that is not below `site` or that equals `root` or `archline`; `test/build-pages.test.js` MUST cover it.
- **FR-007**: `pages.yml` and `ci.yml` MUST build and publish both builds from the new path, the CI app job MUST run the app's lint, typecheck, build and e2e there, in the pinned Playwright image, and the disclosure check MUST list `products/productline/app` in place of `products/archline/app`; it stays required.
  The productline build's e2e specs MUST have their own Playwright config and their own server at the productline address, and the job MUST run both suites; archline's config and server keep serving only archline's build.
- **FR-008**: `npm run dev` at the root MUST serve productline's app at its address beside the other parts.
- **FR-009**: `pages/index.html`, the page at `/productline/`, MUST NOT change, and nothing in this lane MAY link to the productline app.

### Guards

- **FR-010**: archline's engine boundary guards MUST keep working on the new path: the `engineOnly` lint rule, `scripts/check-engine-rule.mjs`, and `products/archline/test/dependencies.test.js`, which MUST read the app at its new path.
- **FR-011**: Only `src/lib/project.ts`, which re-exports what the app uses of `productline-project` as `src/lib/archline.ts` does for the engine, and the store adapter beside it, which builds the store over `localStorage` as `src/lib/persistence.ts` does for archline's document, MAY import `productline-project`.
- **FR-012**: The lint rules MUST mirror archline's: a path rule like `engineOnly` for `productline-project`, and the store adapter added to the `adapters` pattern, so views reach the store only through a hook; a check like `check-engine-rule.mjs` MUST fail a sample view that imports `productline-project` or the store adapter.

### Paths in docs and scripts

- **FR-013**: Every file that names the old path MUST name the new one, or say that it moved: `AGENTS.md`, `AI_RULES.md`, the AGPL-3.0-only exception in the root `README.md`, `products/archline/README.md`, a note on archline's ADR-0021 that the app moved (the ADR's decision text stays), `products/eventline/docs/ARCHITECTURE.md` (its local preview steps), `e2e/visual/run.mjs`, `e2e/visual/capture-dyad.mjs` and `scripts/dev.mjs`.

### The Model alone

- **FR-020**: The app MUST open the project named by `#project=<id>`, else the last project opened in this browser (the field `last` of `productline.v1.meta`, written each time a project opens), else a new project.
  A new project is in memory only until its first key or other change, which runs the store's `create` at once, before the burst starts, so every burst write has a saved record to write to.
  Once a project is saved, the address MUST show its `#project=<id>`.
- **FR-021**: With Architecture off, the app MUST show the project list (FR-024), the project's name, the text box and an "Add Architecture" button, and nothing else of Architecture (spec 069 FR-011).
- **FR-022**: "Add Architecture" MUST turn Architecture on in one click and show archline's workspace, with the text box in the left panel's first tab, "Model", open by default at every width: beside the canvas from 1024 px, as archline's left panel is, and over the canvas below that, where closing it shows the diagram and the header's panel button opens it again.
- **FR-023**: "Hide Architecture" in the Model tab MUST change only `architecture.on` (spec 069 FR-010).
- **FR-024**: The Model panel MUST list the projects saved in this browser by name, most recently changed first, with no practice attempt, and offer "New project"; picking one ends the burst and opens it.

### Following the model

- **FR-030**: Architecture MUST redraw 140 ms after the last key in the text box (spec 069 FR-012).
- **FR-031**: While the current text does not draw, the canvas MUST keep the last diagram that did and say in words that it is behind the model, with the first error and its line (spec 069 FR-013).
  "Behind" is shown exactly when `openArchitecture` returns `from: 'drawn'`, called on the open record with `project.drawn` set to the last good text; the last good text is the stored `drawn` when the project opens, then each text that draws while it is open.
  The note goes when a redraw returns `from: 'text'`.
- **FR-032**: When the `.arch` text fails the gate or the document is refused (spec 069 "Drawing"), the app MUST show the text and the reason, and keep the last good diagram; a problem in Architecture MUST NOT keep the Model from opening (spec 069 FR-016).
- **FR-033**: Positions and `.arch` lines that name no node of the current diagram MUST be kept, and the canvas header MUST name them (spec 069 FR-014).
- **FR-034**: Every Architecture change made in the workspace (moving a box, the header's style choices, the Arch, Load, Services and Data tabs, Auto-layout) MUST be saved to `project.architecture` as its text, positions and timeline, and MUST NOT change the model's text (spec 069 FR-015).

### Undo, bursts and saving

- **FR-040**: Undo and redo in the header, and Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y outside text fields, MUST use one list for the whole project, the store's `createHistory` (spec 069 FR-018, owner decision).
- **FR-041**: The app MUST end a burst as the store contract says, calling `flush()` on `pagehide`, when the text box loses focus, before any other change, and before opening another project (spec 069 FR-019), and MUST handle every burst write's result as FR-044 says.
- **FR-042**: Every change to a project MUST be saved through the store's `write`, `apply` or `create`; the app MUST NOT write project records itself.
  The productline build MUST NOT write any key archline's app reads (`archline.document`, `archline.document.rejected`, `archline.animate`, `archline.drawer.left`, `archline.drawer.right`); its own preferences (the panel widths and the animation switch) MUST use `productline.v1.ui.*` keys through one small preferences adapter.
- **FR-043**: When another tab saves the open project, the app MUST first end its own burst with `flush()` and act on that result itself, because `external` discards the result of the flush it runs.
  When the flush succeeded or there was no burst, the app takes the stored record, redraws at once, without the 140 ms pause, and reports the changed parts to `external` so the undo list is cleared only for a text change (spec 069 FR-023).
  When the flush returned `conflict`, the app MUST keep this tab's text on screen and show the conflict dialog (FR-044), and take nothing from storage until the user chooses (spec 069 FR-025).
- **FR-044**: The app MUST show an outcome for every store result: `storage` as "Not saved" in the header and a message, working on in memory; `deleted` as a message offering to save what it holds as a new project; `conflict` as a dialog offering this tab's version (the other saved as a new project, `keepMine`) or the other tab's (`loadTheirs`); `newer` and `damaged` as the Model only, with the reason and a confirmed "Discard the unreadable part" (`discardProject`); `practice` as a message and a new project; a `readOnly` open as the Edge Cases say.

### What this build leaves out

- **FR-050**: The productline build MUST NOT show archline's "Import model" tab, whose job the text box takes, or the header's Reset, Open JSON, Export JSON and Share items and its docs item, whose jobs go to lane C3 (share and files) and lane D2 (docs).
  Reset has no replacement in this lane: "Hide Architecture" and undo cover it.
  The logo MUST link to the productline app's own root instead of archline's landing page, and ArchReference's link to the `.arch` language docs MUST point at archline's published docs page, `pages.json` `archline` plus `docs/arch-language`, since the productline build has no docs.
  Focus mode stays as it is.

## Key Entities

- **Build**: one of the two outputs of the app's source, archline's or productline's, each with its address, routes and output folder.
- **Project, part, burst**: as in spec 069.
- **Last good text**: the most recent text of the open project that drew, kept in memory by the app (D5) and saved by the store as `drawn`.
- **Adapter file**: a file that imports a package or storage the views must not reach directly: `src/lib/archline.ts` and `src/lib/engine.ts` for the engine, `src/lib/project.ts` and a store adapter for the project store, and a preferences adapter for `productline.v1.ui.*`.

## Success Criteria *(mandatory)*

- **SC-001**: On `billing.dsl` and on the largest model in `products/eventline/examples/`, the diagram shows a typed command within 300 ms of the last key.
  The time is read from the page's own clock: the app marks the last key and each finished redraw with `performance.mark`, and the e2e spec reads the marks, never a polling interval.
  The two-tab figure of User Story 3 is measured the same way, each page's marks on `performance.timeOrigin`.
  These timing specs run in CI's pinned Playwright image as part of the productline suite.
- **SC-002**: `npm run e2e:productline` in `products/productline/app` runs an e2e spec for every acceptance scenario of User Stories 1, 2, 3 and 5, every edge case above, and User Story 4 scenario 3.
  Full storage is shown by an init script that makes `localStorage.setItem` throw a `QuotaExceededError` for project keys.
  The `newer` and `damaged` outcomes are shown by seeding a record whose `project.v` is 2, and one whose `project.architecture` is not an object, before the page opens.
- **SC-003**: archline's e2e suite (`npm run e2e` in `products/productline/app`) passes in CI's pinned Playwright image with no file under `e2e/visual/references/` changed.
- **SC-004**: `npm test` at the root, and `npm run lint`, `npm run typecheck` and `npm run build` (both route weight checks and the FR-004 check) in `products/productline/app`, pass; the boundary checks fail a sample view that imports `archline-axi`, `productline-project` or the store adapter.
- **SC-005**: The accessibility check of the published pages (`scripts/a11y.js`) passes on the tree that includes `/productline/app/`.

## Assumptions

- archline's current look is the placeholder for productline's app; this feature invents no new look, and the design tool's productline screens replace it in a later change.
- A second tab follows when the first tab's burst ends, up to 2 seconds after the last key; typing is not saved key by key, because the store writes one record per burst.
- The owner runs the early test and decides whether to go on or narrow; this lane builds the tool only.
- Practice attempts stay in eventline's app (spec 069 Clarifications), so productline never opens one.
- The pixel checks run only in CI's pinned Playwright image; there is no local run of them for this lane.

## Out of scope

- The landing page at `/productline/`, the app's docs, and a new look.
- eventline's editor, completion, model list, share links and files as the Model aspect (lane C3).
- `#share=`, `#play=` and archline's `#m=` links, the project file and the command-line files (spec 069 FR-027 to FR-035).
- Bringing in archline's saved document (spec 069 FR-038 to FR-040).
- The offer to point a retyped name's choices at another element (the first sentence of spec 069 FR-017).
- Forwarding the old addresses (lane C5).

## Questions for the team lead

All three were answered on 2026-12-25 with the recommended option; see Clarifications.
