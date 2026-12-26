# Feature Specification: create and import models in frontline

**Branch**: `feat/frontline-models` | **Created**: 2026-12-25 | **Status**: Approved 2026-12-25 with [plan.md](./plan.md), after two changes (FR-007, FR-010)

**Input**: The owner wants people to start a model in frontline's app, open their own `.dsl` file, name it, download it, and find it again after a reload, with the examples still there.
Token files get the same treatment once the engine can draw the full design.
The owner decided on 2026-12-25 that frontline keeps its own saved models, apart from archline's and productline's, and that people move a model between apps by file.

## The idea

The request asked for undo or a warning before unsaved work is replaced.
This spec goes one step further: a person's work is kept from their first change, and opening something else never replaces it.
New, Open and a dropped file each add a model beside the others, so a warning is needed only when the browser cannot keep the text.
An example stays as it ships: the first change to it makes a copy, and the copy is what changes.
The text stays in spec 074's editor, the one productline uses.

## Layout

These are drawings over today's app, not built screens.
The example buttons in the top bar become one menu, named after the open model.
The name box and Download go above the model text.

| | |
|---|---|
| The menu, 1280 px | ![The models menu open: New model, Open a .dsl file, two kept models with Delete, and four examples](layout/menu-1280.png) |
| The name, Download, and Undo after a delete | ![The model pane with a name box and a Download button, and a message with Undo](layout/named-1280.png) |
| A file held over the page | ![The page under a blue film that says: Drop it to open it as a new model](layout/drop-1280.png) |
| The menu, 390 px | ![The same menu across the width of a phone](layout/menu-390.png) |

## Two pull requests

| | Holds | When |
|---|---|---|
| **A** | Models: new, open, drop, name, download, keep, delete with undo | After approval |
| **B** | Token files: open, drop, remove, download, kept with their model | After the engine's full design (spec 080) is in the app |

## What was measured first

1. **An empty model parses.** It has no screens and one gap, "The model has no flow, so the prototype has no path".
2. **A 20-line starter works.** It draws one screen, NotesPage, with no errors, and leaves two gaps that the coverage panel can close: a refusal with no message and a list with no empty text. Both were closed with the panel's own code.
3. **Big files work, and then get slow.** After the wait for typing to stop, the page showed 80 screens from 48 kB in 0.1 s, 160 from 97 kB in 0.2 s, 320 from 194 kB in 0.5 s, and 640 from 389 kB in 2.9 s.
   In the finished build, opening 385 kB took 3.2 s and each key 0.3 s; 596 kB took 7.2 s and 0.6 to 5.4 s; 988 kB took 31 s and 2.4 to 4.1 s.
4. **The page can take a file dropped on the model text**, and the text stays as it was. Tried on today's app in Chromium with a drop made by a script, not by hand.
5. **Browsers keep about 5 MB for an address, and all our apps share one.** eventline's, archline's and productline's saved work counts against the same 5 MB. The tool library is 4.7 kB, so there is room for hundreds of models, but only for about a dozen of 400 kB.
6. **eventline's app already keeps models safely**, and its store and session code work under frontline's own keys. A trial kept a copy only after a change, kept both texts when two tabs met, put a deleted model back, and left eventline's keys as they were.

## User Scenarios & Testing

### User Story 1 - Start a model (Priority: P1)

**Independent Test**: press New model, change a line, reload, and find the model open as it was left.

1. **Given** any model is open, **When** the visitor presses New model, **Then** the starter opens, named Notes after its system, its name is selected so they can type over it, and the model that was open is still in the menu.
2. **Given** a new model, **When** they clear the text, **Then** the page says how to begin, and does not show an error.
3. **Given** a kept model, **When** they reload or come back another day, **Then** it opens with its name, its text and the screen that was open.

### User Story 2 - Bring a file in (Priority: P1)

**Independent Test**: open a `.dsl` file with the button and another by dropping it, and see both in the menu under their file names.

1. **Given** a `.dsl` file, **When** it is opened or dropped anywhere on the page, **Then** it opens as a new model named after the file.
2. **Given** a file that does not parse, **When** it is opened, **Then** its text is kept and shown with the engine's error and its line, as for typed text.
3. **Given** a file that is empty, larger than 400 kB, or not text, **When** it is opened, **Then** nothing changes, and the page names the file and the reason.
4. **Given** several files, **When** they are dropped together, **Then** each is kept, the first one opens, and the page says how many were added.

### User Story 3 - Take it away (Priority: P1)

**Independent Test**: download a model, open the file in productline, and compare the text.

1. **Given** any model or example, **When** the visitor presses Download, **Then** the browser saves the text on the page as `<name>.dsl`.
2. **Given** a model with an error, **When** they press Download, **Then** it still downloads.

### User Story 4 - Change an example (Priority: P1)

**Independent Test**: change one letter in billing, reload, and see "billing copy" open with the change and billing as it ships.

1. **Given** an example, **When** the visitor types or uses an action in the coverage panel, **Then** a copy named "billing copy" is kept and open, the caret stays where it was, and Undo still works.
2. **Given** an example they changed before, **When** they open the example again, **Then** it is as it ships, and their copy is in the menu. Changing the example again makes a second copy.
3. **Given** a copy they have not named, **When** Undo or their own typing brings the text back to exactly the example's, **Then** the copy is gone from the menu and the example is open.
4. **Given** the landing page's edited tool library, **When** the visitor opens it in the app, **Then** it is kept the same way, as "tool-library copy", so the words they wrote are safe.

