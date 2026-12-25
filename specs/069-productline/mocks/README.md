# productline mocks

Working mocks for the [productline brief](../brief.md): a home page, the app and one docs page.
Run `npm run dev` at the root and open the productline mock address it prints.
The mocks are not part of the published site.

## The idea

Each aspect keeps the look of the tool it came from, and productline is the plain frame around them.

| Part | Look | Taken from |
|---|---|---|
| Frame | Ink on white, Archivo, no color of its own | New |
| Model | Night navy, bright events, Bricolage Grotesque | eventline |
| Architecture | Ink on paper in the app, white on blueprint blue in the room | archline |
| Screens | Gray paste-up board, red for what nothing covers | frontline |

Three things hold them together:

1. **One selection:** selecting a name highlights its lines in the model, and marks its block and its place on each wall.
2. **One event color:** an event is `#ffd400` in every aspect that draws one.
3. **One code font:** names are in IBM Plex Mono everywhere except eventline's own board, which sets its own font.

The mark is the same idea, drawn as one line through three stops.

## The home page

The page is one room with one object in it.
Each block has a front, a side and a top, and each wall shows the drawing you get from facing it.

| Stand | You see | Across and down |
|---|---|---|
| In front | Model | Time and tier |
| To the side | Architecture | Where it runs and tier |
| Above | Screens | Time and where it runs |

- Nothing moves between the views; only the camera does, and it has no perspective, so the blocks cover their own drawing exactly.
- Scrolling moves between six stops, the buttons go straight to one, and dragging turns the room until you let go.
- The camera speeds up and settles like a spring that never overshoots, at the same pace on any screen, and can be sent elsewhere mid-turn.
- With reduced motion on, the camera cuts from stop to stop.
- `room.js` and `room.css` hold the blocks and walls, `camera.js` turns them, and `home.js` holds the stops and the first sentence.
- The last section turns a sentence into a model and opens it in the app through eventline's `#play=` link.

## The docs page

The same room stays beside the text and shows what each section is about.
On a phone it is a band above the text.

| Section | The room |
|---|---|
| Add or hide a part | Two sides go blank until the reader adds them |
| When the model changes | Close on Architecture, where the example's rename and cache show |
| Rename without losing a choice | The new name, with its cache still there |
| Siblings | One block, with a line to each side |
| Checks that need both | One block, with a cache on its side and no warning on its top |

`docs.js` holds where the room stands for each section.

## The app

The text is on the left, and what is on the right is built from it as you type.
It opens on the full drawing of the model, and **Room** switches to the blocks.
The drawing fades while the room faces its wall, and then the room turns; going back does the reverse.
Under that, the selected block is unfolded into its three sides, which are also how you change side and add or hide a part.

- Drag the edge of the text to resize it, or focus it and use the arrow keys; double-clicking resets it.
- **Hide DSL**, beside the file name, gives the whole width to the drawing, and **Show DSL** brings the text back at the same width, on the lines of what is selected.
- **Fit** shows all of the Model drawing at once, and pressing it again goes back to full size.
- A page in Screens stays in the middle at a normal page width, however wide the window is.
- **billing.arch**, beside `billing.dsl`, is archline's Arch tab: the architecture as text, with its problems under it.
  The drawing follows as you type, so there is no Apply; with an error in the text, it keeps its last good version and says so.
- **Add a line** lists archline's statements, written with the names of this model, and pressing one puts it in the text.
- That text is the only record of the choices: the controls and the cache button write lines in it, and typing a line sets them.
- Selecting a name marks its lines in the `.arch` text too, and clicking a name there selects it everywhere.
- Hiding Architecture takes its text away with it, and adding it again brings both back.
- Architecture has archline's own controls: communication, persistence, topology, and **Animate** for the traffic.
- Screens has frontline's: all screens at once, wireframe or full design, identity, phone width, and every state a screen can be in.
- Only what people do gets a suggested screen; a worker's or a service's command is on one only when its `@trigger` names it.
- The three sides start folded down to their headings, and a heading then says how many warnings it is hiding; the arrow beside them opens and folds them.

### Large models

A model of hundreds of commands is drawn one context at a time, on all three sides and in the room.
**Large model** opens an example with 20 contexts and 240 commands, which `app/large.js` writes.

