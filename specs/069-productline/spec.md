# Feature Specification: The shared project

**Feature Directory**: `specs/069-productline`

**Created**: 2026-12-24

**Status**: Clarified 2026-12-25; lane C1 (the project store) is planned on it

**Input**: Step 1 of the [productline brief](brief.md): "what it holds, how it is saved and shared, and how existing eventline models and archline documents become projects."

## Summary

A project is one event model plus an optional file for each aspect.
It is saved in the browser as the eventline model record that already exists, with one added field.
Models saved in eventline today are therefore projects already: nothing is copied or converted, and eventline's current app keeps working on the same records until it is retired.
archline's one saved document is brought in when the user asks, and the original is left alone.

This spec covers the project, not the screens around it.
The app shell, the model editor and the Screens aspect each get their own spec.

## Decisions

Points marked (decided) come from the brief; the rest are proposed here.

| # | Decision | Why |
|---|---|---|
| D1 | Every aspect reads the one model and follows it as it changes (decided) | It is the reason for productline |
| D2 | The project is the eventline record plus a `project` field | Two copies would drift apart while both apps are up |
| D3 | Each part of a project has its own revision, or a merge rule where a revision would get in the way (see Lane C1: the store contract) | Moving a box in one tab must not conflict with typing in another |
| D4 | Undo is one list for the whole project, kept in memory for each tab | One model edit changes every view; saving 100 copies of the text could fill the browser's storage |
| D5 | A burst of typing is one undo step and one timeline entry | archline keeps 100 timeline entries, and live typing would push out the useful ones |
| D6 | archline's document is brought in on request, not by itself | archline's app stays up for now, so its document can still change |
| D7 | Retyping a name flags what it leaves behind; it is never guessed to be a rename | A wrong guess would move choices to the wrong element without saying so |
| D8 | A share link carries only the aspects that are on | A hidden aspect must not be shared by accident |

## What is true today

Read from the code on 2026-12-24.

**eventline**

- A model is saved at `eventline.app.v1.model.<id>` as `{ id, name, text, rev, createdAt, updatedAt, practice? }` (`site/app/store.js`).
- Saving, renaming and restoring a model keep fields the store does not know; duplicating one drops them.
- `rev` goes up only when the text changes, and a save based on an older `rev` is a conflict.
- Typing redraws after 140 ms and is saved after 500 ms.
- `#play=<text>` is a share link, and `#m=<id>` opens a model saved in this browser.

**archline**

- One document is saved at `archline.document` as `{ version: 7, arch, source, positions, history }`, with the model's text in `source`.
- A share link is `#m=<the whole document>`, so `#m=` means something different in each app.
- `updateModel` keeps the `.arch` text and positions, but refuses when there is no model yet.
- `importDraft` clears positions, the timeline and the deployment lines.
- An `.arch` line naming something the model lacks is a warning, and the line stays.
- **A model edit can make valid `.arch` text invalid.**
  `Sales.Order` and `Order` name two things while two contexts define `Order`, and one thing after the second is deleted.
  Two `cache` lines for one read model are an error.
  `updateModel` accepts that edit, but `decodeDocument` then refuses the saved document, so a reload would lose the work from view.
- `decodeDocument` also refuses a model that does not parse, and a half-typed model often does not.
- An element with an `@id` keeps its position and its `#id` lines through a rename; one without loses both.

Both apps are served from one origin, so they read the same browser storage.
`npm run dev` serves them from one origin too.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - One model, seen everywhere (Priority: P1)

An engineer types in the model with Architecture beside it, and the diagram follows.

**Why this priority**: it is the reason for productline, and the early test in the brief depends on it.

**Independent Test**: with a plain text box for the model, type into a project that has Architecture on and compare the diagram, positions and `.arch` text.

**Acceptance Scenarios**:

1. **Given** a project with Architecture on, **When** a command is added to the model, **Then** the diagram shows it after a short pause, with nothing to click.
2. **Given** a box the user moved and a cache they chose, **When** something else in the model changes, **Then** both stay as they were.
3. **Given** a line that is half typed, **When** the model does not parse, **Then** the diagram keeps its last good version and says it is behind.
4. **Given** that half-typed model, **When** the page is reloaded, **Then** the text is as it was typed, and the diagram still shows the last good version.
5. **Given** a cache on `OverdueInvoices`, **When** that read model is deleted, **Then** the cache line stays in the `.arch` text and is flagged.
6. **Given** a burst of typing, **When** the user undoes once, **Then** the whole burst is undone in every aspect, and the timeline has one entry less.

