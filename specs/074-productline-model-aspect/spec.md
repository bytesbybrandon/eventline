# Feature Specification: The Model aspect, first slice: projects menu and model editor

**Feature Directory**: `specs/074-productline-model-aspect`

**Created**: 2026-12-25

**Status**: Clarified 2026-12-25; for the independent recheck

**Input**: Lane C3 of the productline plan, the Model aspect: eventline's editor, playground view and model list rebuilt in React on the kept logic, split into separate pull requests (model list, editor and completion, diagrams, share and files).
This spec settles the first pull request and lists the later ones.
It replaces spec 071's plain text box and plain project list, as spec 071's Clarifications say lane C3 does.

## Summary

productline's app gets eventline's model editor and eventline's model list, rebuilt in React with archline's current theme and components as the placeholder look.
The editor keeps eventline's own completion and editing logic, `complete.js` and `editing.js`, unchanged, and shares them with eventline's current app until that app retires.
The editor replaces the text box everywhere spec 071 put it: on the page of a project with only the Model, and in the Model tab beside archline's canvas.
The project list moves from the Model panel into a projects menu in the header, with eventline's rename, duplicate and delete.
eventline's diagrams, checks, share links and files are later slices of this lane, each its own pull request.

## Decisions

| # | Decision | Why |
|---|---|---|
| D1 | The first pull request is the shared logic seam, the projects menu and the editor with completion | These replace spec 071's two placeholders and need no eventline diagram code, so the slice fits the app's route weight (254.60 of 285 kB today); diagrams need eventline's rules and drawing, which will not fit without a lazy chunk (Slices) |
| D2 | The kept logic is `complete.js` and `editing.js` only; `store.js` and `session.js` are not used by productline's app | productline's store (spec 069) already reads and writes eventline's records, its contract tests already run eventline's `store.js` against it (`products/productline/test/contract.test.js`), and `use-project` already does what `session.js` does, with bursts |
| D3 | `editor.js` is rebuilt, not kept | It is the page's DOM code: it builds the popup and reads `window.EventlineComplete` and `window.EventlineEditing`; its ten `app-editor.test.js` cases become rows of the parity checklist and e2e specs |
| D4 | Highlighting and the line mark are rebuilt in the app | They live inside `site/playground.js`, a script shared with eventline's homepage that exports nothing; the homepage keeps it (brief risk 3) |
| D5 | The project list becomes a projects menu in the header whose list exists only while it is open | It is eventline's behaviour ("no model name sits in the page on a shared screen", `site/app/app.js`), and it gives the editor the whole Model panel |
| D6 | Undo stays as spec 071 built it: the browser's undo inside the editor, the project's one undo list outside it | Owner decision (spec 069 Clarifications); every editing help and completion is one browser undo step, as in eventline |
| D7 | The context picker belongs to the diagrams slice | It narrows a diagram with `render(model, { context })`, `contexts(model)` and `contextOf(model, name)` from `eventline-axi` 1.30.0 (spec 072 FR-014), and this slice draws no eventline diagram |
| D8 | Parity is a checklist of the old app's behaviours for this slice ([parity.md](parity.md)), walked in both apps on the same saved models before the merge ask | The roadmap's acceptance demo for lane C3 |

## What is true today

Read from the code and probed on 2026-12-25.

- eventline's app is `products/eventline/site/app/`: `app.js` 494 lines, `editor.js` 214, `practice-ui.js` 428, `index.html` 151, `app.css` 132, and the logic files `store.js` 185, `session.js` 247, `editing.js` 211, `complete.js` 120, `practice.js` 147 and `zip.js` 108.
- The logic files are UMD: Node tests `require` them, and the page loads them by script tag, where they read `window.eventline` from the `site/eventline.js` bundle.
- `site/app/` has its own LICENSE, the app's license, inside the MIT package `eventline-axi`, and is not in that package's `files` or `exports`.
- `complete.js` and `editing.js` need only `KEYWORDS`, `SERVICE_KINDS` and `blockComments`, which `eventline-axi` exports; in Node they `require('../../lib/keywords.js')` and `require('../../lib/comments.js')` by path.
- A probe imported both files into a Vite 8 app: the build bundles them as CommonJS and pulls `lib/keywords.js` and `lib/comments.js` from eventline's source by path; the dev server serves them unchanged as ES modules, where `root.eventline` is undefined and they throw.
  With `optimizeDeps.include` the dev server prebundles them as CommonJS too, so dev and build agree.
