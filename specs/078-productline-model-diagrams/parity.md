# Parity and mocks: the Model aspect, slice 2

## 1. From the mock to the page

The mock is `specs/069-productline/mocks/app` at `243b26f`.
"Built" means its layout and behaviour; colours and type stay the placeholder's (spec D7).

| # | In the mock | On the page | PR | Why it differs or is left out |
|---|---|---|---|---|
| M01 | Text left, drawing right, both the height of the window | Built | A | |
| M02 | An edge to drag, arrow keys, double click to reset | Built, and kept in this browser | A | eventline keeps it too |
| M03 | "Hide DSL" and "Show DSL" | Built, as "Hide text" and "Show text" | A | Plain words; the header already names the project |
| M04 | Drawing above the text on a phone, pinned while the text scrolls | Built, not pinned | A | Pinned at 46% of the height it leaves few lines above a phone's keyboard |
| M05 | The event model, dark | Built, with the other three diagrams | A | The mock draws one of eventline's four |
| M06 | Opens at full size, "Fit" shows all of it | Changed: opens at Fit height; Fit height and Fit width | A | eventline's controls; the mock's README names the missing zoom as a gap |
| M07 | Fitting never enlarges a small drawing beyond 125% | Built | A | |
| M08 | Pressing a box marks and shows its lines; the caret selects the box | Built | A | |
| M09 | The marked lines stay on their text while it does not parse | Changed: no lines are marked until it parses | A | It needs a line-by-line comparison of two texts; the marks return within a pause of the text parsing |
| M10 | "Behind" over the last good drawing | Built | A | |
| M11 | A box at the bottom with the selected name and its kind | Changed: a line under the drawing that also says what feeds and reads it | A | eventline's trace line holds more |
| M12 | "Model" and its question as a heading above the drawing | Changed: the switch is the heading when there are two sides | A | Alone, the page has one drawing and needs no heading |
| M13 | Model, Architecture and Screens as sides to press | Built as a two-way switch above the drawing | A | Screens is lane C4 and adds its side then |
| M14 | The overview of a large model as cards | Built | B | |
| M15 | The Context list with Overview and Everything | Built | B | |
| M16 | "Outside any context" in the list | Changed: a card that opens Everything | B | The engine draws no part for it (`UNKNOWN_CONTEXT`) |
| M17 | "Uses events from" and "Used by" beside the list | Built, on phones too, under the list | B | The mock leaves them out on a phone for lack of room |
| M18 | Find a name, with its own list | Built | B | |
| M19 | Drawing one context by filtering the model | Changed: the engine's own option | B | Spec 072 rejected the filter |
| M20 | A large model is over 60 names with several contexts | Built | B | |
| M21 | The Room, and "Full drawing" to leave it | Left out | | Needs a layout engine of its own that the mock says is untried on large models; no slice holds it yet |
| M22 | The three sides unfolded under the drawing, with warnings that need two aspects | Left out | | Needs Architecture and Screens beside the Model; no slice holds it yet |
| M23 | One selection across the Model, `.arch` and Architecture | Left out | | archline's workspace holds its own selection and must not change here |
| M24 | `billing.arch` beside `billing.dsl`, following as you type | Left out | | archline's Arch tab does this job, with Apply |
| M25 | "Large model", "Start again", "Docs" | Left out | | Props of the mock; projects come from the menu |

The mock has no checks, no links between diagrams, no loose ends, no light board and no SVG download; those come from eventline's app, below.

## 2. From eventline's app to the page

Status: **same**, **different** on purpose, or **later**.
The walk columns are filled before each pull request's merge ask.