### User Story 5 - Delete, and take it back (Priority: P2)

1. **Given** a kept model, **When** the visitor presses Delete, **Then** it goes at once and the page offers Undo.
2. **Given** the deleted model was open, **When** it goes, **Then** the most recently changed model opens, or the tool library when there is none.

### Edge cases

- Storage is blocked or full: the page says that this model is not kept and offers Download. Then, and in the two cases above, opening another model or leaving the page asks first.
- The same model is open in two tabs, and only one changes it: the other tab follows.
- Both change it at once: the second tab says so and offers "Keep mine", which keeps the other text as a second model, and "Load the other". This is what eventline's app does.
- The model is deleted in another tab while it is open here: the page says so and offers "Save as a new model".
- Two models have the same name: allowed. The menu shows when each was changed.
- The name is emptied: the model takes the name of its system again, or "Untitled". Characters a file name cannot hold are replaced in the downloaded file's name only.
- An address names a model this browser does not have, such as a link sent to someone else: the tool library opens and the page says that the model is kept only in the browser that made it.
- A dragged selection of text, not a file, is left to the editor.

## Requirements

- **FR-001**: The top bar MUST have one menu, named after the open model, in place of the example buttons. It holds New model, Open a .dsl file, the kept models with the last changed first, and the examples. The open one MUST be marked.
- **FR-002**: New model MUST open the starter in this spec's plan, and keep it from its first change or its first name. A test MUST pin its one screen, its two gaps and no errors.
- **FR-003**: Open MUST take one or more `.dsl` or `.txt` files, and a drop anywhere on the page MUST do the same. While a file is over the page, the page MUST say what a drop does.
- **FR-004**: A file MUST be refused when it is empty, over 400 kB, not UTF-8 text, or neither a `.dsl` nor a `.txt` file. eventline's app takes up to 1 MB, but at that size typing here stops for seconds (measurement 3). A text pasted or typed over the limit MUST be kept, and MUST NOT be drawn or stop the page: the page says why and offers Download. Windows line ends become plain ones.
- **FR-005**: The model pane MUST have a box for the name and a Download button. On an example the name is read-only.
- **FR-006**: Each change MUST be kept in this browser within half a second, and at once when the page is hidden or closed.
- **FR-007**: The first change to an example MUST make a copy and leave the example as it ships. This replaces spec 081's FR-016, which kept an example's edits until the page closed. The copy MUST be kept only while its text differs from the example's: when the two are the same again and the person has not named the copy, it is dropped and the example is shown, with the caret and the browser's undo as they were.
- **FR-008**: The address MUST name the open model, so a reload returns to it. The addresses of the examples MUST keep working, as the landing page and the docs page use them.
- **FR-009**: Opening `/app/` with no model named MUST open the model that was open last, or the tool library.
- **FR-010**: Delete MUST take effect at once and offer Undo, until another model is deleted or the page closes. Opening another model MUST NOT take the offer away.
- **FR-011**: Models MUST be kept under frontline's own storage keys. frontline MUST NOT read or write archline's or productline's.
- **FR-012**: No text may be lost without the visitor asking for it, in every edge case above. The browser's Back and Forward MUST ask too when a text is not kept. After New model and Delete, the focus MUST move before the press ends, so that no words typed next land in the wrong box.
- **FR-013**: Nothing MUST leave the browser.
- **FR-014**: The docs page and READMEs MUST say how to start, open and download a model, and that models are kept only in this browser.
- **FR-015**: Each control MUST work by keyboard, and axe MUST report no serious or critical finding with the menu open.
- **FR-016**: `/app` MUST stay under 285 kB and the other pages under 200 kB, and archline's and productline's builds MUST be byte for byte the same as `main`'s.

**Pull request B, for token files**

- **FR-017**: A `tokens.json` MUST open by button or by a drop on the page, belong to the open model, and be kept, downloaded and removed with it. The engine's report of wrong tokens MUST be shown by name.
- **FR-018**: Without one, the page MUST say that it uses frontline's plain theme.

## Success criteria

- **SC-001**: A person with a `.dsl` file sees its screens in one action.
- **SC-002**: In the browser tests, no sequence of new, open, drop, example, delete and reload loses a text.
- **SC-003**: A model downloaded from frontline and opened in productline, or the other way, has the same text.

## Out of scope

- Sharing a model by link, and folders. No mock shows them.
- Shared projects across the products: the owner gave those to productline only.
- Saving back into the file on disk. Only some browsers allow it; Download works in all.

## Questions, answered 2026-12-25

All three recommendations were accepted.

1. **Does a new model start with a small working example or empty?** Recommended: the starter, because an empty page shows no screens and the starter shows one, with two gaps to close. Clearing it is one select-all and one key.
2. **Does changing an example make a copy by itself?** Recommended: yes. It means that everyone who tries one fix on an example leaves a small copy in their own browser, and trying it again leaves another, unless they undo it (FR-007). The other choice is to throw the edits away on leaving, with a "Keep a copy" button, which is tidier but loses work when the button is missed.
3. **Is Undo enough for Delete, with no question first?** Recommended: yes, as for the coverage actions. Undo ends when another model is deleted or the page closes.