- productline's app resolves `eventline-axi` to the 1.29.0 tarball in `products/productline/node_modules/`, which has `./format` and `./parser`; 1.30.0 is published on npm with `contexts` and `contextOf`, and eventline's source on `main` is 1.30.0.
  So with the kept files bundled from source, one bundle would hold eventline's keywords and block comment scanner from the source and its parser and formatter from the 1.29.0 tarball.
- The highlighter needs eventline's block comment spans (`blockComments`); `editing.js` uses them but exports only `inBlock`, the parse-only entry `eventline-axi/parser` does not export them, and the main entry does, together with the rules and the drawing.
- The app's productline build loads 254.60 kB of compressed JavaScript at `/`, against a 285 kB ceiling; archline's `/app` loads 260.25 kB against the same ceiling.
- `test/product-boundaries.test.js` fails a package file that imports another package's files by a relative path; it scans `.js`, `.mjs` and `.cjs` files, so the app's `.ts` adapter files and `vite.config.ts` are not scanned.
  `products/productline/test/helpers.js` already loads `site/app/store.js` and `site/app/session.js` by path, for the contract tests.
- productline's store `duplicate(id)` copies the name and text only, as eventline's does, so a duplicate has no Architecture.
- Spec 071 lists no practice attempt; eventline's list shows every saved model, practice attempts included.
- With Architecture on, the header is archline's `Workspace.tsx` header (`AppHeader`), the same component archline's `/app` uses; spec 071 added the props `modelPanel`, `documentActions`, `homeLabel`, `wordmark` and `canvasNotice` to it.
- `use-project` parses only while Architecture is on: each redraw runs `openArchitecture`, which parses through archline's `importEventlineDsl`, `isEmptyModel` and `decodeDocument`, each calling the injected `parse` of `src/lib/archline.ts`, and then `translate` again when the text does not draw; with Architecture off, nothing parses.
- Spec 071's canvas notice (`CanvasNotices`, `p.behind`) already shows the first error of a text that does not draw, above the canvas.
- `lib/keywords.js` and `lib/comments.js` are byte-identical in the 1.29.0 tarball and in the 1.30.0 source; `eventline-axi/format` in the tarball requires its own `lib/comments.js`, so with the alias the productline bundle holds two copies of `comments.js`.

## Slices

| # | Pull request | Holds | Needs first |
|---|---|---|---|
| 1 | This spec | The shared logic seam, the projects menu, the editor with completion, editing help, highlighting, Format, the parse status line | Nothing |
| 2 | Diagrams and checks | eventline's four diagrams (event model, context, context map, flows), zoom and fit, loose ends, links between diagrams, a box and its lines found from either side, the checks with their four profiles, their line marks and badges, the Editor, Split and Board layouts with Alt+1 to Alt+3 and the split handle, the light board, the SVG download, the first visit's starter model, and the context picker on large models | Slice 1; a lazy chunk or a ceiling decision for the route weight |
| 3 | Share and files | `#play=` and `#share=` links with the view after them, the long link warning, Download `.dsl`, the project file, the command-line files, opening files by picker or drop with `.dsl` and `.arch` paired, Export all as a zip with the last export date, bringing in archline's saved design (spec 069 FR-027 to FR-040), and the three header items spec 071 FR-050 left out of the productline build: Open JSON and Export JSON as the project file and archline's exported JSON (spec 069 FR-033, FR-036), and Reset, which slice 3's spec either brings back or replaces with "Hide Architecture" and undo, as spec 071 does today | Slice 1; `zip.js` through the seam |
| Later | Retire eventline's app (lane B3), forward its addresses (lane C5) | | Slices 1 to 3 at parity |

Practice mode moves after the first release and is in none of these slices (owner decision).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Find and manage my projects (Priority: P1)

An engineer opens the projects menu, sees every saved project with its date, and opens, renames, duplicates or deletes one, with a few seconds to undo a delete.

**Why this priority**: it is the model list of eventline's app, and spec 071's plain list is a placeholder for it.

**Independent Test**: With three projects saved by eventline's app, open the productline build in Chromium and use each action of the menu.

**Acceptance Scenarios**:

1. **Given** three saved projects, **When** the engineer opens the projects menu, **Then** it lists each by name and date of last change, most recent first, marks the open one, and offers "New project"; **When** the menu closes, **Then** no project name is left in the page apart from the open project's.
2. **Given** the menu open, **When** the engineer picks a project, **Then** the open project's burst ends, the picked one opens in the editor, and the editor has focus; **Given** that burst ends in a conflict, **Then** the conflict dialog of spec 071 FR-044 shows and the picked project does not open.
3. **Given** the menu open, **When** the engineer presses "New project", **Then** an empty project opens, as spec 071 FR-020 says, and the editor has focus.
4. **Given** a project, **When** the engineer renames it to "Billing v2", **Then** the menu and the header show "Billing v2", eventline's app lists it as "Billing v2", and later edits keep that name; **Given** the write fails, **Then** a message says the project could not be renamed and why (storage full, deleted in another tab, or changed in another tab), and the old name stays.
5. **Given** a project, **When** the engineer duplicates it, **Then** a project named "*name* copy" with the same text and every other part, Architecture with its text, positions and timeline included, is listed, and the open project stays open; **Given** storage is full, **Then** a message says the copy could not be made and nothing changes.
6. **Given** a project, **When** the engineer deletes it and confirms, **Then** it leaves the list, a message offers "Undo" for 10 seconds, and pressing it brings the project back with every part; when the deleted project was open, an empty project opens, and undo reopens the deleted one, with focus in the editor, if nothing was typed since.
7. **Given** a project open, **Then** the header shows its name, whether it is saved ("Draft", "Saving", "Saved" or "Not saved"), and the browser tab's title is "*name* - productline".
8. **Given** practice attempts saved by eventline's app, **When** the menu opens, **Then** they are listed among the projects and marked as practice; picking a finished one opens it read-only, a running or paused one offers a link to eventline's app instead of opening, and each offers Duplicate, which makes an ordinary project with the model only, and no Rename or Delete.

---

### User Story 2 - Write the model with completion (Priority: P1)

The engineer types in the editor and is offered eventline's keywords, snippets and the names already in the model, as in eventline's app.

**Why this priority**: it is the editor of eventline's app, the main thing the Model aspect adds over spec 071's text box.

**Independent Test**: An e2e spec types into `billing.dsl` in the productline build and checks the popup, the inserted text and the caret.

**Acceptance Scenarios**:

1. **Given** `billing.dsl`, **When** the engineer types two letters that start a keyword or a name of the model, **Then** a list of at most 8 suggestions opens below the caret, names first, each with its kind; one letter opens nothing.
2. **Given** the caret anywhere outside a comment, a string or an annotation name, **When** the engineer presses Ctrl+Space, **Then** the list opens even with nothing typed.
3. **Given** the list open, **When** the engineer presses the arrow keys, **Then** the active suggestion moves and wraps; **When** they press Tab or Enter or click a suggestion, **Then** it is inserted, a snippet's caret lands where `complete.js` says, and Ctrl+Z inside the editor removes the insertion in one step.
4. **Given** the list open, **When** the engineer presses Escape, moves the caret with an arrow, Home, End or Page key, clicks in the text, or leaves the editor, **Then** the list closes and the text is unchanged.
5. **Given** the caret inside a service's braces right after `kind:`, **When** one letter is typed, **Then** only the service kinds that start with it are offered.
6. **Given** a text that does not parse, **Then** the names offered are those of the last text that parsed; **When** another project opens, **Then** no name of the previous one is offered.
7. **Given** a screen reader, **Then** the editor is announced as a combobox with a list of options, the active option is announced as it moves, and the editor says how to leave it.
8. **Given** the list open, **When** the editor leaves the page or moves, as when Architecture is added or hidden or another project opens read-only, **Then** no list, outline or key handler of the old editor is left: one key types one character and the new editor's combobox state starts closed (the "destroy" case of `app-editor.test.js`).

---

### User Story 3 - Editing help and leaving the editor (Priority: P1)

Enter, Tab, Backspace and brackets help the engineer keep the model's shape, and the keyboard can always leave the editor.

**Why this priority**: it is half of eventline's editor, and Tab trapping focus without a way out would fail accessibility.

**Independent Test**: An e2e spec presses each key in the editor on prepared text and compares the text, the selection and the browser's undo.

**Acceptance Scenarios**:

1. **Given** the caret on an indented line, after an opening brace or bracket, or between a pair, **When** the engineer presses Enter, **Then** the new line is indented as `editing.js` `onEnter` says.
2. **Given** a caret or a selection of lines, **When** the engineer presses Tab or Shift+Tab, **Then** two spaces are inserted, or the lines are indented or dedented, as `onTab` says.
3. **Given** code outside a comment or a string, **When** the engineer types an opening bracket or a quote, **Then** its partner is added, typing the partner steps over it, a selection is wrapped, and Backspace between an empty pair removes both.
4. **Given** each help above, **When** the engineer presses Ctrl+Z inside the editor, **Then** the help is undone in one step.
5. **Given** the caret beside a bracket, **Then** that bracket and its partner are outlined; the outline is decoration only and hidden from screen readers.
6. **Given** focus in the editor, **When** the engineer presses Escape and then Tab within 1.5 seconds, **Then** focus leaves the editor; a later Tab indents again.
7. **Given** a key with Ctrl, Alt or Meta, an input method composing, or a read-only project, **Then** no help acts and the browser handles the key.