---

### User Story 2 - Open the models I already have (Priority: P1)

Someone with models saved in eventline opens productline and finds them all.

**Why this priority**: a new app that starts empty looks like lost work.

**Independent Test**: save models with eventline's app, open productline, edit in each and compare the records.

**Acceptance Scenarios**:

1. **Given** three models saved in eventline, **When** productline opens, **Then** it lists the same three, by name and date.
2. **Given** a model edited in productline, **When** it is opened in eventline's app, **Then** it has the edit.
3. **Given** a project with Architecture, **When** its model is edited or renamed in eventline's app, **Then** the architecture, positions and timeline are still there in productline.
4. **Given** a finished practice attempt, **When** it is opened in productline, **Then** it is read-only, as in eventline.
5. **Given** a practice attempt that is running or paused, **When** it is chosen in productline, **Then** productline does not open it and links to eventline's app.

---

### User Story 3 - Bring in my archline design (Priority: P1)

Someone with a design saved in archline opens it in productline with its choices, positions and timeline.

**Why this priority**: it is the other half of the saved work, and archline holds only one document.

**Independent Test**: save a document with archline's app, bring it in and compare each part.

**Acceptance Scenarios**:

1. **Given** a saved archline document, **When** the project list opens, **Then** it offers "Bring in *name* from archline".
2. **Given** that offer, **When** it is taken, **Then** a project opens with Architecture on and the same model, `.arch` text, positions and timeline, and `archline.document` is unchanged.
3. **Given** a saved model with the same text and no Architecture, **When** the design is brought in, **Then** Architecture is added to that project, and no second copy is made.
4. **Given** a model with the same name and different text, **When** the design is brought in, **Then** it becomes a separate project.
5. **Given** a design that was brought in, **When** nothing in archline changed since, **Then** the offer is gone; **When** it did change, **Then** the offer is back.
6. **Given** a saved document that archline itself cannot open, **When** it is brought in, **Then** the reason is shown, nothing is created, and the document can be downloaded.

---

### User Story 4 - Use only what I need (Priority: P1)

Someone who wants only the event model never meets the other aspects.

**Why this priority**: choosing aspects is an owner decision, and it keeps the app as simple as eventline.

**Independent Test**: use a project with only the Model and check the page, the record and the export for anything from another aspect.

**Acceptance Scenarios**:

1. **Given** a new project, **When** it is saved, **Then** its record has no `project` field.
2. **Given** Architecture is off, **When** the model has a problem only archline would report, **Then** nothing is said about it.
3. **Given** Architecture is turned on, **When** the diagram opens, **Then** it shows the model, with archline's default `.arch` text.
4. **Given** Architecture is hidden and later shown, **When** it opens, **Then** its choices and positions are as they were, and the diagram matches the current model.
5. **Given** Architecture is hidden, **When** the project is shared, **Then** the link has nothing from it.

---

### User Story 5 - Share and take my work with me (Priority: P2)

Someone sends a project as a link, downloads it, or runs the command-line tools on its files.

**Why this priority**: without a server, links and files are the only way to share work or back it up.

**Independent Test**: share, export and reopen a project, and run `eventline-axi` on the exported files.

**Acceptance Scenarios**:

1. **Given** a project with only the Model, **When** it is shared, **Then** the link uses eventline's `#play=` form and also opens in eventline's app.
2. **Given** a project with Architecture, **When** its link is opened in another browser, **Then** the model, `.arch` text and positions are the same.
3. **Given** a link, **When** it is opened, **Then** nothing is saved until the user changes something, and no saved project is replaced.
4. **Given** a project file exported from productline, **When** it is opened again, **Then** every part is back, hidden aspects and timeline included.
5. **Given** the exported `shop.dsl` and `shop.arch`, **When** both are opened together, **Then** they become one project.
6. **Given** an old eventline or archline share link, **When** it is opened in productline, **Then** it opens as a project.

---

### User Story 6 - Keep two tabs in step (Priority: P2)

Someone types the model in one tab and watches Architecture in another.

**Why this priority**: it is a common way to use two screens, and eventline already protects work between tabs.

**Independent Test**: open one project in two tabs and change the same part, then different parts.

**Acceptance Scenarios**:

1. **Given** two tabs, **When** the model is saved in one, **Then** the other redraws.
2. **Given** two tabs, **When** a box is moved in one while the model is being typed in the other, **Then** both changes are kept and no warning is shown.
3. **Given** two tabs with unsaved changes to the same file, **When** the second one saves, **Then** the user chooses which version to keep, as in eventline today.
4. **Given** one tab typing and one tab watching, **When** the burst ends, **Then** the timeline has one entry, not two.