- A model with several contexts and more than 60 names opens on an overview: every context, what is in it, and whose events it uses.
- The **Context** list goes to one context, back to the overview, or to everything in one drawing.
- **Find a name** selects it wherever it is, and so does clicking it in the text; the drawing then goes to its context.
- The contexts whose events this one uses, and the ones that use its events, are beside the list.
- The text, the names and the `.arch` choices always cover the whole model; only the drawing is narrowed.
- An event from another context is drawn, but not what records it.
- Architecture keeps the parts that stand for a name of the context, and the parts without names that are joined to them.
- While you type, only the lines that changed are written again, and the room waits until it is in sight.
- `app/areas.js` works out the contexts and draws the overview.

`app/layout.js` finds a place for every block with three rules:

1. **Front:** blocks on one tier never share a place in time, and what follows an event stands to its right.
2. **Side:** blocks on one tier never share a slot, so none hides behind another.
3. **Above:** each screen has its own run of slots, so no two screens overlap.

- A block that is still in the model glides to its new place, and one whose name was retyped stays the same block.
- A large model starts zoomed in on the selected block, so its names stay readable.
- **Full drawing** is the working drawing of one side, which holds more than a block can.
- `app/archdoc.js` keeps archline's document, with its engine and layout loaded from the archline address on the same port, and `app/arch.js` draws it with archline's theme.
- Pressing any part of a drawing lights its lines in the text, with eventline's rules: all of a definition, the lines where an actor acts, and every line that writes an event.
- A part of the Architecture drawing can stand for several names: their lines are all lit, one of them more strongly, and pressing it again goes on to the next.
- `app/pan.js` lets you drag that drawing from anywhere, and zoom it with the wheel, a pinch or the buttons; **Fit** shows all of it.
- `app/live.js` draws the blocks and walls, with the helpers in `room.js`.

## What is real and what is not

- The blocks on the home page and in the docs are placed by hand for `billing.dsl`; in the app they are placed by rules, which have not been tried on a large model.
- In the app, the model is parsed, and its full drawing made, by eventline's own browser bundle.
- Architecture in the full drawing is archline's own; its Load, Services and Data tabs, moving parts, the timeline and the metrics are left out, but every line those tabs write can be typed in `billing.arch`.
- Architecture in the room is a simpler drawing made for the blocks, not archline's, and always shows the default style.
- Frontline's coverage list, its fixes and playing a flow are left out; a state with no message written for it says so in red.
- Screens are drawn by the renderer in the [frontline mocks](../../068-frontline/mocks/README.md), from the parsed model.
- A model without contexts can't be split, so a large one still opens as one drawing.
- **Everything** on a large model is hard to read, and the room with everything in it has not been tried.
- One context of the large example is still about 5,450 px wide at full size, and the Model drawing has only scrolling and **Fit**, no zoom.
- On a phone, the **Large model** button and the neighboring contexts are left out.
- On the large example, one run in the preview on 2026-12-25 took 29 ms to open a context, 26 ms to select a name, 34 ms for a keystroke, 59 ms to follow it after the pause, and 211 ms to draw everything.
  That is scripts and layout, without painting.
- The rows on the screens are invented.
- Nothing is saved, and there is no project list, sharing or undo.
- The docs page describes the planned product, so parts of it are not in the app mock; its one live example uses the same parser and drawing as the app.

## Try this in the app

1. Rename `refundInvoice` in the text and watch the drawing follow, then do it again in the room.
2. Delete a closing bracket: the drawing keeps its last good version and says it is behind.
3. Select `OverdueInvoices`, open the three sides with their arrow, cache it, then rename it in the text: the choice is kept and flagged.
4. With that cache in place, add Screens and select the read model: a check appears that needs both aspects.
5. Open `billing.arch`, change `monolith` to `microservices` and watch the drawing and its controls follow, then press **Monolith** and watch the text change back.
6. Add `zones 3` from **Add a line**, then misspell it: the drawing stays, and the line is marked with the reason.
7. Press **Large model**, open Orders, look at its Architecture, then find `addShipment` and watch the drawing go to Shipping.

## Questions it raises

1. Is it clear that the blue wall in the room and archline's paper drawing are the same architecture?
2. Is one context at a time enough for a large model, or do people need to see two side by side?
3. Red marks a gap in Screens, and is also that aspect's color in the mark; is that one meaning too many?
4. Should productline have its own docs that link to eventline's, or one docs site for everything?