---

### User Story 4 - Format, and see what is wrong (Priority: P2)

The engineer formats the model with one button and sees under the editor whether it parses and, if not, the first error and its line.

**Why this priority**: eventline's app has both, and without the status line the Model alone gives no word on a model that does not parse.

**Independent Test**: An e2e spec formats a badly indented `billing.dsl`, then types a half line and reads the status line and the line mark.

**Acceptance Scenarios**:

1. **Given** a model that parses, **When** the engineer presses "Format", **Then** the text is laid out by eventline's formatter, only the lines that change are replaced, the caret stays on its line, and Ctrl+Z inside the editor undoes it in one step.
   The e2e check: with a model whose only misformatted line is its last, a selection made inside the first line before Format has the same start, end and text after it.
2. **Given** a model the formatter refuses, **When** "Format" is pressed, **Then** a message gives the formatter's reason and the text is unchanged; **Given** a model that does not parse, **Then** nothing changes and the status line already names the error.
3. **Given** a model that parses, **Then** the status line counts its commands, events, read models and policies; **Given** an empty model, **Then** it says there is nothing to read yet.
4. **Given** a model that does not parse, **Then** the status line gives the parser's first error and its line, in words, and that line is marked beside the editor with a mark that is not color alone.
5. **Given** any text, **Then** keywords, names of events and commands, annotations, strings and comments, block comments included, are highlighted as in eventline's editor.

---

### User Story 5 - The Model alone stays simple, and archline's app stays as it is (Priority: P1)

Someone who uses only the Model meets no Architecture, and someone who uses archline's app at its own address sees no change.

**Why this priority**: spec 069 FR-011 and spec 071 User Story 4 hold for this slice too.

**Independent Test**: The productline suite checks the Model alone for anything of Architecture; archline's whole e2e suite, pixel checks included, runs unchanged.

**Acceptance Scenarios**:

1. **Given** a project with Architecture off, **Then** the page shows the header with the projects menu, the editor, the status line, Format and "Add Architecture", and nothing else of Architecture.
2. **Given** Architecture on, **Then** the editor, its status line and Format are the Model tab of the left panel, open by default, as spec 071 FR-022 places the text box.
3. **Given** this slice, **When** CI runs archline's e2e suite in its pinned image, **Then** every spec passes, no file under `e2e/visual/references/` changes, and archline's build holds none of this slice's modules.

---

### Edge Cases

- **Delete in another tab while the menu is open:** the list shows what storage holds the next time it opens; the open tab follows spec 071's `deleted` outcome.
- **Rename to an empty name, or longer than 120 characters:** the dialog does not accept it, as eventline's does.
- **Rename of the open project while a burst is under way:** the burst ends first, then the name is written as its own change.
- **Delete while this tab has unsaved work in the open project:** the burst ends first; a `conflict` or `storage` result is shown as spec 071 FR-044 says and nothing is deleted.
- **Undo of a delete after storage filled up:** a message says the project could not be restored because browser storage is full or blocked.
- **A finished practice attempt open read-only:** no completion, editing help or Format acts, and Format is disabled.
- **An input method composing:** completion closes and no help acts until composition ends.
- **A text that does not parse, with Architecture on:** the status line under the editor and spec 071's notice above the canvas both give the same first error from the same parse; the status line says what the parser read, the canvas notice says the diagram is behind.
- **Very long lines:** the editor does not wrap, as eventline's does, and the popup and the bracket outline follow horizontal scroll.
- **The popup near the editor's bottom edge:** it opens above the line.
- **Completion names after another tab changed the text:** once spec 071 FR-043 has put the other tab's text on screen, it is this tab's text like any other: names come from the last text on screen that parsed, whoever typed it.

## Clarifications

### Session 2026-12-25

Owner decisions given with the lane, applied here:

- Q: Undo for the project or the aspect? → A: One undo list for the whole project (spec 069), so the editor keeps the browser's undo inside it and the project's outside it (D6).
- Q: Practice mode in the first release? → A: No, it moves after the first release, so it is in no slice here.
- Q: What is the app built with? → A: React and Vite, in the productline app of spec 071.
- Q: Which look? → A: archline's current theme and components as a placeholder; no new look, no visual reference re-baselined, archline's app unchanged.
- Q: Licensing? → A: The app keeps the app's license, set in its own lane, and this lane does not touch licensing.
- Q: A context picker for large models? → A: Yes, with `eventline-axi` 1.30.0's `contexts`, `contextOf` and `render` with a context (spec 072); it goes to slice 2, with the diagrams it narrows (D7, owner answer to question 1).

Owner answers at spec review, accepting each recommendation:

- Q: Which pieces form the first pull request? → A: The shared logic seam, the projects menu and the editor with completion; the context picker goes to slice 2.
- Q: How does the app reach the kept logic? → A: A Vite alias to `products/eventline/site/app/` with `optimizeDeps.include`, behind one adapter file (FR-001, FR-002).
- Q: Does a duplicate keep the project's Architecture? → A: Yes, every part, Architecture and its timeline included; this changes spec 069's `duplicate` contract and its contract test (FR-015, FR-019).
- Q: Does the projects menu list practice attempts? → A: Yes, marked as practice, with Open (read-only when finished, a link to eventline's app when running or paused) and Duplicate (model only), and no Rename or Delete (FR-012).

## Requirements *(mandatory)*

### The shared logic seam

- **FR-001**: productline's app MUST use eventline's `complete.js` and `editing.js` unchanged, so eventline's app and productline's run the same completion and editing logic until eventline's app retires.
  The app MUST reach them through a Vite alias to `products/eventline/site/app/`, listed in `optimizeDeps.include` so the dev server prebundles them as the build does (owner decision).
- **FR-002**: Only one adapter file in the app MAY import the kept logic, as only `src/lib/archline.ts` and `src/lib/engine.ts` may import the engine; a lint rule like `engineOnly` MUST fail any other file that imports it, and a sample view that does MUST make the check fail.
  The rule MUST be a `no-restricted-imports` `patterns` entry for the alias and one for any relative path that reaches `products/eventline/site/app/`, with the adapter file exempt, as `engineOnly` and `storeOnly` are path entries for their packages.
- **FR-003**: The kept logic MUST behave the same in the dev server and in the build; an e2e spec on the built app and one on the dev server MUST each get a suggestion from `complete.js`.
- **FR-004**: eventline's tests of the kept files and of the files they need (`app-complete.test.js`, `app-editing.test.js`, `block-comments.test.js`, `keywords.test.js`) MUST pass unchanged, and eventline's app MUST load them as it does today.
- **FR-005**: The highlighter MUST get block comment spans from eventline's own `blockComments`, through the same seam as the kept logic, without loading eventline's rules or drawing.
- **FR-006**: The app's `eventline-axi` dependency MUST be the 1.30.0 tarball, as `products/archline` pins its dependencies, because slice 2's context picker needs 1.30.0's `contexts`, `contextOf` and `render` with a context; this slice needs nothing from 1.30.0 and moves the pin so slice 2 holds no dependency change.
- **FR-007**: The archline build MUST NOT hold the kept logic, its adapter, or any module of this slice; `FORBIDDEN.archline` in `vite.config.ts` MUST list the projects menu, the editor and its parts, the eventline adapter, and the kept files' real path, so the module graph check of spec 071 FR-004 fails when one of them is there.
- **FR-008**: `Workspace.tsx` MUST gain one optional prop, `projectBar`, in the way spec 071 added `modelPanel`, and pass it to `AppHeader.tsx`, which renders it right after the Logo link.
  When `projectBar` is given, `AppHeader` MUST NOT render its own `storageOk` "Not saved" badge (`storage-warning`), because the saved state inside `projectBar` says it (FR-017); when it is not given, `AppHeader` renders exactly as today, so archline's `/app` is unchanged and its e2e and pixel checks pass unchanged.

### The projects menu

- **FR-010**: The productline build's header MUST have a projects menu, with the Model alone and with Architecture on (through FR-008's `projectBar`), made of archline's current components; it MUST hold "New project" and the saved projects, by name and date of last change, most recent first, with the open one marked.
- **FR-011**: The list MUST be in the page only while the menu is open.
- **FR-012**: Each listed project MUST offer Open, Rename, Duplicate and Delete, each named with the project's name for assistive technology.
  A practice attempt MUST be marked as practice and MUST offer only Open, which opens a finished attempt read-only and, for a running or paused one, links to eventline's app instead, and Duplicate, which makes an ordinary project with the model only; productline MUST NOT rename or delete an attempt (spec 069 FR-007).