### Edge Cases

- **Empty model:** Architecture shows archline's baseline, as it does today with no model.
- **First words in an empty model:** the `.arch` text and positions are kept; `importDraft` is not used, because it clears them.
- **Architecture turned on while the model does not parse:** it says it needs a model it can read, and draws as soon as there is one.
- **A model eventline accepts and archline does not**, such as `@arch.cache` in the wrong place: the Model is fine, and Architecture shows the message and its last good version.
- **The `.arch` text becomes invalid after a model edit:** the project still opens, the text and its error are shown, and the diagram returns when the text or the model is fixed.
- **Storage full or blocked:** the app says "Not saved", keeps working in memory and offers a download, as both apps do.
- **Project deleted in another tab:** the open tab keeps its content and offers to save it as a new project.
- **Duplicated in eventline's app:** the copy has only the model, because that app does not know about aspects.
- **Edited in eventline's app:** Architecture follows the new text, but the timeline has no entry for that edit.
- **Saved by a newer productline:** the Model opens, and the parts this version cannot read are left untouched and shown as unavailable.
- **A damaged `project` field:** the Model opens, and the damaged part is not overwritten until the user downloads it or chooses to discard it.

## Clarifications

### Session 2026-12-25

Owner decisions:

- Q: Undo: one list for the whole project (D4), or one for each aspect? → A: One list for the whole project.
- Q: Timeline in links (FR-028)? → A: Share links leave out the timeline.
- Q: Address? → A: The app lives at `/productline/app/`, and `/productline/` is the landing page.
- Q: When does eventline's practice mode move? → A: After the first release; until then it stays in eventline's app, as Out of scope says.
- Q: What is the app built with? → A: React and Vite, like archline's app.
- Q: Does productline get its own command-line tool? → A: No; `eventline-axi` and `archline-axi` read the exported files.
- Q: When an archline document opens in archline but its `.arch` text fails `parseArch(text, archReferences(draft))`, is it brought in or refused? → A: Brought in: the project opens with the `.arch` text and the gate's error shown, and nothing is lost (FR-016); User Story 3 scenario 6 applies only when `decodeDocument` itself refuses the document.

Team lead calls, 2026-12-25:

- Q: Which saved projects can an archline design be added to (FR-040)? → A: Never one with `practice`; when several match, the most recently updated wins; a project whose Architecture is hidden counts as having it.
- Q: Does a project whose Architecture was turned on and never changed count as having Architecture (FR-040)? → A: No: an untouched default Architecture (on, the default text, no positions, no timeline) counts as none, and the design replaces it; a hidden Architecture still counts as one.
- Q: Which match wins when several projects qualify? → A: One with an untouched Architecture over one with none, since its owner turned Architecture on for it; then the most recently updated (lane decision, 2026-12-25).
- Q: Can Architecture be turned on for a practice attempt? → A: No; the store refuses with `practice`, and the copy offered then is C2's UI, made with the store's `duplicate`.
- Q: What is `drawn`? → A: A hint used only while the current text does not draw, dropped once it does; when `drawn` with the `.arch` text still fails, the project opens without the diagram and says why (FR-016).
- Q: How are bursts timed? → A: The store takes an injected scheduler as well as a clock; `flush()` ends the burst and writes its entry, and C2 calls it on `pagehide`; tests drive the scheduler, so nothing depends on real time.
- Q: Does every change from another tab clear the undo list (FR-023)? → A: Only changes to the model's text or an aspect's text; a positions-only change does not.
- Q: Where do the shared contract tests (FR-008) live? → A: In `products/productline`; they load `products/eventline/site/app/store.js` unchanged and check the stored record.
- Q: Does the 1 MB limit (FR-037) apply to records in storage? → A: No; only to files and links coming in.
- Q: Which licence does `products/productline` take? → A: AGPL-3.0-only, because the store is app code and the brief puts the app under that licence.
  Note 2026-12-25: the owner changed this license to FSL-1.1-MIT (Functional Source License 1.1, MIT future license); the line above is history.

Plan review, 2026-12-25 (team lead):