| # | Behaviour in eventline's app | Source | PR | Status | eventline walk | productline walk |
|---|---|---|---|---|---|---|
| P01 | Four diagrams as tabs, Left and Right move between them | `playground.js` `kindTabs` | A | same | | |
| P02 | Context map and Flows are off without contexts or flows, with the reason; the event model replaces one that goes away | `drawBoard` `can`, `why` | A | same | | |
| P03 | The drawing follows 140 ms after the last key | `setText` | A | same | | |
| P04 | A text that does not parse clears the drawing | `clearBoard` | A | different: the last good drawing of the project stays (D4) | | |
| P05 | An empty model says how to start | `drawBoard` | A | same | | |
| P06 | Fit height at first; Fit width, minus, plus, percent, 20% to 300% | `applyZoom`, `zoomTo` | A | same, and fitting stops at 125% (M07) | | |
| P07 | Ctrl and wheel zooms at the pointer; a wheel scrolls one axis once the drawing has focus | `wheel` listener | A | same | | |
| P08 | Keys `+`, `-`, `0`, `9` | `keydown` listener | A | same | | |
| P09 | A mouse drags a zoomed drawing without selecting | `endPan`, `panMoved` | A | same | | |
| P10 | Hover and focus trace, with the trace line | `traceBoard` | A | same | | |
| P11 | Repeats act as their original | `boxIndex` | A | same | | |
| P12 | A box to its lines; an event to every line that writes it, comments left out | `rangesOf`, `showLines` | A | same | | |
| P13 | The caret to its box; the processor wins over an implied read model | `nodeAtCaret`, `closer` | A | same | | |
| P14 | The selection survives a redraw; the caret wins while typing | `restoreSelection` | A | same | | |
| P15 | Show loose ends, kept in this browser | `SHOW_UNUSED_KEY` | A | same, under productline's own key | | |
| P16 | Light board, kept in this browser | `app.js` `THEME_KEY` | A | same, under productline's own key | | |
| P17 | Download the diagram as SVG, named after it | `#pg-svg` | A | same | | |
| P18 | The starter model on a first visit | `START`, `app.js` | A | same | | |
| P19 | Editor, Split and Board, Alt+1 to Alt+3, kept for the session | `app.js` `LAYOUTS` | A | different: Hide text (D6) | | |
| P20 | The split handle, 20% to 70%, arrows, Shift with arrows for bigger steps, Home, End, double click | `app.js` `setSplit` | A | same, starting at the mock's 38% and not 41% | | |
| P21 | A narrow window shows only the text at first | `app.js` `paintLayout` | A | different: the drawing is above the text (M04) | | |
| P22 | A diagram file that does not load is said, with no loop; an edit does not retry it | `loadDiagrams` | A | different: one chunk for everything, and a "Try again" button | | |
| P23 | "Parsed and drawn in your browser." | `drawBoard` | A | same once the drawing is up | | |
| P24 | Links between diagrams, with the target selected or flashed | `goTo`, `drawBoard` | B | same, except the browser's back button, which needs the view in the address (slice 3) | | |
| P25 | Unsafe addresses lose their link; web addresses open in a new tab | `safeHref` | A | same | | |
| P26 | Four profiles | `.pg__check` | C | same | | |
| P27 | Findings worst first, eight and then all, with category, line and why | `paintIssueList` | C | same | | |
| P28 | A mark for each line, the worst severity's glyph | `paintMarks` | C | same | | |
| P29 | A badge for each box with errors or warnings | `paintBadges` | C | same | | |
| P30 | From a finding to its lines and box | `focusIssue` | C | same | | |
| P31 | The address holds the diagram, box, links and profile | `app.js` `addressHash` | | later: slice 3 | | |
| P32 | No context list | | B | different: M14 to M20 | | |

## 3. Where slice 1 differs from the latest mocks

| # | Slice 1 today | Latest mock | What happens |
|---|---|---|---|
| S1 | The editor is a 48rem column in the middle, 20rem high, resized by its corner | The text fills the left of the window | PR A |
| S2 | Nothing marks the lines of what is selected | Marked, with a bar at the edge | PR A |
| S3 | No way to hide the text | "Hide DSL" | PR A |
| S4 | archline's paper colours | Navy, with yellow events | Waits for the owner's design (spec 074) |
| S5 | The project's name is in the header's menu | A large heading, with `billing.dsl` and `billing.arch` beside it | Waits for the owner's design; `.arch` stays archline's tab |
| S6 | eventline's highlighter | Marks only names the model has | Kept: spec 074 FR-021 is parity with eventline |
| S7 | "Hide Architecture" is under the text | "Hide from project" is on the side itself | Kept until the sides are built (M22) |
| S8 | A status line with counts, Format, completion, projects menu, saved state, undo | None | Kept: the mock says it has none of them |
