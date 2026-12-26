# Feature Specification: The Model aspect, second slice: diagrams, large models and checks

**Feature Directory**: `specs/078-productline-model-diagrams`

**Created**: 2026-12-25

**Status**: Approved on 2026-12-25 with [plan.md](plan.md)

**Input**: Slice 2 of the Model aspect, as listed in the Slices table of [spec 074](../074-productline-model-aspect/spec.md): eventline's four diagrams, zoom and fit, loose ends, links between diagrams, finding a box and its lines from either side, the checks with their four profiles, line marks and badges, the layouts, the light board, the SVG download, the starter model, and the context picker for large models.

**Process**: owner-approved lean run: clarify, checklist, analyze and converge are skipped.

## Summary

productline's Model page draws the model beside its text, with eventline's own engine.
Today the page is a text box; eventline's app has had the drawing since its first version, and it is the reason to write a model at all.
Where the latest productline mocks (`specs/069-productline/mocks` at commit `243b26f` of `chore/dev-all-products`) answer a question, the page follows them; everything they leave out behaves as in eventline's current app (`products/eventline/site/app` and `site/playground.js`).
[parity.md](parity.md) compares both with the page, control by control.

The slice is too large for one reviewable pull request, so it is split in four.

| PR | Holds | Useful alone because |
|---|---|---|
| A: the drawing | The two-pane page, the four diagrams, zoom and fit, loose ends, tracing, a box and its lines found from either side, the last good drawing, the light board, the SVG download, the starter model, the Model and Architecture switch | Someone can write a model and see it, which productline cannot do today |
| B: large models | The context list, the overview, neighbouring contexts, Find a name, links between diagrams, and the panel under the drawing that unfolds what the selected name does | A model of hundreds of commands becomes readable |
| C: checks | The findings with their four profiles and how to fix each, line marks, badges, from a finding to its lines and box | The page says what is wrong with a model that parses |
| D: the mock's look | The mock's colours, type and controls, on the Model and Architecture sides together, in today's layout | Both sides look like one app, in the owner's design |

This spec settles A to C and names D; the plan details A and outlines the rest, whose plans are completed when each starts.

## Decisions