- Q: How is a timeline checked, when archline does not export `isEntry`? → A: Through `decodeDocument` on a baseline document holding only that timeline; the store uses archline's exported functions only and never imports a file inside archline.
- Q: Which text counts as an empty model? → A: Text with no statements (empty, whitespace or comments only); it maps to `source: null`, archline's baseline.
- Q: Does a `drawn` that is present while the text draws make the record damaged? → A: No; opening never writes, and `drawn` is dropped at the next write.
- Q: What link does an empty project with only the Model get? → A: None; the result's reason is `empty`.

Fixes made in this session, each with its reason:

- The "Invalid `.arch` text" row of "How archline's engine is used" now gates on `parseArch(text, archReferences(draft))` before `decodeDocument`.
  Reason: `decodeDocument` checks the text with only the model's ids and scoped names, so it accepts `C: InvoiceStatus (10 rps)` on `billing.dsl`, which `parseArch` with the model's names rejects (probed on 2026-12-25); `archline-axi` gates the same way.
- FR-036 says archline's exported JSON is checked by `decodeDocument` and then by the same gate.
  Reason: as above; `decodeDocument` alone is never the only check a project's Architecture gets.
- "Questions for the owner" is marked answered.
  Reason: the owner answered all three on 2026-12-25.
- D3, FR-004, FR-019, FR-023, FR-025, FR-028, FR-030, FR-033, FR-036 to FR-038, FR-040, Key Entities, the engine table and two paper test rows are made exact, and "Lane C1: the store contract" says the rest.
  Reason: the independent review of 2026-12-25 found them open to more than one reading; the team lead's calls are recorded below.
- FR-040 counts an untouched default Architecture as none, so the paper test's "Bring it in" row holds as the owner wrote it.
  Reason: run as a test, the project above has had Architecture turned on with nothing changed, and the strict rule sent the design elsewhere (team lead, 2026-12-25).
- "Lane C1" below says which requirements the project store builds and tests, and which wait for the app.
  Reason: SC-008 asks for a test of every scenario, and most need the app shell, which is lane C2.

### Lane C1: the project store

The project store is a pure module in `products/productline/src/project/`, with Node tests.
It reads and writes records through an injected storage, clock and id source, and the eventline parser is injected too, so the module runs in a browser unchanged.

| Built and tested in C1 | Waits for the app (C2 and later) |
|---|---|
| The record: FR-001 to FR-008 | The 140 ms redraw and its timing: FR-012, SC-003 |
| Aspects: FR-009, FR-010, and FR-011 for what the store parses | Saying "behind" in words: FR-013 |
| Kept and flagged lines and positions: FR-014, FR-016 | The flag that offers to point choices elsewhere: the first sentence of FR-017 |
| One write and one undo step for a change to several parts: the second sentence of FR-017 | Browser undo inside a text box: FR-021 |
| Undo and bursts, driven by the injected clock: FR-018 to FR-020, FR-022, FR-023 | Tabs, messages, the conflict dialog and the long-link warning on screen |
| Two-tab merge: FR-024 to FR-026 | User Story 6, scenario 1 (the other tab redraws) |
| Links, as text in and out: FR-027 to FR-032 | |
| Files, as text in and out: FR-033 to FR-037 | |
| Bringing in archline's document: FR-038 to FR-040 | |
| The paper test below, as one Node test | |

### Lane C1: the store contract

**The record.**
A new project is `{ id, name, text, rev: 1, createdAt, updatedAt }`, with times in milliseconds, as eventline's store writes it.
The name follows eventline's rule: while `name` equals the name of the text's `system` line, it follows the text; a file name that archline passed as `source.name` is not kept as a fixed name.
`project` appears the first time an aspect is turned on, and is then:

| Field | Type | Absent means |
|---|---|---|
| `v` | the integer 1 | not allowed; `v` is always written |
| `drawn` | string | the current text draws, or no aspect is on |
| `architecture` | `{ on, rev, text, positions?, timeline? }` | Architecture was never turned on |
| `architecture.on` | boolean | not allowed |
| `architecture.rev` | integer, 1 when created | not allowed |
| `architecture.text` | string, `DEFAULT_ARCH` when created | not allowed |
| `architecture.positions` | `{ [node key]: { x, y } }`, numbers | `{}` |
| `architecture.timeline` | archline's entries, at most 100, with `at` as archline writes it (an ISO time string); the list is valid when `decodeDocument` accepts a baseline document (`source: null`, `DEFAULT_ARCH`, no positions) holding it | `[]` |
| `screens` | left for frontline's spec | kept untouched, as any unknown field is |