- **FR-013**: Opening, creating or deleting MUST end the open project's burst first, as spec 071 FR-041 says, and MUST NOT go ahead when that ends in a conflict, `storage` or `deleted`, showing that outcome as spec 071 FR-044 says; after opening or creating, focus MUST be in the editor.
- **FR-014**: Rename MUST ask for the name in a dialog that refuses an empty name and allows at most 120 characters, and MUST save it through the store as a name set by the user, so it no longer follows the `system` line; the open project's rename is its own change after the burst ends, and a failed write (`storage`, `deleted`, `conflict`, `practice`) MUST show a message with the reason and keep the old name.
- **FR-015**: Duplicate MUST create a project named "*name* copy" through the store with every part of the project, `project` as stored included (Architecture with its text, positions and timeline, hidden or not), except a practice record's copy, which has the model only and no `practice`; it MUST leave the open project open; a failed insert (`storage`, `deleted`) MUST show a message with the reason.
- **FR-016**: Delete MUST ask to confirm, then remove the project through the store, and show a message with "Undo" for 10 seconds that restores the record as it was; when the deleted project was open, an empty project MUST open, and Undo MUST reopen the restored project with focus in the editor while the empty project is still untyped.
  A failed remove (`storage`, `deleted`) MUST show a message with the reason and leave the list as storage holds it; a failed restore MUST say that browser storage is full or blocked.
- **FR-017**: The header MUST show the open project's name and its saved state in words, the document title MUST be "*name* - productline", and the state MUST be exactly one of the following, the first that applies winning:
  "Not saved: changed in another tab" while a conflict dialog waits, even while typing goes on in memory;
  "Not saved: deleted in another tab" while the `deleted` message waits;
  "Not saved: storage full or blocked" after a `storage` result, until a write succeeds, even while a new burst is under way;
  "Draft" while the project is in memory only (spec 071 FR-020);
  "Saving" while a burst is under way, that is, the text on screen differs from the base record;
  "Saved" otherwise, when no burst is under way and the last write succeeded.
  This word replaces spec 071's "Not saved" badge in the productline header, so "Not saved" appears once.
- **FR-018**: The Model panel MUST NOT keep spec 071's plain project list.
- **FR-019**: This changes spec 069's store contract for `duplicate`, which copied only the name and text: productline's store `duplicate` MUST copy `project`, and `products/productline/test/contract.test.js` (the assertion at line 64 that a duplicate has no `project`) MUST assert the new rule; eventline's own duplicate keeps copying the model only, and that record still opens in productline as a project with only the Model.

### The editor

- **FR-020**: The editor MUST replace spec 071's text box in both places it appears, keeping the text box's role in the burst: every change goes to `use-project` as typing, and leaving the editor ends the burst.
- **FR-021**: The editor MUST highlight the text as eventline's editor does: keywords, event and command names, annotations, strings, line comments and block comments, the last from eventline's `blockComments`.
- **FR-022**: The editor MUST NOT spell-check, autocomplete, autocapitalize or wrap, and MUST be labelled as the eventline model, with the way to leave it described.
- **FR-023**: Every completion and editing help MUST be applied as one step of the browser's undo inside the editor, and as typing to the project.

### Completion

- **FR-030**: Suggestions MUST be `complete.js` `suggest` with the names `namesFrom` gives for the last text that parsed in this tab; names MUST be forgotten when another project opens.
- **FR-031**: The list MUST open as the text calls for it after each input, and on Ctrl+Space; it MUST close on Escape, caret moves by arrow, Home, End or Page keys, a click in the text, blur, the start of composition and another project opening.
- **FR-032**: Arrow keys MUST move and wrap the active suggestion; Tab or Enter without a modifier and a click MUST insert it and place the caret as the suggestion says; with the list open, every other key MUST reach the text.
- **FR-033**: The list MUST sit below the caret's line, above it when there is no room, inside the editor, and follow the text when it scrolls.
- **FR-034**: The editor MUST be a combobox owning a listbox of options, with the active option as its active descendant and each option showing its kind.

### Editing help

- **FR-040**: Enter, Tab, Shift+Tab, Backspace and the brackets and quote MUST act as `editing.js` `onEnter`, `onTab`, `onBackspace` and `onType` say, and MUST NOT act with Ctrl, Alt or Meta, while an input method composes, or on read-only text.
- **FR-041**: The bracket beside the caret and its partner, as `matchBracket` finds them, MUST be outlined while the editor has focus and the caret is collapsed; the outline MUST be hidden from assistive technology.
- **FR-042**: Escape and then Tab within 1.5 seconds MUST let focus leave the editor.

