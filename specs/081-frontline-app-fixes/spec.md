# Feature Specification: fix a gap in frontline's app

**Branch**: `feat/frontline-app-fixes` | **Created**: 2026-12-25 | **Status**: Approved 2026-12-25 with [plan.md](./plan.md)

**Input**: The owner wants the parts of the app mock that spec 075 left out (its "What the engine cannot feed", items 5, 6 and 9): the corrective actions, the adjustable panes, and the line marks.
The mock is `specs/068-frontline/mocks/app` on `origin/chore/dev-all-products`.

## Two pull requests

| | Holds | Why |
|---|---|---|
| **A** | Corrective actions, undo, the adjustable panes, the shared editor, the docs page's wording | It is useful alone, and B needs its editor |
| **B** | Line marks, lighting from either side, and the small mock controls the page can feed today (FR-024) | It changes how every screen is drawn, so it is reviewed apart |

## What was measured first

Each was tried on 2026-12-25, on the engine or in Chromium.

1. **Spec 074's editor fits.** `/app` goes from 189.03 kB to 197.73 kB of its 285 kB. No file of the editor changes, so productline's build stays the same. The list of modules frontline's build may hold must allow it, which is a deliberate change to `vite.config.ts`.
2. **Undo works through it.** An edit made with the editor's `apply` is one step of the browser's Ctrl+Z, also when the focus is on the button that made it, and redo brings it back.
3. **A hidden pane can break undo.** With the pane at `display: none` or `inert`, the edit is lost or Ctrl+Z damages the text. With the pane clipped but still laid out, both work.
   Full screen makes the pane `inert` today, and Ctrl+Z there damaged the next undo; when the page ignores Ctrl+Z in full screen, it does not.
4. **Today's gap writer is not safe on every model.** It settled every gap in the 17 fixtures and examples except one, in `dup.dsl`, and failed on these shapes:

| Shape | What today's writer does |
|---|---|
| Parameters over several lines, or a block comment after the command's name | writes the line inside them, so nothing changes |
| `in Boundary(key)` on its own line | writes above it, and the model no longer parses |
| `@front.message(...)` over several lines | does not see its codes, so nothing changes |
| Two commands with the same refusal code | answers both when one is meant |
| Two commands with the same name, as in `dup.dsl` | clears nothing: the engine gives them one set of messages and names the other command's line |

The engine reads only the first `@front.message` of a command, so a second one added above it hides messages that were there: the prototype did this until it checked for it.

5. **Letting the engine judge each edit fixes most of them.** A prototype tried each line of the command in turn and kept the first place the engine accepts. It settled the first two shapes. A whole command on one line has no safe place, so it shows the line to copy.
6. **Putting only one part of a suggested screen on it breaks the suggestion.** billing suggests InvoiceStatusScreen with InvoiceStatus and refundInvoice. After the read model's line alone, refundInvoice moves to a RefundInvoiceScreen of its own; after the command's line alone, there are two screens called InvoiceStatusScreen. twitter-pure's TweetDetailsScreen falls into four screens the same way.
7. **On stacked panes an edit scrolls the page to the editor**, by 1,600 px and more at 1150 px and 390 px wide.

## User Scenarios & Testing

### User Story 1 - Close a gap from the coverage panel (Priority: P1, pull request A)

**Independent Test**: on the tool library, close all five gaps with the panel's controls; the text holds five changes, and the engine reports no coverage finding.

1. **Given** a command no screen offers, **When** the visitor presses "Put it on ReportDamageScreen", **Then** the `@trigger` line is in the model, the screen opens, the text scrolls to the new line, and the gap is gone because the engine no longer reports it.
2. **Given** a read model no screen shows, **When** the visitor presses "No one reads it", **Then** `@projection` is in the model and its suggested screen is gone.
3. **Given** a refusal with no message, **When** the visitor types words and saves, **Then** that state opens and shows the words.
4. **Given** an action that uncovers more, such as a command whose refusals have no message, **When** it is done, **Then** the page says so, for example "Wrote 2 lines. 1 new gap: ALREADY_REFUNDED has no message."
5. **Given** a model the visitor typed or pasted, **When** they use any action, **Then** it works as on an example.
6. **Given** a gap with no safe single edit, **When** the visitor presses its action, **Then** the text stays as it was, and the page shows the line to copy and which element it belongs to.

### User Story 2 - Take it back (Priority: P1, pull request A)

**Independent Test**: do three actions, press Undo three times, and compare the text with the start; repeat with Ctrl+Z.

1. **Given** an action was just done, **When** the visitor presses Undo beside the message, **Then** the text is exactly what it was before.
2. **Given** the model is hidden, **When** they act and undo, **Then** both work as when it shows.

### User Story 3 - Make room (Priority: P1, pull request A)