Unknown fields of `project` and of the record are kept on every write.
A `project` whose `v` is above 1 (`newer`) or that fails these checks (`damaged`) opens with the Model only; the store reports the reason and never writes `project` back until the caller discards it with `discardProject(id)` or downloads it first.

**Parts and what "changed" means.**
A tab keeps the record it last read as its base.
On write the store reads the stored record and, part by part, compares the stored value and this tab's value with the base:

| Part | Changed when | Merge |
|---|---|---|
| Model (`text`, with `name` when it follows the text) | the text differs from the base; `rev` is the check | conflict when both tabs changed it |
| `name` set by the user | it differs from the base | this tab wins |
| `architecture.text` | it differs from the base; `architecture.rev` is the check | conflict when both tabs changed it |
| `architecture.on` | it differs from the base | this tab wins |
| `architecture.positions` | per box: a key whose value differs from the base | each box this tab moved wins; every other box is the stored one |
| `architecture.timeline` | this tab appended or removed entries, by `id`, against the base | entries this tab removed (as undo does) are removed from the stored timeline, entries it appended are appended, every other entry is kept, then the oldest past 100 are dropped |
| `drawn` | never compared | recomputed from the merged text; a `drawn` left while the text draws is not damage, opening never writes, and the next write drops it |

So D3 holds as "its own revision or rule": the two texts have revisions, and positions, the `on` flag and the timeline merge by the rules above without one.

**Drawing.**
"Can be drawn" (FR-004) is `importEventlineDsl(text, { parse }).ok` with the injected eventline parser.
It is checked only while an aspect is on; a project with only the Model never gets `drawn`.
Opening Architecture runs, in this order:
1. Translate the current text; when it fails, translate `drawn`; text with no statements (empty, whitespace or comments only) has no draft and maps to `source: null`, archline's baseline.
2. The gate: `parseArch(architecture.text, archReferences(draft))`, with the draft from step 1, so `drawn` feeds the references when it is in use.
   An error stops here: the result carries the text and the gate's diagnostics, and the Model still opens.
3. `decodeDocument` on a format 7 document built from the same source, `architecture.text`, positions and timeline.
   A refusal is reported the same way.

The result is `{ ok, from: 'text' | 'drawn' | null, diagnostics, unplaced, doc? }`, where `unplaced` lists the position keys that name no node of the draft; those positions are kept, and no step throws.

**Bursts and undo.**
A burst starts with a model edit and ends when the injected scheduler fires 2 seconds after the last edit, or at once on `flush()`, a change to any other part, undo or redo, a change from another tab, opening another project, or closing (C2 calls `flush()` on `pagehide` and on blur).
Ending a burst writes one record and, when Architecture is on, one timeline entry from archline's `updateModel` on the document as it was before the burst.
When that document has `source: null` (the burst started from an empty model) or could not be opened, the burst writes no entry, and the document is built again from the current text; nothing throws.
A change from another tab reaches the undo list through `external(record, changedParts)`: it ends the burst, and clears the list only when `changedParts` holds the model's text or an aspect's text (FR-023).
Undo holds up to 100 steps per tab in memory; each step restores every part the step changed, and is written as an ordinary change.

**Conflicts.**
A conflicting write returns `{ ok: false, reason: 'conflict', parts, current }`, where `parts` lists `'model'` and/or `'architecture'` and `current` is the stored record.
Nothing is written.
`keepMine` first creates a new project from `current` with its name plus " (other tab)", carrying its text and its whole `project` (timeline included), then overwrites the stored record with this tab's version.
`loadTheirs` adopts `current` and drops this tab's version.

**Store results.**
Every write returns `{ ok: true, record }` or `{ ok: false, reason }`, with `reason` one of `storage` (full or blocked; the caller keeps working in memory and offers a download), `deleted` (gone in another tab; the caller can `create` from what it holds, `project` included), `conflict`, `practice` (FR-007), `newer` or `damaged`.

**Links.**
`#share=` is unpadded base64url of the UTF-8 JSON `{ v: 1, name, text, architecture?: { text, positions } }`, the encoding eventline uses for `#play=` (plan research R6); `architecture` is present only when it is on, and there is no timeline, `id`, `rev` or `drawn`.
A project with only the Model and no statements in its text gets no link; the result's reason is `empty`.
Reading a `#play=` link ignores eventline's view parameters after it (`&d=`, `&n=`, `&links=`).
A link is the same as a saved project (FR-030) when its name, text and each shared part are equal after line endings are normalised to `\n`.