### Format and status

- **FR-050**: "Format" MUST lay the model out with `eventline-axi/format` and apply it as `editing.js` `replaceAll` says; a formatter refusal MUST show its reason in a message; it MUST be disabled on read-only text.
  When the text does not parse, "Format" MUST do nothing and show no message, because the status line already names the error (parity P38).
- **FR-051**: A status line under the editor MUST say, as a live status, the counts of commands, events, read models and policies when the text parses, that there is nothing to read yet when it is empty, and the parser's first error and its line when it does not parse.
- **FR-052**: The line of that error MUST be marked beside the editor with a glyph as well as color.
- **FR-053**: The status line MUST follow the text 140 ms after the last key, the pause of spec 069 FR-012, at the same pause as Architecture's redraw (spec 071 FR-030).
  Each text MUST be parsed once: a productline-only module, never `src/lib/archline.ts`, whose `parse` archline's `/app` also uses, wraps the parser with a cache keyed by text that holds two entries, the current text and `drawn`, each with its model or its error; `use-project` injects that `parse` into `openArchitecture` and `translate`, and the status line and the completion names read the same entry, so they share one parse with the redraw; with Architecture off, the status line's parse is the only one.
  Callers MUST NOT change a cached model; archline's `importEventlineDsl` does not: run on each of the seven examples in `products/eventline/examples/` with a parse that returns a model, the model stays deep-equal to a fresh parse of the same text (probed on 2026-12-25).
- **FR-054**: The productline header MUST fit 320, 390, 768 and 1024 px screens, with the Model alone and with Architecture on, as archline's `e2e/header-fit.spec.ts` checks archline's: no scrolling inside the header, no page overflow, every control on screen and at least 24 px square.

### Guards and checks

- **FR-060**: `npm run build` MUST keep both route weight checks passing, productline's `/` under its 285 kB ceiling, and the pull request MUST report productline's `/` and archline's three routes before and after.
- **FR-061**: archline's e2e suite MUST pass unchanged in CI's pinned image, and no file under `e2e/visual/references/` MAY change.
- **FR-062**: Every acceptance scenario and edge case of this spec MUST have an e2e spec in the productline suite, and the ten behaviours of `app-editor.test.js` MUST each be one of them.
  These spec 071 e2e specs MUST change with it: `e2e-productline/model-only.spec.ts` lines 32 and 43 and `e2e-productline/tabs.spec.ts` line 60, which read `project-list` in the Model panel, to read the projects menu; `e2e-productline/store-results.spec.ts` lines 16 and 36, which expect the `storage-warning` badge text "Not saved", to expect FR-017's "Not saved: storage full or blocked"; and `model-only.spec.ts` line 22, which reads `project-name` in the Model panel, to read the name in the header.
- **FR-063**: Nothing under `products/eventline/site/` MAY change, and `site/eventline.js`, `site/format.js` and `site/diagrams.js` MUST keep their sizes.

## Key Entities

- **Kept logic**: eventline's `complete.js` and `editing.js`, pure functions used unchanged by both apps.
- **Projects menu**: the header menu that lists saved projects only while open, with their actions.
- **Editor**: the text area with highlighting, completion, editing help, the bracket outline and the error mark.
- **Status line**: the words under the editor saying what the parser read, or its first error.
- **Parity checklist**: the old app's behaviours for this slice, each marked same, different on purpose with its reason, or in a later slice ([parity.md](parity.md)).

## Success Criteria *(mandatory)*

- **SC-001**: Every row of [parity.md](parity.md) marked "same" behaves the same when walked in eventline's app and in productline's on the same saved models, and the walk's result for each row is recorded in the pull request.
- **SC-002**: With `products/eventline/examples/twitter-pure.dsl`, the largest example, and with `e2e-productline/fixtures/model-30k.dsl`, a committed model of at least 30 kB that parses, made of `twitter-pure.dsl`'s statements repeated in numbered contexts, the editor's text and highlighting are updated within 50 ms of a key, measured from the key event to the first animation frame after the highlight changes with the page's own clock (`performance.mark`), in CI's pinned image; this is this slice's budget, not eventline's edit loop budget, which also covers the checks and the board.
- **SC-003**: The status line and the error mark follow a key within 300 ms on the same two models, the 140 ms pause included, measured from the key event to the status line's change with `performance.mark`, in CI's pinned image.
- **SC-004**: `npm test` at the root, and `npm run lint`, `npm run typecheck`, `npm run build`, `npm run e2e` and `npm run e2e:productline` in `products/productline/app`, pass.
- **SC-005**: The accessibility check of the published pages (`scripts/a11y.js`) passes, and axe in the productline e2e suite finds no serious or critical violation with the projects menu open and with the completion list open, since `scripts/a11y.js` checks each page as it loads.
- **SC-006**: productline's `/` stays under 285 kB of compressed JavaScript, and archline's routes do not change weight.
  Decided 2026-12-25 by the team lead: archline `/app` grows by 0.02 kB (260.25 to 260.27 kB), the cost of FR-008's `projectBar` slot, and that is accepted; archline's other routes do not change.