| # | Decision | Why |
|---|---|---|
| D1 | The drawing and eventline's engine load in their own chunk after the page is shown | Measured: in the page's main script the engine takes `/` from 265.93 to 326.86 kB, over the 285 kB ceiling; loaded apart, `/` is 266.88 kB and the chunk 60.80 kB (research R1) |
| D2 | The engine is the published `eventline-axi` 1.30.0 that slice 1 pinned, reached only through `src/lib/eventline-app.ts` | One adapter per engine; no new dependency |
| D3 | One context is drawn with the engine's own `context` option, never by filtering the model as the mock does | Spec 072 rejected that filter: on the board it states things the model does not say |
| D4 | A text that does not parse keeps the last good drawing of the same project and says it is behind | The mock and spec 069 do this; eventline's app clears the board so nobody sees another client's model, which "of the same project" also prevents |
| D5 | With Architecture on, a switch chooses between the Model page and archline's workspace | The mock shows one side at a time; archline's shared workspace is not changed (team lead's decision, 2026-12-25) |
| D6 | The page has the mock's layout: text, a draggable edge, the drawing, and one button that hides the text | The mock is the design target; eventline's Editor, Split and Board buttons and Alt+1 to Alt+3 go (team lead's decision, 2026-12-25) |
| D7 | The drawing keeps eventline's own colours, dark by default with a light choice; the controls around it use today's components, with colours only from tokens | The mocks at `243b26f` are the owner's design, look included; pull request D brings that look, and A to C stay reviewable without it |
| D8 | A model counts as large with at least two contexts and more than 60 commands, read models and events | The mock and the command-line tool both use 60 names in several contexts, but count different names; this counts what the engine's `contexts` reports, because the tool's own rule, which adds named policies and workers, is not exported (research R4) |
| D9 | Links between diagrams are off while one context is drawn | The engine refuses the two together (`CONTEXT_LINKS`, spec 072 FR-010) |
| D10 | The side is in the address, as `&side=model` or `&side=architecture` after `#project=<id>` | A reload and Back return to it, and Screens can join as a third value |
| D11 | A project whose address names no side opens on Model | The mock does; spec 071 opened it on Architecture |
| D12 | The app keeps its own navigation and layout: the header, the project's name and menu, undo, redo and Hide text stay where they are, and each side keeps its product's controls. The mock's large project heading and its header over the text are left out | The owner prefers the app's navigation to the mock's (2026-12-25) |
| D13 | One file of theme values covers every side, and its menus, dialogs and messages. A drawn screen is the exception: when the Screens side comes, the project's token file alone sets how a screen looks | The owner wants each side to feel like its own product in productline's theme (2026-12-25) |
| D14 | The page has a dark and a light mode, and opens dark. Dark: the header and the text are navy on both sides, and so is the Model; Architecture's drawing and the panel beside it are ink on paper, close to archline's own colours. Light: everything is light, the Model's drawing included | The owner chose the mock's Architecture, and a light mode in which everything is light (2026-12-25) |

## Wanted, each in its own spec after pull request D

Everything in the mocks that these pull requests leave out is wanted before the first release (owner's decision, 2026-12-25).

| Spec | Holds | Needs first |
|---|---|---|
| The sides together | The three unfolded sides with their fixes ("Cache it for 5 minutes", "remove it", "change it") and their count to check, one selection across the sides, `billing.arch` beside `billing.dsl` and followed as you type | A way into the workspace's selection and Arch text; what concerns a screen waits for Screens |
| The Room | The model as blocks with a wall for each side | Screens, and a trial of the placing rules on a large model |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See the model while writing it (Priority: P1, PR A)

An engineer types in the Model and the event model beside the text follows.

**Why this priority**: it is what eventline is for, and productline's Model page has nothing but text today.

**Independent Test**: Type `billing.dsl` into an empty project in the productline build and compare the boxes with those `eventline-axi diagram eventmodel` draws for the same file.

**Acceptance Scenarios**:

1. **Given** a model that parses, **When** the page opens, **Then** its event model is drawn beside the text, with the same boxes as the command-line tool draws without loose ends.
2. **Given** the drawing on screen, **When** the engineer adds a command and pauses, **Then** the drawing shows it, and the zoom and scroll position stay.
3. **Given** a half-typed line, **When** the text does not parse, **Then** the last good drawing stays, a message above it says it is behind and gives the parser's error, and the message goes when the text parses again.
4. **Given** that half-typed text, **When** another project is opened, **Then** nothing of the first project's drawing is on the page.
5. **Given** an empty model, **Then** the pane says that writing a command makes the drawing appear.
6. **Given** the drawing's chunk does not load, **Then** the pane says so with a "Try again" button, and the editor, completion, Format, status line and saving work as before.
7. **Given** a browser with no saved project and no project in the address, **When** the page opens, **Then** it shows eventline's small starter model with its drawing, as a draft that is not saved until it is changed.

---

### User Story 2 - Go between a box and its lines (Priority: P1, PR A)

The engineer presses a box to find the lines that make it, or puts the caret in the text to find the box.

**Why this priority**: without it the drawing and the text are two unrelated things on one page.

**Independent Test**: With `billing.dsl`, press `refundInvoice` and read which lines are marked; then click in the lines of `InvoiceStatus` and read which box is selected.

**Acceptance Scenarios**:

1. **Given** the drawing, **When** a command, read model or policy box is pressed, **Then** its lines are marked in the text, its name in them more strongly, they are scrolled into view, and the box is selected.
2. **Given** an event box, **When** it is pressed, **Then** every line of code that writes the event's name is marked, and no comment is.
3. **Given** a selected box, **When** it or the background is pressed, **Then** nothing is selected.
4. **Given** the caret on an event's name, **Then** that event's box is selected; anywhere else inside a statement, the statement's box is, the smallest one when statements share lines, and it is scrolled into view when the drawing is zoomed.
5. **Given** a pointer over a box or focus on it, **Then** what leads to it and what it leads to stays bright, the rest dims, and a line under the drawing says what the box is, what feeds it and what reads it.
6. **Given** a box drawn twice, **When** either copy is pressed, **Then** both are selected as one.
7. **Given** only a keyboard, **Then** each box can be reached with Tab, says its kind and name, and Enter or Space finds its lines.
8. **Given** a selected box and a text that no longer parses, **Then** its lines stay marked as they move, and the caret selects nothing until the text parses.
9. **Given** a selected name, **When** it is retyped, **Then** the renamed box is selected.

---

### User Story 3 - Choose the diagram and how it is shown (Priority: P1, PR A)

The engineer switches between the event model, the context diagram, the context map and the flows, zooms, and shows loose ends.

**Why this priority**: the four diagrams and zoom are eventline's everyday controls, and a drawing wider than the pane cannot be read without them.

**Independent Test**: With a model that has two contexts and a flow, open each diagram, then use each zoom control and shortcut.

**Acceptance Scenarios**:

1. **Given** a model with contexts and flows, **When** a diagram is chosen, **Then** it is drawn, and Left and Right move between the four choices.
2. **Given** a model with no contexts or no flows, **Then** that diagram cannot be chosen and says what to write to get it; **When** an edit removes the last one while it is shown, **Then** the event model is shown.
3. **Given** a drawing, **Then** it opens at full size with the selected box in view; "Fit" shows all of it and goes back when pressed again; "Fit width", "Fit height", minus, plus, Ctrl with the wheel, and the keys `+`, `-`, `0` and `9` change the zoom between 20% and 300%, the point under the pointer stays put, and the zoom is written in words and percent.
4. **Given** a small drawing, **When** it is fitted, **Then** it is not enlarged beyond 125%.
5. **Given** a zoomed drawing, **When** it is dragged with a mouse, **Then** it moves, and letting go selects nothing.
6. **Given** "Show loose ends", **When** it is turned on, **Then** what nothing uses is drawn too, and the choice is kept in this browser.
7. **Given** "Light drawing", **When** it is turned on, **Then** the drawing uses eventline's light colours, and the choice is kept in this browser.
8. **Given** a drawing, **When** "Download SVG" is pressed, **Then** a file named after the diagram holds what the engine draws with the current choices, without selection or tracing.

---

### User Story 4 - Room for the text or for the drawing (Priority: P2, PR A)

The engineer drags the edge between the two, hides the text, and switches to Architecture when the project has it.

**Why this priority**: large drawings need the width, and a project with Architecture must not lose the Model's drawing.

**Independent Test**: Drag the edge, reload, hide and show the text, then add Architecture and use the switch.

**Acceptance Scenarios**:

1. **Given** a window at least 900 px wide, **Then** text and drawing are side by side and each scrolls on its own; the edge moves by dragging, by arrow keys, and by Home and End, a double click resets it, and its place survives a reload.
2. **Given** a narrower window, **Then** the drawing is above the text at 46% of the window's height and stays there while the text scrolls, the text is in view without scrolling, and there is no edge to drag. On a touch screen it scrolls away while the text has the focus, so at least four lines stay above the phone's keyboard.
3. **Given** the text shown, **When** "Hide text" is pressed, **Then** the drawing has the whole width and the button says "Show text"; showing it again brings back its width and scrolls to the selected lines; a reload keeps it hidden or shown.
4. **Given** a project with Architecture, **Then** a "Model" and "Architecture" switch is above the drawing; Model is the page above, Architecture is archline's workspace as it is today, and the text, every saved choice and the saved state are the same in both.
5. **Given** "Add Architecture" is pressed, **Then** Architecture is shown; **When** it is hidden, **Then** the Model page is shown and there is no switch.
6. **Given** a side was chosen, **When** the page is reloaded or Back is pressed after another choice, **Then** that side is shown; an address without a side, or with one the project does not have, shows Model.
7. **Given** text typed on one side, **When** the engineer switches and presses Undo in the header, **Then** that typing is undone.

---

### User Story 5 - Read a large model one context at a time (Priority: P1, PR B)

An architect opens a model of 20 contexts and 240 commands, sees every context, opens one, and finds a name wherever it is.

**Why this priority**: the whole drawing of that model is over 700 kB of SVG and cannot be read; the owner asked for the picker (spec 074 D7).

**Independent Test**: Open the generated large model in the productline build, open Stock from the overview, then find `addShipment`.

**Acceptance Scenarios**:

1. **Given** a large model (D8), **When** it is opened, **Then** the pane shows an overview with a card for each context: its description, its commands, events and read models counted, and whose events it uses.
2. **Given** the overview, **When** a card is pressed, **Then** that context is drawn, the text scrolls to it, and the contexts it uses events from and is used by are listed as buttons that open them, except on a phone, where there is no room.
3. **Given** any model with at least two contexts, **Then** a Context list offers Overview, each context and Everything; a smaller model opens on Everything.
4. **Given** one context drawn, **Then** the text, completion, status line and Format still cover the whole model, and each of the four diagrams is narrowed to that context.
5. **Given** "Find a name", **When** letters are typed, **Then** up to 8 names that hold them are listed, those that start with them first; choosing one selects its box and lines, and opens its context when it is not drawn.
6. **Given** one context drawn, **When** the caret is clicked or moved by a navigation key into another context's statement, **Then** the drawing goes to that context; typing never changes the context.
7. **Given** statements in no context, **Then** the overview has a card for them that opens Everything and says why, because the engine draws no part of its own for them.
8. **Given** the drawn context is renamed in the text, **Then** the drawing stays on it; **Given** it is removed, **Then** the pane goes to what the model would open on.
9. **Given** a selected name, **When** the panel under the drawing is unfolded, **Then** it says the name's line, what it records, what it refuses with, what it is built from and what follows it; folded, only its heading is left, and it starts folded.

---

### User Story 6 - Follow a box to another diagram (Priority: P2, PR B)

With Links on, a box that leads somewhere opens the same thing in another diagram.

**Why this priority**: it is in eventline's app today, and it has to agree with the context list.

**Independent Test**: In `billing.dsl`, turn Links on and follow a link from the event model to the context map.

**Acceptance Scenarios**:

1. **Given** Links on, **When** a link to a diagram is followed, **Then** that diagram opens with its target selected, or flashed when it is a group and not a box.
2. **Given** a link to a web address written in the model, **Then** it opens in a new tab, and an address that is not `http`, `https` or relative has no link.
3. **Given** one context is drawn, **Then** Links cannot be turned on and says why; **Given** Links is on, **When** a context is opened, **Then** Links goes off.

---

### User Story 7 - See what the checks find (Priority: P1, PR C)

The engineer reads what eventline's checks say about the model, beside the lines and on the boxes.

**Why this priority**: it is the other half of eventline's page; it comes third because it marks the text and boxes that A and B put on the page.

**Independent Test**: Open a model with a known finding of each severity and compare the list with `eventline-axi validate` for each profile.

**Acceptance Scenarios**:

1. **Given** a model that parses, **Then** a summary under the text counts the findings by severity, and opening it lists them worst first, eight at a time, each with its message, how to fix it, its category, its line and a link that explains the rule.
2. **Given** the four profiles Language, Workshop, Event Modeling and Stricter, **When** one is chosen, **Then** the list is that of the command-line tool for the same profile, and the drawing follows the profile as eventline's does.
3. **Given** findings, **Then** each line with one has a mark whose shape gives the worst severity, and each box with an error or a warning has a badge with their number and their messages.
4. **Given** a finding, **When** its line is pressed, **Then** its lines are marked and its box is selected, in its own context when another is drawn.
5. **Given** a text that does not parse, **Then** only the parser's error is marked and the list says the checks wait for a model that parses.
6. **Given** one context is drawn, **Then** the list still covers the whole model.

---

### Edge Cases

- **The model holds markup or a script address:** the drawing is parsed as SVG and never as page HTML, and a link with any other scheme loses its address.
- **The engine throws on a model that parses:** the last good drawing stays and the message gives the engine's words.
- **Typing before the chunk has loaded:** the drawing appears once, from the newest text.
- **The selected box goes away with an edit or with loose ends turned off:** nothing is selected.
- **A read-only practice attempt or a project whose saved part cannot be read:** its model is drawn and can be explored; nothing can be changed.
- **Undo, redo or another tab changes the text:** the drawing follows it as it follows typing.
- **Storage is blocked:** the choices kept in this browser last until the page closes.
- **Reduced motion:** tracing and the flash change without a transition.
- **A flow diagram with one context drawn and no flow in it (PR B):** the pane says no flow has a step in that context.
- **Everything in the largest model (PR B):** it is drawn when asked for; the overview keeps it from being the first thing drawn.

## Requirements *(mandatory)*

### The engine and the page's weight (PR A)

- **FR-001**: Diagrams, contexts and findings MUST come from `eventline-axi`'s `render`, `contexts`, `contextOf` and `check`; the app MUST NOT hold a copy of a drawing rule or a check.
- **FR-002**: Only `src/lib/eventline-app.ts` MAY load the engine's main entry, and only with a dynamic import; lint MUST fail a static import of it anywhere and a dynamic import of any engine outside its adapter, and `scripts/check-engine-rule.mjs` MUST hold a sample of each.
- **FR-003**: The drawing pane MUST load with the engine, after the page and its editor are shown, and MUST be loaded once per page; a failed load MUST be retried only when the reader asks.
- **FR-004**: productline's `/` MUST stay under 285 kB. The route weight check MUST also report the drawing's chunk and fail over 80 kB, and the pull request MUST state the sum a first visit downloads.
- **FR-005**: archline's and frontline's builds MUST NOT change: every file of `dist` and `dist-frontline` MUST be byte-identical before and after the pull request, styles included.
- **FR-006**: The drawing MUST use the model that the status line parsed (spec 074 FR-053); the app MUST NOT parse a text twice.

### The drawing (PR A)

- **FR-010**: The drawing MUST follow the text at spec 069 FR-012's pause of 140 ms, and at once for undo, redo, another project and another tab.
- **FR-011**: While the text does not parse, the pane MUST keep the last good drawing of the project open in this tab, with a status message holding the parser's first error; it MUST hold nothing of a project that is no longer open.
- **FR-012**: The four diagrams MUST be a tab list with eventline's names, in its order, with an unavailable one disabled and its reason available to assistive technology and on hover.
- **FR-013**: Fit height, Fit width, zoom out, zoom in, the percent, wheel, keys and drag MUST act as `playground.js` does, apart from opening at full size and from Fit, which shows the whole drawing and never enlarges it beyond 125%.
  Fit width and Fit height MUST start at the drawing's top left corner and MUST NOT draw smaller than 55%, the minimum of eventline's Fit width; a drawing larger than its pane scrolls inside it.
  Fit, minus and the wheel MAY go smaller.
- **FR-014**: The drawing MUST be a focusable region that says its keys; its keys MUST NOT act while focus is in the text.
- **FR-015**: The SVG MUST be parsed as an SVG document and imported; `href` values MUST pass eventline's `safeHref` rule.
- **FR-016**: Loose ends, the light board, the edge's place and whether the text is hidden MUST be kept under productline's own preference keys; eventline's keys MUST NOT be read or written.
- **FR-017**: The SVG download MUST be the engine's own output for the chosen diagram, theme and options, named as eventline names it.
- **FR-018**: A first visit MUST open eventline's starter model as an unsaved draft; "New project" MUST stay empty.

### Finding (PR A)

- **FR-020**: The lines of a box MUST be the engine's `data-lines`, and those of an event every line of code that writes its name; the box at the caret MUST be chosen as `playground.js` `nodeAtCaret` does.
- **FR-021**: Tracing MUST light what `playground.js` `traceBoard` lights and say what it says; repeats MUST act as their original.
- **FR-022**: The selection MUST survive a redraw while its box exists, and move to the box that took its place when only its name was retyped, and the caret MUST win while focus is in the text.
- **FR-023**: The marked lines MUST be shown in the editor by more than colour, and MUST NOT change the editor's own selection, caret or undo.
- **FR-024**: The selected name and the shown side MUST be kept in one hook with no dependency on the drawing, so another aspect can share them later.

### Layout (PR A)

- **FR-030**: From 900 px the page MUST be two panes that fill the window, the text 38% wide at first and 20% to 70% by choice; below that, the drawing above the text.
- **FR-031**: The edge MUST be a separator with a value, a label and the keys of User Story 4.
- **FR-032**: Hiding the text MUST NOT unmount the editor, so its caret and the browser's undo stay.
- **FR-033**: With Architecture on, the switch MUST be above the drawing on both sides; archline's `Workspace.tsx` and everything it imports MUST NOT change.
  It goes in the `canvasNotice` place spec 071 gave productline, which archline's focus mode hides with the rest of the page's controls until Escape.
- **FR-034**: Every control MUST fit 320, 390, 768, 1024 and 1440 px with no page overflow, and be at least 24 px square.
- **FR-035**: The chosen side MUST be in the address after the project; choosing a side MUST add a history entry, and a value the page does not know MUST show Model.
- **FR-036**: Switching sides MUST end the typing burst first, so no text and no saved choice is lost.

### Large models and links (PR B)

- **FR-040**: Contexts, counts and neighbours MUST be `contexts(model)`; a name's context MUST be `contextOf(model, name)`; one context MUST be drawn with `render`'s `context`.
- **FR-041**: Whether a model is large, what it opens on, and what is drawn after an edit MUST be pure functions of the model and the reader's last choice.
- **FR-042**: Find a name MUST be a combobox with a list, over the names `namesFrom` gives completion and the names of workers and policies.
- **FR-043**: Links and a context MUST exclude each other in one pure function that makes the engine's options.
- **FR-044**: The panel under the drawing MUST take its facts from the parsed model through one pure function, and MUST be a button with an expanded state over the region it controls.

### Checks (PR C)

- **FR-050**: Findings MUST be `check(model, { profile })` for the four profiles, with eventline's names for them, and run after the drawing, not before it.
- **FR-051**: The rule explanation links MUST go to eventline's docs at the address in `pages.json`.
- **FR-052**: Marks MUST share the editor's margin with the parser's error mark, with eventline's glyph for each severity.
- **FR-053**: Each finding MUST show the `fix` its rule has in the engine's `RULES`; the app MUST NOT write fixes of its own or change the model for the reader.

### Guards and checks

- **FR-060**: Every decision above MUST be a pure function in `src/lib/model/` under CC 12 with a `node --test` test; a component MUST only render and pass events on.
  No entry in `eslint.config.js` MAY be raised.
- **FR-061**: Every acceptance scenario MUST have an e2e spec in the productline suite, and axe MUST find no serious or critical violation with the drawing, the overview and the findings open.
- **FR-062**: The parity rows of a pull request MUST be walked in both apps on the same saved models before its merge ask.
- **FR-063**: Nothing under `products/eventline/`, `products/archline/` or `products/frontline/` MAY change.
- **FR-064**: productline's theme MUST be one file of values that only productline's build loads; a part taken from eventline, archline or frontline MUST read them and MUST NOT fix a colour of its own, apart from the engine's light and dark drawing and the black behind a dialog.
- **FR-065**: With the theme, the text MUST show at least as many lines as before at 1280 by 844, archline's own app MUST look as it did, and axe MUST find no violation in any panel, menu, dialog or message of either side in either mode.
- **FR-066**: One button in the header MUST switch between the dark and the light mode, on both sides, by keyboard too; where the header has no room for it, the projects menu MUST hold it instead.
  The choice MUST apply at once, be kept in this browser, and be on the page before its first paint; when storage is blocked it MUST last for the visit.
  The Model's drawing MUST follow the mode until "Light drawing" is pressed, and from then on keep what was pressed.

## Key Entities

- **Drawing**: the engine's SVG for one diagram of one model with one set of choices.
- **View choices**: diagram, loose ends, theme, zoom, selected box, and later context, links and profile. They belong to the tab, not to the saved project; the first three choices of FR-016 belong to the browser.
- **Box**: an element of the drawing with an id, a kind, a label and, for a statement, its lines.
- **Side**: Model or Architecture, which one a project with both is showing.

## Success Criteria *(mandatory)*

- **SC-001**: From a key to the first frame with the new drawing is under 300 ms, 140 ms pause included, on `twitter-pure.dsl` and on all of the 30 kB fixture, measured with the page's clock in CI's pinned image.
- **SC-002**: Spec 074's budgets still hold with the drawing on the page: 50 ms from key to text and 300 ms to the status line on the same two models.
- **SC-003 (PR B)**: Opening a context of the generated large model (72 kB) is under 100 ms from press to first frame.
- **SC-004**: productline's `/` is under 285 kB, the drawing's chunk under 80 kB, and archline's and frontline's builds are byte-identical.
- **SC-005**: Every parity row marked "same" for the pull request behaves the same in both apps, with the walk recorded.
- **SC-006**: `npm test` at the root, and lint, typecheck, build and the productline e2e suite in the app, pass.

## Assumptions

- The published 1.30.0 engine is enough: `render` with a context, `contexts` and `contextOf` were called from the app's own dependency on 2026-12-25.
- The mocks at `243b26f` are the owner's design for productline, look included; pull request D brings their colours, type and controls, and D12 says what of them stays out.
- The view is not in the address yet; `#play=` and `#share=` links with the view after them are slice 3.
- Switching sides rebuilds the text box, as adding Architecture does today, so the editor's own Ctrl+Z starts afresh; the project's undo, in the header, spans both sides (research R8).

## Out of scope

- What the two wanted specs above hold, and the Screens aspect; [parity.md](parity.md) lists each control.
- eventline's flow highlighter, which its app does not have either.
- Share links, files and Export all (slice 3); practice mode; retiring eventline's app.
- Any change to the engine, including exporting its rule for a large model.

## Questions

None is open.
The switch (D5), the layout (D6), the chunk's own 80 kB limit (FR-004), and the light board, SVG download and starter model in pull request A were approved by the team lead on 2026-12-25.