**Project file.**
The file is the JSON `{ productline: 1, name, text, project }`, with `project` as stored, hidden aspects and the timeline included, and no `id`, `rev` or times.
Opening it always creates a new project; it never replaces one.

**Sameness.**
"The same text" here and in FR-040 means equal after `\r\n` and `\r` become `\n`, as eventline does when it opens a file.

**archline's document.**
archline's app saves its baseline on first open, so `archline.document` exists for most visitors.
It is "untouched" when its `source` is null and its timeline is empty; such a document is not offered.
The fingerprint in `productline.v1.meta` is a 32-bit FNV-1a hash of the stored string, written when the design is brought in; the offer is gone while the stored string has that hash.

**Scenarios tested in C1** (for SC-008).
User Story 1: 2, 3, 4, 5, 6 at the store level.
User Story 2: 1, 2, 3, 4, 5.
User Story 3: 1 to 6, the offer as a store result.
User Story 4: 1, 3, 4, 5; 2 is the app's.
User Story 5: 1 to 6, as text in and out.
User Story 6: 2, 3, 4; 1 is the app's.
Edge cases: all but "Storage full" on screen, which is tested as the `storage` result.

## Requirements *(mandatory)*

### The record

- **FR-001**: A project MUST be saved as the record `eventline.app.v1.model.<id>`, with every existing field keeping its meaning.
- **FR-002**: Everything else a project holds MUST be in one added field, `project`, which is absent while the project has only a Model and never had another aspect.
- **FR-003**: The model's text MUST be saved only in `text`; no aspect saves its own copy, except `drawn` (FR-004).
- **FR-004**: While an aspect is on and the current text cannot be drawn (`importEventlineDsl` fails), `project.drawn` MUST hold the last text that could, and it MUST be removed once the current text can; it is a hint used only while the current text does not draw.
- **FR-005**: `rev` MUST go up only when the model's text changes, as today, and each aspect MUST have its own `rev` for its own text.
- **FR-006**: Every write MUST read the stored record first and change only the parts this tab changed.
- **FR-007**: productline MUST NOT write `practice`, MUST treat a finished attempt as read-only, and MUST NOT open one that is running or paused.
- **FR-008**: One set of contract tests MUST run against eventline's store and productline's, so neither can write a record the other cannot read.

### Aspects

- **FR-009**: A new project MUST have only the Model on.
- **FR-010**: Turning an aspect on for the first time MUST create its part with the engine's default text; hiding it MUST change only its `on` flag.
- **FR-011**: An aspect that is off MUST NOT be parsed, drawn or checked, and MUST add no tab, message or count.

### Following the model

- **FR-012**: Aspects that are on MUST redraw 140 ms after the last keystroke, the pause eventline uses today.
- **FR-013**: While an aspect cannot draw the current text, it MUST keep its last good version and say so in words, not by color alone.
- **FR-014**: Positions, `.arch` lines and layout choices that name something the model lacks MUST be kept and flagged, never removed.
- **FR-015**: An aspect MUST NOT change the model unless the user asks for that change.
- **FR-016**: A project MUST open whatever state its texts are in; a problem in one part MUST NOT keep another part from opening.
- **FR-017**: When an element loses its choices because its name was retyped, the flag MUST name the missing element and offer to point the choices at another one.
  A rename action that updates every file at once belongs to the Model spec; the project MUST be able to save such a change as one write and one undo step.

### Undo and timeline

- **FR-018**: Undo MUST cover every part of the project and MUST be kept in memory for each tab, up to 100 steps.
- **FR-019**: A burst MUST end after 2 seconds without typing, when focus leaves the editor, when any other change is made, on undo or redo, when a change arrives from another tab, when another project opens, or when the page closes.
- **FR-020**: A burst MUST be one undo step, and one timeline entry comparing the model before it with the model after it.
- **FR-021**: Inside a text box, the undo shortcut MUST keep doing what the browser does, and its result is an ordinary edit.
- **FR-022**: Only the tab where a change was made MUST write a timeline entry.
- **FR-023**: A change to the model's text or an aspect's text that arrives from another tab MUST clear this tab's undo list, so undo can never remove work done elsewhere; a change to positions alone does not clear it.

### Saving in two tabs

- **FR-024**: A conflict MUST be reported only when both tabs changed the same text; different parts MUST be merged.
- **FR-025**: For a conflict, the user MUST be able to keep either version, and the other MUST NOT be lost: keeping this tab's version saves the other, with all its parts, as a new project.
- **FR-026**: For positions, the last move of each box MUST win, with no warning.

### Links