**Independent Test**: drag the handle, reload, and find the same width; hide the model, reload, and find it hidden.

### User Story 4 - See which lines are covered (Priority: P2, pull request B)

**Independent Test**: point at a part of an open screen and see its lines light up; point at the lines and see the part light up.

### Edge Cases

- The text does not parse: the actions are off and the panel says why, with the line.
- The text changed less than 300 ms ago: the actions wait for the engine's new result.
- Two gaps on one element, and two elements with the same name or code: each action settles its own gap.
- A width saved on a wide window, opened on a narrow one: the limit of 45% still holds.
- Two screens have one name, one stated and one suggested, because the visitor copied one line by hand: both can be opened.
- Storage is blocked: everything works until the page closes.

## Requirements

### Pull request A: corrective actions

- **FR-001**: Under each coverage finding the panel MUST offer the mock's control: "Put it on <screen>", "No one reads it", "Message people see" with Save, "What the empty list says" with Save, or "Remove the message".
- **FR-002**: "Put it on" MUST write the engine's own `@trigger` lines for the whole suggested screen, and name the other parts it brings: "Put it on InvoiceStatusScreen, with refundInvoice" (question 1). Where the model has stated screens, a select beside it MUST offer those too, for this one element (question 2).
- **FR-003**: An action MUST NOT be written unless the engine, run on the new text, shows all of this:
  - the text parses, and this gap is gone;
  - there is no new error;
  - every message, empty text and trigger that was in the model still reads the same;
  - for a message, an empty text or a leftover, no other finding appears or goes.
- **FR-004**: Every line the action does not name MUST stay byte for byte the same. A leftover that empties its own line takes that line with it.
- **FR-005**: When no place passes FR-003, the text MUST stay as it is, and the page MUST show the line to copy and the element it belongs to.
- **FR-006**: The gap count MUST come only from the engine's next result. The page MUST NOT remove a gap itself.
- **FR-007**: The actions MUST be off while the text does not parse, with the reason beside them, and while a result is pending.
- **FR-008**: The page MUST say what it wrote and name any coverage gaps the change uncovered, in a live region. It does not count eventline's own notes: the first trigger in a model adds one for every command without a trigger. Focus MUST go to the next gap's control, or to the panel's heading when none is left.
- **FR-009**: Each action MUST have an Undo that steps back through the actions one at a time. Any change to the text that the button did not make, Ctrl+Z included, ends its list, and it never edits text other than what its action left. Ctrl+Z goes back through everything, typing and actions alike.
- **FR-010**: The tests MUST run each action on every gap of every fixture and example, on the shapes in "What was measured first", and on text edited by hand, and check FR-003 and FR-004 on each.
- **FR-011**: The landing page MUST use the same writer and look and behave as it does today.

### Pull request A: the editor and the panes

- **FR-012**: The model pane MUST use spec 074's editor, with its highlighting, completion and editing help. No file of the editor changes.
- **FR-013**: The handle MUST follow the mock:
  - drag it; arrow keys move it 24 px; Home and End go to the limits; a double-click resets it;
  - the limits are 200 px and 45% of the window;
  - the width is remembered in this browser.
- **FR-014**: "Hide model" and "Show model" MUST be remembered. The hidden pane MUST leave the tab order and the accessibility tree, and MUST stay laid out so that undo works. In full screen the page MUST ignore undo and redo keys, because the pane is off there.
- **FR-015**: Where the panes stack (1150 px and narrower) the handle MUST be off. "Hide model" stays, as in the mock. An action there MUST leave the page scrolled where it was.
- **FR-016** (my proposal, not in the request): Picking another example and coming back MUST show the text as the visitor left it, until the page closes. Today the pick throws edits away. Keeping work across reloads belongs to the create and import spec.
- **FR-017**: The docs page's "frontline never changes your model file" MUST become true for both: the command line never changes the file, and the app writes only into the text on the page, which the reader copies back.

### Pull request B: marks and lighting

- **FR-018**: Each line of an element MUST carry the mock's mark: blue when a stated screen covers it, red when a coverage finding is about it, none otherwise, with the mock's key above the text. The gap's words stay in the panel, so colour is never the only sign.
- **FR-019**: Lines MUST be numbered, and lines the last actions wrote MUST be bold, as in the mock.
- **FR-020**: Pointing at a part of the open screen MUST light its lines, and pointing at an element's lines, or moving the caret into them, MUST light its part.
- **FR-021**: Opening a gap MUST scroll its lines and its part into view.
- **FR-022**: The mock opens a screen when a line is clicked. In an editor a click places the caret, so a button above the text MUST do that instead: "Show ToolPage", for the element at the caret, in the state of the refusal code on that line.
- **FR-023**: Marks and lights MUST follow the text while it scrolls, and MUST NOT change the editor's files.
- **FR-024**: These mock controls need only what the engine already gives, so B adds them:
  - pressing a command's button says what it would record;
  - a choice of state scrolls to what it changed;
  - the size line says when there is more to scroll to;
  - a boolean input is a checkbox, and dates and numbers get their own input kinds;
  - a leftover message is marked on its command's screen.

