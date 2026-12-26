# Parity and mocks: the Model aspect, slice 2

## 1. From the mock to the page, control by control

The mock is `specs/069-productline/mocks/app` at `243b26f`; every control and every handler in its scripts has a row.
Its colours, type and controls come in pull request **D** (spec D7); its header and project heading do not (spec D12).

- **A**, **B**, **C**: in this spec, in that pull request.
- **Today**: productline's page already has it.
- **Wanted**: wanted before the first release, in a spec of its own after pull request D; **after Screens** where it needs Screens (owner's decision, 2026-12-25).
- **C4**: the lane that builds the Screens aspect.
- **Not buildable today**: with the reason.

### Frame and text

| # | In the mock | When | On the page, and why where it differs |
|---|---|---|---|
| M01 | Text left, drawing right, both the height of the window | A | Same |
| M02 | The edge: drag, Left and Right by 2%, Home, End, double click to reset; starts at 38% | A | Same, with eventline's limits of 20% and 70% and Shift for steps of 10%; the width survives a reload |
| M03 | "Hide DSL" and "Show DSL"; showing it scrolls to the selected lines | A | Same, as "Hide text" and "Show text"; the choice survives a reload |
| M04 | On a phone, the drawing above the text at 46% of the window's height, pinned while the text scrolls | A | Same; the text starts right under it, in view without scrolling |
| M05 | "Skip to the model" goes to the text and shows it when hidden | A | Same |
| M06 | The project's name as a heading; "Not saved" | Today, and D | The header's project menu and saved state; the heading comes with pull request D |
| M07 | The mark links home | Today | Same |
| M08 | `billing.dsl` and `billing.arch` as two texts to switch between | Wanted, own spec, after PR D | Today `.arch` is the workspace's Arch tab, on the Architecture side |
| M09 | "Large model", "Start again" | Left out | They load the mock's examples; projects come from the menu |
| M10 | "Docs" | Not buildable today | productline has no docs page to link to |

### The Model's drawing

| # | In the mock | When | On the page, and why where it differs |
|---|---|---|---|
| M11 | Heading "Model" with "What does it do?" | A | Same |
| M12 | The event model | A | Same, with eventline's other three diagrams as tabs |
| M13 | Opens at full size and scrolls; the selected box is brought into view | A | Same |
| M14 | "Fit" shows all of it, never above 125%, and pressing it again goes back | A | Same, beside eventline's Fit width, Fit height and zoom, which the mock's README names as missing |
| M15 | "Behind" over the last good drawing, with the reason | A | Same |
| M16 | A box at the bottom with the selected name and its kind | A | One line that also says what feeds and reads it, as eventline's does |
| M17 | Scroll position kept while typing | A | Same |

### Lighting, from either side

| # | In the mock | When | On the page, and why where it differs |
|---|---|---|---|
| M18 | Pressing a box lights all of its lines and scrolls to them; an event lights every line that writes it, an actor the lines where it acts | A | Same |
| M19 | The name itself is marked inside its lit lines | A | Same |
| M20 | Clicking in the text, or moving by key, selects the event under the caret or else the block, a policy's worker or an actor | A | Same, except that a policy selects its own box, as in eventline, where the drawing has one |
| M21 | Lit lines stay on their text while it cannot be read; the caret selects nothing then | A | Same |
| M22 | A selected name that is retyped stays selected | A | Same |
| M23 | A part of Architecture lights the lines of all its names, one more strongly, and pressing again goes to the next | Wanted, own spec, after PR D | archline's workspace keeps its own selection and gives no way to read or set it; opening one changes archline's build, which this lane must not |
| M24 | The selection lights lines in `.arch`, and a click there selects | Wanted, own spec, after PR D | As M23 |
| M25 | Pressing a name on a screen selects it | C4 | Needs Screens |

### Large models

| # | In the mock | When | On the page, and why where it differs |
|---|---|---|---|
| M26 | The overview as cards, for more than 60 names in several contexts | B | Same; the count is in spec D8. The four diagrams stay above the cards, and pressing one opens it of everything |
| M27 | The Context list: Overview, each context, Everything; the text scrolls to the context | B | Same; the text goes to the context even when the selected name is in it, and the drawing goes to the name |
| M28 | "Outside any context" drawn by itself | Not buildable today | The engine refuses to draw it (`UNKNOWN_CONTEXT`); its card opens Everything |
| M29 | "Uses events from" and "Used by" as buttons; left out on a phone | B | Same |
| M30 | Find a name: 8 names, those that start with the letters first, arrows, Enter takes the first, Escape closes, "No name has it" | B | Same |
| M31 | Selecting a name of another context goes there | B | Same; the caret on a statement in no context changes nothing |
| M32 | A context that is renamed stays drawn | B | Same; a pasted model with under half of its names from the last opens as a new one |
| M33 | One context by filtering the model | B | Same to the reader, but with the engine's own option; spec 072 rejected the filter |
| M34 | Architecture and Screens narrowed to the context too | Wanted, own spec, after PR D; Screens' part after Screens | As M23, and needs Screens |

### The sides and their corrective actions

| # | In the mock | When | On the page, and why where it differs |
|---|---|---|---|
| M35 | Model, Architecture and Screens to press, one drawn at a time | A | A Model and Architecture switch above the drawing, not under it: `canvasNotice`, above the canvas, is the only place the workspace gives productline; Screens joins with C4 |
| M36 | A project opens on Model | A | Same; until now it opened on Architecture when that was on |
| M37 | The panel under the drawing that folds down to its headings | B | Same, with the Model's part; the sides' own spec adds Architecture's |
| M38 | The Model's part: its line, what it records, refuses, is built from, and what follows | B | Same facts; after a command it names what uses its events, because "Records" already names the events |
| M39 | Architecture's part: what stands for the name | Wanted, own spec, after PR D | archline's engine can say it; it needs its place beside M40 to M42 |
| M40 | **Fix:** "Cache it for 5 minutes" and "Remove the cache" on a read model | Wanted, own spec, after PR D | Today the workspace's own cache control does it |
| M41 | **Fix:** "remove it" on a cache line whose name is gone | Wanted, own spec, after PR D | Today the page names the line, and the reader removes it in the Arch tab |
| M42 | **Fix:** "change it" on another line whose name is gone goes to that line | Wanted, own spec, after PR D | As M41 |
| M43 | "2 to check" on a folded heading and on `.arch` | Wanted, own spec, after PR D | Counts M41, M42 and M44 |
| M44 | A cached read model whose screen does not say it can be old | Wanted, own spec, after Screens | Needs Architecture and Screens together |
| M45 | "Suggested for" a screen | C4 | Needs Screens |
| M46 | "Hide from project" and "Add Architecture" | Today | Under the text; Hide moves to its side with the sides' own spec |

### Architecture and Screens

| # | In the mock | When | On the page, and why where it differs |
|---|---|---|---|
| M47 | Communication, persistence, topology, Animate, legend | Today | The workspace's own |
| M48 | Drag, wheel, pinch, minus, plus and Fit | Today | The workspace's own |
| M49 | **Fix:** each problem in `.arch` goes to its line | Today | The Arch tab's list of problems |
| M50 | "Add a line" with examples | Today | The Arch tab's reference, whose Add puts an example in the text; the examples do not use this model's names |
| M51 | The drawing follows `.arch` as you type | Wanted, own spec, after PR D | Today the Arch tab has Apply, which is archline's code |
| M52 | All of the Screens controls | C4 | Needs Screens |

### The Room

| # | In the mock | When | On the page, and why where it differs |
|---|---|---|---|
| M53 | "Full drawing" and "Room", minus and plus, wheel, dragging to turn, pressing a block | Wanted, own spec, after Screens | Buildable, but its placing rules have not been tried on a large model, as the mock's README says, and two of its three walls need the sides and Screens |

**What this says about fixes:** the mock's Model side has none; all of its fixes are Architecture's (M40 to M42, M49).
eventline's engine has one in words for each of its 92 rules, which neither eventline's app nor the mock shows, so pull request C puts it beside each finding (spec FR-053).
A button that makes the change is not buildable today, because the engine gives the words and not an edit.

The mock has no links between diagrams, loose ends, light board, SVG download or checks of the Model; those come from eventline's app, below.

## 2. From eventline's app to the page

Status: **same**, **different** on purpose, or **later**.
The walk columns are filled before each pull request's merge ask.
The same steps were run in both apps on 2026-12-25; "in the code" means read in eventline's source and not walked there.

| # | Behaviour in eventline's app | Source | PR | Status | eventline walk | productline walk |
|---|---|---|---|---|---|---|
| P01 | Four diagrams as tabs, Left and Right move between them | `playground.js` `kindTabs` | A | same | done | done |
| P02 | Context map and Flows are off without contexts or flows, with the reason; the event model replaces one that goes away | `drawBoard` `can`, `why` | A | same | done | done |
| P03 | The drawing follows 140 ms after the last key | `setText` | A | same | 140 ms in the code | 146 to 154 ms with the drawing, on `twitter-pure.dsl` |
| P04 | A text that does not parse clears the drawing | `clearBoard` | A | different: the last good drawing of the project stays (D4) | cleared | stays, and says it is behind |
| P05 | An empty model says how to start | `drawBoard` | A | same | done | done |
| P06 | Fit height at first; Fit width, minus, plus, percent, 20% to 300% | `applyZoom`, `zoomTo` | A | different: opens at full size, and Fit shows all of it, never above 125% (M13, M14); Fit width and Fit height stop at 55% (FR-013); the rest is the same | opens at "Fit height 144%" | opens at 100%; both widths and 300% the same |
| P07 | Ctrl and wheel zooms at the pointer; a wheel scrolls one axis once the drawing has focus | `wheel` listener | A | same | done | done |
| P08 | Keys `+`, `-`, `0`, `9` | `keydown` listener | A | same | done | the same steps |
| P09 | A mouse drags a zoomed drawing without selecting | `endPan`, `panMoved` | A | same | in the code | done |
| P10 | Hover and focus trace, with the trace line | `traceBoard` | A | same | done | done |
| P11 | Repeats act as their original | `boxIndex` | A | same | done | done |
| P12 | A box to its lines; an event to every line that writes it, comments left out | `rangesOf`, `showLines` | A | same | done, five boxes | the same lines |
| P13 | The caret to its box; the processor wins over an implied read model | `nodeAtCaret`, `closer` | A | same | done, six places | the same boxes and lines |
| P14 | The selection survives a redraw; the caret wins while typing | `restoreSelection` | A | same | done | done |
| P15 | Show loose ends, kept in this browser | `SHOW_UNUSED_KEY` | A | same, under productline's own key | 26 boxes, then 27 | 26 boxes, then 27 |
| P16 | Light board, kept in this browser | `app.js` `THEME_KEY` | A | same, called "Light drawing", under productline's own key | done, kept after a reload | done, kept after a reload |
| P17 | Download the diagram as SVG, named after it | `#pg-svg` | A | same | `event-model.svg` | the same file, byte for byte |
| P18 | The starter model on a first visit | `START`, `app.js` | A | same | done | the same boxes |
| P19 | Editor, Split and Board, Alt+1 to Alt+3, kept for the session | `app.js` `LAYOUTS` | A | different on purpose: one Hide text button and the edge, and no Alt+1 to Alt+3 (D6) | in the code | one button |
| P20 | The split handle, 20% to 70%, arrows, Shift with arrows for bigger steps, Home, End, double click | `app.js` `setSplit` | A | same, starting at the mock's 38% and not 41% | in the code | done |
| P21 | A narrow window shows only the text at first | `app.js` `paintLayout` | A | different: the drawing is above the text, at under half the height (M04) | in the code | done |
| P22 | A diagram file that does not load is said, with no loop; an edit does not retry it | `loadDiagrams` | A | different: one chunk for everything, and a "Try again" button | in the code | done |
| P23 | "Parsed and drawn in your browser." | `drawBoard` | A | same once the drawing is up | done | the same words |
| P24 | Links between diagrams, with the target selected or flashed | `goTo`, `drawBoard` | B | same, except the browser's back button, which needs the view in the address (slice 3); here Enter on a link follows it, and in eventline it selects the box | five links by pointer, in three diagrams | the same five targets, and by Enter too |
| P25 | Unsafe addresses lose their link; web addresses open in a new tab | `safeHref` | A | same | a web address opens in a new tab; a script's address leaves a badge that does nothing | the same address and tab; a script's address leaves no badge |
| P26 | Four profiles | `.pg__check` | C | same | four models in each | the same summary, list, marks and badges |
| P27 | Findings worst first, eight and then all, with category, line and why | `paintIssueList` | C | same, and each says how to fix it (FR-053); all, once asked for, stays while you type | done | the same findings in the same order |
| P28 | A mark for each line, the worst severity's glyph | `paintMarks` | C | same | done | the same |
| P29 | A badge for each box with errors or warnings | `paintBadges` | C | same; the number is in the box's name too, and its messages show on hover | done | the same boxes and numbers |
| P30 | From a finding to its lines and box | `focusIssue` | C | same, and its context opens when another is drawn; one in no context is marked in the text only, with a line that says so | each finding of three models | the same boxes |
| P33 | Nothing shows what a box records or refuses in words | | B | different: the folding panel (M37, M38) | not there | done |
| P31 | The address holds the diagram, box, links and profile | `app.js` `addressHash` | | later: slice 3 | | |
| P32 | No context list | | B | different: M26 to M33 | not there | done |

## 3. Where slice 1 differs from the latest mocks

| # | Slice 1 today | Latest mock | What happens |
|---|---|---|---|
| S1 | The editor is a 48rem column in the middle, 20rem high, resized by its corner | The text fills the left of the window | PR A |
| S2 | Nothing marks the lines of what is selected | Marked, with a bar at the edge | PR A |
| S3 | No way to hide the text | "Hide DSL" | PR A |
| S4 | archline's paper colours | Navy, with yellow events; Architecture's drawing on paper | PR D, with a light mode beside it that the mock does not have (spec D14) |
| S5 | The project's name is in the header's menu | A large heading, with `billing.dsl` and `billing.arch` beside it | Kept: the app's navigation stays (spec D12); `.arch` beside `.dsl` is wanted (M08) |
| S6 | eventline's highlighter | Marks only names the model has | Kept: spec 074 FR-021 is parity with eventline |
| S9 | A project with Architecture opens on Architecture | Opens on Model | PR A (M36) |
| S10 | Switching between Model and Architecture is not possible; the text is in archline's drawer | Sides to press | PR A (M35) |
| S7 | "Hide Architecture" is under the text | "Hide from project" is on the side itself | Kept until the sides' own spec (M46) |
| S8 | A status line with counts, Format, completion, projects menu, saved state, undo | None | Kept: the mock says it has none of them |