- **FR-027**: A project with only the Model on MUST be shared as `#play=<text>`, the form eventline uses.
- **FR-028**: Any other project MUST be shared as `#share=<payload>`, holding its name, model, the aspects that are on, their texts and the positions; it MUST NOT hold the timeline or a hidden aspect; the store contract gives its shape.
- **FR-029**: A project saved in this browser MUST be addressed as `#project=<id>`, so neither meaning of `#m=` is used for new links.
- **FR-030**: Opening a link MUST show an unsaved project, or the saved one when every shared part is the same, line endings normalised.
- **FR-031**: A link over 6,000 characters MUST come with a warning that some apps cut long links and a suggestion to send the project file; it can still be copied.
- **FR-032**: productline MUST open `#play=` links, and MUST open archline's `#m=<document>` links through `decodeShare`, keeping the timeline they carry.
  When the old addresses forward to productline, eventline's `#m=<id>` MUST become `#project=<id>`.

### Files

- **FR-033**: "Project file" MUST download everything in one JSON file that productline opens again, hidden aspects and timeline included; opening it creates a new project and never replaces one.
- **FR-034**: "Files for the command line" MUST download `shop.dsl`, and `shop.arch` for a project with Architecture, named so `eventline-axi` reads the second as a sidecar of the first.
- **FR-035**: Opening `.dsl` and `.arch` files together MUST pair them by name into one project; a `.arch` file alone is refused with the reason.
- **FR-036**: archline's exported JSON MUST open as a project when `decodeDocument` accepts it; the project's Architecture is then opened in the order the store contract gives, gate first, so a gate error shows with the text and loses nothing.
- **FR-037**: Everything read from a link, a file or storage MUST be checked field by field before use, and a file or link MUST be refused above 1 MB, eventline's limit for files today; records already in storage are not size-checked.

### Bringing in archline's document

- **FR-038**: The document at `archline.document` MUST be offered in the project list, unless it is untouched (no model and no timeline) or its fingerprint equals the one last brought in.
- **FR-039**: Its parts MUST map as the table below says, and `archline.document` MUST NOT be changed or removed.
- **FR-040**: A design whose model text is the same (line endings normalised) as that of a saved project without Architecture, and without `practice`, MUST be added to that project, one with an untouched default Architecture first and then the most recently updated when several match; an untouched default Architecture that is on counts as none, and a project with hidden Architecture has Architecture; any other design becomes a new project.

| In archline's document | In the project |
|---|---|
| `source.name` | `name`, or "Untitled" with no model |
| `source.text` | `text`, or empty with no model |
| `arch` | `project.architecture.text` |
| `positions` | `project.architecture.positions` |
| `history` | `project.architecture.timeline` |
| `version` | Checked, then dropped |

## Key Entities

- **Project**: one event model and the aspects its owner chose.
- **Aspect**: Model, Architecture or Screens; all but the Model can be off.
- **Part**: one thing in a project that is saved with its own revision or merge rule: the model and an aspect's text have revisions; positions, the `on` flag and the timeline have the rules in the store contract.
- **Burst**: typing with no pause of 2 seconds.

The record of a project with Architecture:

```js
{
  id, name, text, rev, createdAt, updatedAt,   // as eventline saves it today
  project: {
    v: 1,
    drawn: 'system Shop { ... }',              // only while `text` cannot be drawn
    architecture: {
      on: true,
      rev: 3,
      text: 'arch 1\n...',
      positions: { 'el:read-model:billing.overdueinvoices': { x: 640, y: 220 } },
      timeline: []                             // archline's entries, at most 100
    }
    // `screens` has the same shape; frontline's spec settles what is in it
  }
}
```

productline's own settings, such as the last open project and a fingerprint of the last archline document brought in, are saved at `productline.v1.meta`.

## How archline's engine is used

No change to the engine is needed for the early test.

| Need | How |
|---|---|
| Open Architecture | Translate the text, or `drawn` when the text does not draw; run the gate with that draft; then build a format 7 document from the same parts and give it to `decodeDocument` |
| Follow typing | Call `updateModel` on the document as it was before the burst, so the burst gives one timeline entry |
| Empty model becomes a real one | Build the format 7 document again, because `updateModel` needs a model to update |
| Empty the model | The same, with `source` set to null |
| Check the `.arch` text | Gate on `parseArch(text, archReferences(draft))` first, and show its diagnostics when it has an error; `decodeDocument` alone accepts some text that gate rejects, such as `C: InvoiceStatus (10 rps)`. The later `archline-axi` lane gates the same way, and so does `bin/archline.mjs edit-arch` today through `editArch` |