### Both

- **FR-025**: `/app` MUST stay under 285 kB, `/` and `/docs` under 200 kB, and archline's and productline's builds MUST be byte for byte the same as `main`'s.
- **FR-026**: axe MUST report no serious or critical finding with the actions shown, the pane hidden, and the marks on. Each control MUST work by keyboard.
- **FR-027**: One action MUST take less than 300 ms on the 10x model of 37.5 kB.

## Every remaining difference from the app mock

Compared control by control with `index.html`, `app.js`, `resize.js`, `source.js` and `render.js`.
"Engine" means it waits for spec 080 and then an app spec.

| # | In the mock | In the app today | What it needs | When |
|---|---|---|---|---|
| 1 | "Put it on", "No one reads it", message and empty-text boxes, removing a leftover | The line to copy, on suggested screens only | Nothing new | **A** |
| 2 | Resize handle, "Hide model" | Neither | Nothing new | **A** |
| 3 | Highlighted model text | Plain text box | Spec 074's editor | **A** |
| 4 | Line marks, key, line numbers, new lines in bold | None | Nothing new | **B** |
| 5 | Lighting from either side; a line opens its screen | None | Nothing new | **B** |
| 6 | Pressing a command says what it would record | The button does nothing | The adapter passes on the command's events | **B** |
| 7 | A chosen state scrolls to its change; "scroll it to see the rest" | Neither | Nothing new | **B** |
| 8 | Checkbox, date and number inputs | Text inputs only | Nothing new, the types are there | **B** |
| 9 | A leftover shown in red on the screen | Only in the panel | Nothing new; on its command, since that is where the model keeps it | **B** |
| 10 | "N of M checks pass", blue cells | Failing checks only | Engine: passing checks | Waits for the engine |
| 11 | "Play the flow", steps, cue, Restart, Exit | None | Engine: a flow's stops | Waits for the engine |
| 12 | Level of detail: Wireframe or Full design, also in the address | Wireframe only | Engine: the design level | Waits for the engine |
| 13 | Identity: tokens.json or plain | None | Engine: tokens | Waits for the engine |
| 14 | Labels for people, such as "Reserve tool" | Model names | Engine: its label convention | Waits for the engine |
| 15 | Cards, two parts side by side, filters, row buttons, opening a row, back link | Stacked parts and tables | Engine: layout facts | Waits for the engine |
| 16 | Rows with names and numbers | Grey bars | Engine: values from scenarios; else grey bars stay | Waits for the engine |
| 17 | "date, from the row" or "from the session" on an input | "from the screen", or a gap | Engine: row and session facts | Waits for the engine |
| 18 | Suggestions that name an existing screen and a part, such as FrontDeskPage, "Damage form" | The engine names a new screen after the element | The model does not say it; the select in FR-002 lets the visitor choose | **A**, by choice |
| 19 | "Put it on" also writes `@query(returns=list)` on a read model the mock guessed is a list | Not guessed | The model does not say it; it stays the gap "one, list or page not stated" | Stays out, unless the owner asks |
| 20 | Short gap titles, such as "No screen offers reportDamage", with a line of why | The engine's sentence | Nothing new: the landing page's words | **A** |
| 21 | Long model lines wrap | They wrap today; in the shared editor they scroll sideways | A change to the editor, and productline's build | Stays out |

The app also has things the mock lacks, and they stay: an editable model, four examples, the wireframe page, eventline's findings, the "other gaps", and the elements with no screen.
The "other gaps", such as "accountId typed by the person", have no action in the mock and get none here.

## Questions, answered 2026-12-25

All three recommendations were accepted, and FR-016 stays.
Added: when one part of a suggestion has no safe place, nothing is written and every line is shown, so no suggestion is half written.

1. **What does one press put on a suggested screen?** Recommended: the whole suggestion, all its lines in one step with one Undo, because measurement 6 shows that one part alone breaks it up. The button names every part. The other choice is one line per press, as in the mock, and then the leftover parts are suggested elsewhere.
2. **Which screens may "Put it on" offer?** The mock's button names an existing screen that was chosen by hand; the engine can only suggest a new one. Recommended: the button uses the engine's suggestion, and a small select beside it offers the model's stated screens. Without the select, a visitor who wants the button on an existing page must edit the line by hand.
3. **Is a button enough in place of clicking a line (FR-022)?** Recommended: yes, because a click must place the caret in an editor.
