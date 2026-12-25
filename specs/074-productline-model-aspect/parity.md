# Parity checklist: the Model aspect, slice 1

Each row is a behaviour of eventline's app at `products/eventline/site/app/` that belongs to this slice, with where it is read from.
Status says what productline's app does: **same**, **different** on purpose (with the reason), or **later** (the slice that brings it).
The walk columns are filled in when both apps are walked on the same saved models, before the merge ask.

| # | Behaviour in eventline's app | Source | Status | eventline walk | productline walk |
|---|---|---|---|---|---|
| P01 | A Models menu in the header lists every saved model, newest change first, with its date | `app.js` `renderMenu` | same (as the projects menu) | | |
| P02 | The list exists in the page only while the menu is open | `app.js` `renderMenu` comment | same | | |
| P03 | Picking a model saves waiting typing first, opens it and focuses the editor | `app.js` `openSaved`, `toEditor` | same | | |
| P04 | "New" opens an empty model and focuses the editor | `app.js` `newModel` | same | | |
| P05 | "Continue with *name*" reopens the last opened model | `app.js` `renderMenu` | different: productline opens the last project at start (spec 071 FR-020), and the menu marks the open one | | |
| P06 | Rename asks in a dialog, refuses an empty name, allows 120 characters | `index.html` `#ap-rename`, `app.js` `renameModel` | same | | |
| P07 | A renamed model keeps its name while its text changes | `store.js` `textChange` | same | | |
| P08 | Duplicate makes "*name* copy" with the same text | `store.js` `duplicate` | different: the copy keeps every part, Architecture and its timeline included (owner decision, spec 074 FR-015) | | |
| P09 | Delete asks to confirm, then offers Undo for 10 seconds | `app.js` `deleteModel`, `UNDO_MS` | same | | |
| P10 | Deleting the open model opens an empty one; Undo reopens it if nothing was typed | `app.js` `deleteModel` | same | | |
| P11 | Each row's buttons are named with the model's name for screen readers | `app.js` `ariaLabel` | same | | |
| P12 | The header shows the model's name and Draft, Saving, Saved or Not saved | `app.js` `LABELS`, `paint` | same | | |
| P13 | The tab title is "*name* - eventline" | `app.js` `paint` | different: "*name* - productline" | | |
| P14 | Practice attempts are listed with the other models; a finished one opens read-only, a running one opens editable, and the practice screens list them too | `app.js` `renderMenu` (`store.list()`), `session.js` `isReadOnly`, `practice-ui.js` | different: listed and marked as practice; Open is read-only for a finished attempt and a link to eventline's app for a running one, Duplicate makes an ordinary project, and there is no Rename or Delete (owner decision, spec 074 FR-012) | | |
| P15 | Typing is saved 500 ms after the last key | `session.js` `AUTOSAVE_MS` | different: one save per 2-second burst (spec 069 FR-019) | | |
| P16 | Open and Export all in the menu, with the last export date | `app.js` `importFiles`, `exportAll` | later: slice 3 | | |
| P17 | Two letters of a word open completion; one letter does not | `complete.js` `suggest` | same | | |
| P18 | Ctrl+Space opens completion with nothing typed | `editor.js` `onKey` | same | | |
| P19 | At most 8 suggestions, the model's names before snippets, each with its kind | `complete.js` `suggest`, `editor.js` `paint` | same | | |
| P20 | Arrows move and wrap; Tab, Enter or a click inserts; Escape closes | `editor.js` `move`, `accept`, `onKey` | same | | |
| P21 | A snippet puts the caret where it is meant to go | `complete.js` `SNIPPETS` | same | | |
| P22 | Nothing is offered in a comment, a string or an annotation name | `complete.js` `suggest` | same | | |
| P23 | After `kind:` in a service, only the service kinds, from one letter | `complete.js` `kindValues` | same | | |
| P24 | Names come from the last text that parsed, and are forgotten when another model opens | `editor.js` `open`, `forget` | same | | |
| P25 | The list closes on caret moves, a click, blur and composition, and follows the text when it scrolls | `editor.js` `onMove`, `onScroll` | same | | |
| P26 | The list opens above the line when there is no room below | `editor.js` `place` | same | | |
| P27 | The editor is a combobox with a listbox and an active descendant | `editor.js` `attach` | same | | |
| P28 | Enter keeps or adds indentation and splits a pair | `editing.js` `onEnter` | same | | |
| P29 | Tab and Shift+Tab insert two spaces or indent and dedent lines | `editing.js` `onTab` | same | | |
| P30 | Brackets and quotes pair, step over, wrap a selection, and Backspace removes an empty pair | `editing.js` `onType`, `onBackspace` | same | | |
| P31 | Each help and each insertion is one step of the browser's undo | `editor.js` `applyEdit`, `accept` | same | | |
| P32 | Helps stay out of the way of modified keys, input methods and read-only text | `editor.js` `help`, `onKey` | same | | |
| P33 | The bracket beside the caret and its partner are outlined, hidden from screen readers | `editor.js` `paintMatch` | same | | |
| P34 | Escape then Tab within 1.5 seconds leaves the editor, and the editor says so | `editor.js` `escAt`, `index.html` `#ap-ed-help` | same | | |
| P35 | No spell check, autocomplete, autocapitalize or wrapping | `index.html` `#pg-text` | same | | |
| P36 | Keywords, names, annotations, strings and comments are highlighted | `playground.js` `hlLine`, `paint` | same | | |
| P37 | Format lays the model out as one undo step of only the changed lines | `app.js` `formatModel`, `editing.js` `replaceAll` | same | | |
| P38 | A formatter refusal is a message; a parse error leaves Format doing nothing | `app.js` `formatModel` | same | | |
| P39 | Format is disabled on a read-only model | `app.js` `setReadOnly` | same | | |
| P40 | The status line gives the counts, "nothing yet", or the first parse error | `playground.js` `drawBoard` | same, without "drawn", which comes with slice 2 | | |
| P41 | A parse error's line is marked beside the editor | `playground.js` `paintMarks` | same | | |
| P42 | The checks' findings, their marks and the profiles | `playground.js` `paintChecks`, `index.html` `.ap-findings` | later: slice 2 | | |
| P43 | A box on the board and its lines find each other | `playground.js` `showLines`, `followCaret` | later: slice 2 | | |
| P44 | The first visit starts with the Start small model | `app.js` startup | later: slice 2, with the examples | | |
| P45 | A finished practice attempt opens read-only | `session.js` `isReadOnly` | same (spec 071 Edge Cases) | | |
