# Feature Specification: the full design and token files in frontline's app

**Branch**: `feat/frontline-design-view` | **Created**: 2026-12-26 | **Status**: Draft, for review with [plan.md](./plan.md)

**Input**: The owner wants everything the mocks show, and token files that people can open, keep and remove in frontline's app.
The team lead put the full design and the token files together in one pull request, because a tokens file has nothing to style in a wireframe.
This is pull request B of [spec 082](../082-frontline-models/spec.md) (FR-017, FR-018) with the design half of the app's side of [spec 080](../080-frontline-flow-design/spec.md).

## The idea

One switch turns every screen on the page from the wireframe into the full design, and back.
It is the same screen, the same state, the same size and the same place, so a person can compare the two.
A tokens file belongs to a model, as the text does: it is opened, kept, downloaded and removed with it.
The tokens style the drawn screens only, never the app around them.

## User Scenarios & Testing

### User Story 1 - See the full design (Priority: P1)

**Independent Test**: open ToolPage in a refusal state, press Full design, and see the same screen and state as people would see it.

1. **Given** any screen, state and size, **When** the visitor presses Full design, **Then** the same screen, state and size are drawn by the engine's full design, and the address says so.
2. **Given** the full design, **When** they press a link in a drawn screen's menu, **Then** that screen opens in the app, and its button says what it would record, as in the wireframe.
3. **Given** a line in the model, **When** the caret is on it, **Then** its part is lit in the full design too, and pointing at a part lights its lines.
4. **Given** the full design, **When** they open the last tab, **Then** it holds the engine's whole design page, with its flows to click through.

### User Story 2 - Bring your own look (Priority: P1)

**Independent Test**: drop a `tokens.json` on the page, reload, and find the design in its colours.

1. **Given** an open model, **When** a `.json` file is opened or dropped, **Then** the page changes to the full design in that look, and the file is kept with the model.
2. **Given** a file with wrong values, **When** it is opened, **Then** nothing changes, and every wrong token is named with what to write instead.
3. **Given** a model with tokens, **When** they pick Plain theme, **Then** the design is drawn plain and the file is still kept; Remove takes it away, with Undo.
4. **Given** no tokens file, **When** the design is shown, **Then** the page says that this is frontline's plain theme, and offers a starter file to download.
5. **Given** an example as it ships, **When** tokens are opened on it, **Then** it becomes a copy, as for any other change.

### Edge Cases

- **Two tabs:** the other tab takes the new tokens at once. When both change them in the same instant the later file stays; the person still has both files on disk.
- **Storage full or blocked:** the design is drawn, and the page says that the tokens file is not kept.
- **A dark or loud brand:** the app around the screens looks the same as before.
- **A text that does not parse, or is over 400 kB:** the last drawn screens stay, faded, in either level.
- **A model and a tokens file dropped together:** the model opens and the tokens belong to it.
- **Several tokens files:** none is taken, and the page says to drop one.

## Requirements

- **FR-001**: The top bar MUST have the mock's switch between Wireframe and Full design. The address MUST keep it as `level=design`, and leave it out for the wireframe.
- **FR-002**: In the full design, the board, one open screen and full screen MUST draw what the engine's `drawScreen` returns, at the same sizes and in the same states as the wireframe.
- **FR-003**: A drawn screen's links MUST open that screen in the app, and its buttons MUST say what they would record.
- **FR-004**: The light between a line and its part, and the scroll to what a state changed, MUST work in both levels.
- **FR-005**: The last tab MUST be named Design page in the full design, and hold the engine's `drawPage` in a frame that runs no script.
- **FR-006**: In the full design the top bar MUST have the mock's Identity choice: the tokens file, when there is one, or the plain theme.
- **FR-007**: A tokens file MUST open by a button and by a drop anywhere on the page, and be read only by the engine's `readTokens`. A file over 400 kB or not text MUST be refused with the reason.
- **FR-008**: Each problem in a file MUST be shown by its token's name and the engine's message, and a refused file MUST change nothing.
- **FR-009**: The page MUST say how many of the 29 names the file sets, which names it does not know, that a font shows only where it is installed, and each colour the contrast rule changed.
- **FR-010**: Tokens MUST be kept under frontline's own keys with their model, come back with it when a Delete is undone, and be downloadable as they were given. Remove MUST offer Undo.
- **FR-011**: Tokens on an example MUST make a copy, and that copy MUST be kept for as long as it has tokens, even when its text is the example's again. This narrows spec 082's FR-007.
- **FR-012**: The two mock models MUST come with the mock's own tokens files, billing's and the tool library's.
- **FR-013**: No token MAY reach anything outside a drawn screen.
- **FR-014**: The address MUST name the open model after any move in the browser's history, so that a reload opens the text that was shown.
- **FR-015**: Each control MUST work by keyboard, and axe MUST report no serious or critical finding in the full design, plain and with each of the two mock files.
- **FR-016**: `/app` MUST stay under 285 kB, the other pages under 200 kB, and archline's and productline's builds MUST be byte for byte the same as `main`'s.

## Measured first

1. **The mock's two tokens files read with no problem**: 18 names each, no unknown names, no colour changed by the contrast rule.
2. **The full design adds about 18 kB** of compressed code; `/app` is 216 kB today.
3. **A paste of many short lines is slow in the browser's own text box, not in ours.** 52,000 lines (988 kB) took 14.7 s in the app and 14.6 s in a bare text box on an empty page. Without our line numbers and marks it took 13.8 s. At 20,500 lines (390 kB) it was 3.0 s and 2.1 s.

## Not in this pull request

- Playing a flow in the app, the layouts and "N of M checks pass": the next ones, as ordered.
- The landing page's slider between wireframe, plain design and tokens. It is in the mock, so it is still wanted; the page has 15 kB left under its ceiling, so it gets a pull request of its own.
- `DESIGN.md` shown as text beside the screens. The contract names it, and no mock shows it.
- Editing tokens on the page.

## Open questions

1. **Should a paste of very many lines be taken out of the text box?** Recommended: no. Nothing of ours makes it slow, and the only cure is a text that can't be edited on the page. The text is kept, and 20,000 lines is far beyond any model we have.
2. **Should `DESIGN.md` come in this pull request?** Recommended: no, a later one, since the owner has not seen a drawing of it.