archline's own format 7, links and app stay as they are.

## Paper test

The brief asks for one saved eventline model and one saved archline document to be worked through on paper.
These were traced through the code by reading it; nothing was run.
Both use `products/eventline/examples/billing.dsl`.

**A model saved in eventline**

| Step | What happens | Holds? |
|---|---|---|
| Open it in productline | The record is read as it is; there is no `project` field | Yes |
| Turn on Architecture | `project.architecture` is added with the default text; `rev` stays | Yes |
| Edit the model in eventline's app | Its store saves the record it just read plus the new text, so `project` is kept | Yes |
| Duplicate it in eventline's app | The copy has no Architecture; the store lists it as a project with only the Model (FR-002, FR-008) | Accepted, listed under Edge Cases |

**A document saved in archline**

It has the same model, the line `cache OverdueInvoices redis ttl 5m`, and `OverdueInvoices` moved by hand.

| Step | What happens | Holds? |
|---|---|---|
| Bring it in | The model text matches, so Architecture is added to the project above | Yes |
| Type half a line | The text does not parse; `drawn` keeps the last good text | Yes, but only because of FR-004 |
| Reload then | `decodeDocument` would refuse the half-typed text; it gets `drawn` instead | Yes |
| Retype `OverdueInvoices` as `LateInvoices` | The box gets a new key and a new place; the cache line is flagged as naming nothing | Works as D7 says, but the user has to act |
| The same, when it had `@id(overdue-invoices)` from the start | The key and the panel's `cache #overdue-invoices` line do not depend on the name, so nothing is lost | Yes |
| Add that `@id` later | The key changes from the name to the id, so the box moves once; the store keeps the old key's position (FR-014) and reports it as naming nothing | A cost; see below |

**What it showed**

1. Without `drawn`, reloading in the middle of a line would leave Architecture empty.
2. Adding an `@id` to every element automatically is not the answer to renames, because adding it loses the position too.
   The rename action should carry positions across.
3. A model edit can make the `.arch` text invalid, which archline's own saving does not expect (FR-016).

## Success Criteria *(mandatory)*

- **SC-001**: Every model saved by eventline's app opens in productline, and after an edit in each app its text and aspects are intact.
- **SC-002**: archline's saved document opens as a project with the same `.arch` text, positions and timeline.
- **SC-003**: On the largest model in `products/eventline/examples/`, Architecture shows a change within 300 ms of the last keystroke, the 140 ms pause included.
- **SC-004**: Typing a new command one character at a time gives one undo step and one timeline entry, and no moved box changes place.
- **SC-005**: A project exported as a project file and opened again is the same in every part.
- **SC-006**: `eventline-axi` reads the exported `.dsl` with no parse error.
- **SC-007**: A project with only the Model has no `project` field, and its share link opens in eventline's app.
- **SC-008**: Every acceptance scenario and edge case above has a test.

## Assumptions

- productline is served from the same origin as eventline and archline; on another origin it could not see their saved work.
- The key keeps the name `eventline.app.v1`, because renaming it would mean copying every record.
- Browsers allow about 5 MB for the origin, shared by all three apps.
- Two tabs that write a text in the same instant are a conflict (FR-025): the texts are compared, not only their revisions.
  A box moved, or an aspect shown or hidden, in the same instant can still be lost, and so can a text when one of the tabs saves again before the other hears of the first save.

## Out of scope

- The app's layout, header and project list design.
- The model editor, and the rename action itself (the Model spec).
- What the Screens aspect saves (frontline's spec).
- Checks that need two aspects.
- Practice mode, which stays in eventline's app for the first release.
- Forwarding the old addresses (step 5 of the brief).
- Accounts, hosted storage and several people in one project.

## Questions for the owner

All three were answered on 2026-12-25 with their defaults; see Clarifications.

1. **Undo:** one list for the whole project (D4), or one for each aspect?
   Default: the whole project.
2. **Timeline in links:** archline's links carry the timeline when it fits; leave it out of productline's (FR-028)?
   Default: leave it out, so links stay short and show only the current design.
3. **Address:** `/productline/app/`, or `/productline/` itself?
   Default: `/productline/app/`; nothing else in this spec depends on it.

## Next

1. Build the early test: archline's canvas beside a plain text box, on a project saved as this spec says.
2. Try it with people who have a model, and use the brief's "Stop or narrow" rule.
3. Only then write the Model spec.
