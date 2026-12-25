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
| Architecture | Blueprint on the home page, ink on paper in the app | archline |
| Screens | Gray paste-up board, red for what nothing covers | frontline |

Three things hold them together:

1. **One line:** selecting a name underlines it in the model, and the same line runs to it in the next view.
2. **One event color:** an event is `#ffd400` in every aspect that draws one.
3. **One code font:** names are in IBM Plex Mono everywhere except eventline's own board, which sets its own font.

The mark is the same idea: one line through three stops.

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

## What is real and what is not

- The blocks on the home page are placed by hand for `billing.dsl`; laying out any model this way is not solved.
- In the app, the model is parsed, and its board drawn, by eventline's own browser bundle.
- Architecture is worked out by a few rules in `shared.js`, not by archline's engine.
- Screens are drawn by the renderer in the [frontline mocks](../../068-frontline/mocks/README.md), from the parsed model.
- The rows on the screens are invented.
- Nothing is saved, and there is no project list, sharing or undo.
- The docs page describes the planned product, so parts of it are not in the app mock; its one live example uses the same parser and drawing as the app.

## Try this in the app

1. Rename `refundInvoice` in the text and watch the other view follow.
2. Delete a closing bracket: the view keeps its last good version and says it is behind.
3. Select `OverdueInvoices`, cache it, then rename it in the text: the choice is kept and flagged.
4. With that cache in place, add Screens and select the read model: a check appears that needs both aspects.

## Questions it raises

1. Should Architecture be blueprint blue in the app too, or stay on paper for long sessions?
2. Is the model beside one other view enough, or do people want all three at once on a wide screen?
3. Red marks a gap in Screens, and is also that aspect's color in the mark; is that one meaning too many?
4. Should productline have its own docs that link to eventline's, or one docs site for everything?