## Assumptions

- archline's current look and components are the placeholder; this slice invents no new look, and the owner's design tool replaces it later.
- Practice attempts stay in eventline's app until after the first release (owner decision); productline lists them, opens finished ones read-only and links running ones to eventline's app, and never changes them.
- The kept logic's dependencies come from eventline's source at the commit being built, as they do for eventline's own app.
- The kept files' dependencies (`lib/keywords.js`, `lib/comments.js`) come from eventline's source while the parser and formatter come from the pinned tarball; they are byte-identical today and can differ only while `main` has eventline changes not yet released.
- Typing is saved as spec 071 does it, one record per burst of 2 seconds, not eventline's 500 ms autosave; the parity checklist marks this as different on purpose.
- The pixel checks run only in CI's pinned Playwright image.

## Out of scope

- eventline's diagrams, checks and their profiles, layouts, the light board, the SVG download and the context picker (slice 2).
- Share links, files, Export all and bringing in archline's design (slice 3).
- Practice mode.
- Retiring eventline's app and forwarding its addresses (lanes B3 and C5).
- A rename action that carries positions across (spec 069 FR-017).
- Any change to eventline's app, homepage or bundles, or to licensing.
- Any change to archline's app other than FR-008's optional `projectBar` prop in `Workspace.tsx` and `AppHeader.tsx`, which leaves archline's `/app` as it is, with its e2e and pixel checks green.

## Questions for the team lead

All four were answered by the owner on 2026-12-25 with the recommended option; see Clarifications.


1. **First pull request (D1):** seam, projects menu and editor with completion, as proposed; or the seam and the projects menu alone, with the editor next; or everything up to diagrams in one pull request?
   Recommended: as proposed, because it replaces both of spec 071's placeholders and fits the route weight.
   This puts the context picker in slice 2, with the diagrams it narrows (D7), since slice 1 draws no eventline diagram.
2. **The seam (FR-001):** how does the app reach the kept logic: a build alias, a private workspace package name for `site/app/`, or a copy in the app?
   Recommended: the build alias, because it is the roadmap's plan, changes no eventline file, reaches `blockComments` (FR-005) the same way, and the probe showed dev and build agree with prebundling.
   Its costs: it reaches into eventline's folder by path, which the boundary test does not scan in `.ts` files, so FR-002 confines it to one adapter file; and it bundles eventline's keywords and comment scanner from the source beside the tarball's parser, which are byte-identical to the tarball's today, plus a second copy of `comments.js`.
   Second: a private workspace package name for `site/app/`, which imports by name but adds a `package.json` under `site/app/` (an exception to FR-063), a workspace and a lockfile change, and still needs a path or the main entry for `blockComments`.
   Third: a copy in the app, which cannot be unchanged, because its relative `require`s must become `eventline-axi` imports, and leaves two copies to drift until eventline's app retires.
3. **Duplicate (User Story 1 scenario 5):** recommended: the copy keeps every part of the project, Architecture and its timeline included, because someone duplicating a project in productline expects the design to come with it; or the model only, as eventline does today.
   Cost of the recommendation: `duplicate` is spec 069's store contract, and `products/productline/test/contract.test.js` line 64 asserts that productline's duplicate has no `project`; the practice copy of spec 069's Clarifications is made with the same `duplicate`, though a practice record never has Architecture, so its copy is unchanged.
4. **Practice attempts in the menu (User Story 1 scenario 8):** recommended: list them marked as practice, a finished one opening read-only and a running or paused one linking to eventline's app, as spec 069 User Story 2 scenarios 4 and 5 say, because otherwise saved work looks lost; or keep spec 071's rule and leave them out.
   If they are listed, FR-012 changes for a practice record: Open as above, Duplicate gives an ordinary project with the model only, and no Rename or Delete, because productline must not write `practice` (spec 069 FR-007) and deleting an attempt belongs to eventline's practice screens; parity row P14 and the Assumptions then follow the answer.
