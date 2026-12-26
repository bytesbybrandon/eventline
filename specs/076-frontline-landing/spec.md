# Feature Specification: frontline's landing page

**Feature Directory**: `specs/076-frontline-landing`

**Created**: 2026-12-25

**Status**: Approved by the team lead on 2026-12-25 with [plan.md](./plan.md), after four corrections

**Input**: The owner asked for frontline's landing page and docs page, built from their mocks, on 2026-12-25.
This spec is the landing page, the first of two pull requests; the docs page is the second and gets its own spec.

## Summary

frontline's address, `/productline/frontline/`, opens a landing page, and the app that is there today moves to `/productline/frontline/app/`.
The page is the real version of the mock's landing page, in React, in the app's frontline build.
Red film covers what frontline's engine finds missing in a real model that ships in the repository.
When the visitor writes the missing refusal message, the page writes it into the model text and runs the engine again, and the film comes off because the engine no longer reports the gap.
The visitor's edited model opens in the app.

## What exists today

Verified on `origin/main` at `687c08a`.

- frontline's build has one route, `/`, which is the app (`src/pages/Frontline.tsx`, spec 075).
  It loads 178.64 kB of compressed JavaScript.
- `runFrontline(text)` in `src/lib/frontline.ts` is the one adapter over the engine; `src/components/frontline/Screen.tsx` draws an engine screen at the wireframe level.
- The front extension (`products/frontline/src/front.js`) states a refusal's words as `@front.message(CODE="text", ...)` on the command, and an empty list's words as `@front.empty("text")` on the read model.
  A person reaches an element through `@trigger(type=ui, name="...", part="...")`.
- The engine has five coverage checks: `unoffered-command`, `unshown-read-model`, `unmessaged-refusal`, `list-without-empty` and `stale-front-fact`.
- The design is `specs/068-frontline/mocks/` on `origin/chore/dev-all-products` at `243b26f`, read-only: `index.html`, `landing.css`, `landing.js` and `peel.js`.
  Its data is written by hand and its model is not parsed.

## User Scenarios & Testing

### User Story 1: See what a model forgot (Priority: P1)

A visitor lands on a screen under red film, peels it back by scrolling or by pressing, and sees a real screen with one refusal nobody wrote words for.

**Independent Test**: Open the page, press "Peel it back", and read the line number, the code and the red mark, which match `frontline-axi check` on the same file.

**Acceptance Scenarios**:

1. **Given** the page has loaded, **Then** the headline sits on film with the model's `ToolPage` faintly behind it, and one corner is loose.
2. **Given** a wide screen, **When** the visitor scrolls, **Then** the film peels in step with the scroll, and scrolling back lays it down again.
3. **Given** a small screen without reduced motion, **When** the visitor scrolls a little or presses the button, **Then** the film comes off once, and the page never holds the scroll.
4. **Given** reduced motion, at any size, **When** the visitor scrolls, **Then** no film moves; **When** they press the button, **Then** the film is gone at once.

### User Story 2: Write the message, and the engine clears the gap (Priority: P1)

The visitor types what the screen should say, and the red mark goes.

**Independent Test**: Type a message with quotes, a backslash and brackets; the screen shows the same words, the count drops by one, and what it wrote in the model is shown under the box with the line the engine read it on.

**Acceptance Scenarios**:

1. **Given** the gap is open, **When** the visitor types, **Then** the page writes `LOAN_LIMIT="..."` into the command's `@front.message(...)`, runs the engine, and shows the message the engine returns.
2. **Given** a message, **When** the visitor deletes it, **Then** the gap is open again and the red mark is back.
3. **Given** the visitor presses "Write one for me", or scrolls on without typing, **Then** the example message is typed in, and the same path runs.
4. **Given** the engine still reports a gap after an answer, **Then** its film stays on.

### User Story 3: Clear the other gaps (Priority: P1)

Four more gaps, one of each other check, are sheets of film on a wall.
Scrolling pulls them off one by one, and pressing one pulls it off at once.

**Independent Test**: Press each sheet with the keyboard; each shows the line that closes it and the screen part the engine then draws, and the count reaches 0.

### User Story 4: Carry on in the app (Priority: P1)

The visitor presses "Open the app" and finds their own model there, with their words in it.

**Independent Test**: Write a message, open the app, and find the message in the model text and on the screen; reload, and it is still there.

**Acceptance Scenarios**:

1. **Given** answers on the page, **When** the visitor opens the app from it, **Then** the app shows `tool-library.dsl` as the landing page left it, and its count matches the page's.
2. **Given** no answers, **Then** the app opens the model as it ships.
3. **Given** a message, **When** the visitor presses "Open this screen in the app", **Then** the app opens `ToolPage` itself in its `LOAN_LIMIT` state, with their message on it.
4. **Given** the browser refuses session storage, **Then** the app opens the model as it ships, and nothing fails.

### Edge Cases

- A line break in the message becomes a space, because an annotation is one line.
- A message of spaces only is no message.
- Text that looks like notation (`)`, `//`, `/*`, `--[`, `"`, `\`, `$&`) is stored and shown as typed.
- An answer that does not parse leaves the last good result on screen and the gap red.
- Without JavaScript the page is empty, as every route of the app is today.
- A path below the frontline address that is not a route shows the not-found page.

## Requirements

### Functional Requirements

**Addresses**

- **FR-001**: `/` MUST show the landing page and `/app` MUST show today's app, unchanged except for FR-016 and FR-017.
  `FRONTLINE_ROUTES` lists both, so the build writes an `index.html` for each and a direct load or a reload returns 200.
- **FR-002**: The app page MUST load with `lazy()`, as archline's workspace does, so the landing page does not carry it.
- **FR-003**: Links that mean the app MUST point to `/app/`: the landing page's buttons, the READMEs and the end-to-end tests.
  The products page keeps its link to `frontline/`, which is now the front door.
- **FR-004**: Old app links with a query (`/productline/frontline/?model=...`) MUST NOT be forwarded; the address is one day old and there are no other users.

**The model and its gaps**

- **FR-005**: The page MUST use `src/examples/frontline/tool-library.dsl`, a new example that leaves exactly one gap for each of the five checks.
  A test MUST run the real engine on the file and pin the five findings by check, name and line, with 0 other gaps, errors and warnings.
  It then applies the five example answers and pins 0 coverage findings, 0 other gaps and no gap on any screen, so the page cannot drift from the engine.
- **FR-006**: The gaps, their number, their lines, the element names, the size of the model and the screens on the page MUST come from `runFrontline`'s result.
  No count and no line number is typed into the page's text.
- **FR-007**: A gap's film MUST come off only when the engine's latest result no longer reports that gap, matched by rule and name.
  No component decides that a gap is closed.

- **FR-023**: The page MUST say plainly that the tool library is an example model written for this page, and link to the model's text in the repository.

**What an answer does**

- **FR-008**: The decisions MUST be pure functions in `src/lib/frontline-gaps.ts`, with no React, no DOM and no storage: which gaps are open, what words describe each, and `answered(text, result, answers)`, which returns the model text with the answers in it.
- **FR-009**: `answered` MUST find each place from the engine's own lines (`messageLine`, `line`, `endLine`), and write only these forms:

  | Check | Change to the text |
  |---|---|
  | `unmessaged-refusal` | add `CODE="text"` to the command's `@front.message(...)`, or a new `@front.message(CODE="text")` line under the command's first line |
  | `list-without-empty` | a new `@front.empty("text")` line after the read model |
  | `unoffered-command` | a new `@trigger(type=ui, ...)` line under the command's first line |
  | `unshown-read-model` | a new `@trigger(type=ui, ...)` line after the read model |
  | `stale-front-fact` | take the leftover `CODE="text"` out of `@front.message(...)` |

- **FR-010**: `answered` MUST always start from the model as it ships, so taking an answer back restores the text byte for byte.
- **FR-011**: A test MUST put awkward text through the engine and get the same words back: quotes, a trailing backslash, brackets, comment marks, an arrow, `$&`, `$1`, non-Latin letters and an emoji.

**The page**

- **FR-012**: The page MUST match the mock's layout, type, colours and film, as the map below says, with the exceptions it lists.
- **FR-013**: The film's geometry (the fold, the part still stuck, the part turned over) and how far scrolling has pulled each sheet MUST be pure functions in `src/lib/frontline-film.ts`; a hook moves them each frame and sets custom properties on the element.
- **FR-014**: With reduced motion, nothing MUST move by scrolling: film comes off only by pressing, at once.
  On a screen under 60rem wide or 42rem high the stage and the wall MUST NOT be sticky.
  The page MUST NOT cancel or move a wheel, touch or key scroll.
- **FR-015**: Every action MUST work with the keyboard: a skip link, buttons for each sheet, focus that follows what a press revealed, and a polite status message with the number of gaps left.
  Drawn screens under film are `inert`.
- **FR-016**: The app MUST list `tool-library.dsl` as a fourth example, after today's three, with `billing.dsl` still first.
- **FR-017**: The landing page MUST keep the edited text in `sessionStorage` through a hook, and the app MUST open `tool-library` with that text when there is one.
  Opening the landing page again starts from the model as it ships.
- **FR-018**: frontline's build MUST replace archline's meta description in `index.html` with its own, as it replaces the title.
- **FR-024**: productline's build MUST publish `<title>productline</title>`, set where `vite.config.ts` sets frontline's title; today its HTML says `archline` until the app's code runs.
  A test in `e2e-productline/` MUST read the served HTML, before any script, and find that title.
- **FR-025**: Each build MUST link and publish only its own product's icon: archline's stays as it is, and frontline's and productline's are the marks of their design mocks.
  Each e2e suite MUST load the linked icon and find that product's mark.

**Checks**

- **FR-019**: The landing page is a public page, so `/` MUST be held to 200 kB and `/app` to 285 kB in `scripts/check-route-weights.mjs`.
- **FR-020**: A key in the message box MUST show on the drawn screen within 100 ms, with no pause, checked by a Playwright test with `pl:` marks, and listed in the app's `PERFORMANCE-STANDARDS.md`.
- **FR-021**: The new files MUST be listed as frontline's only in `vite.config.ts` and `scripts/app-suites.js`, archline's build MUST stay byte for byte the same, and productline's MUST change only in the title of FR-024 and the icon of FR-025.
- **FR-022**: The e2e suite `e2e-frontline/` MUST cover the four stories, reduced motion, a phone width with no sideways scroll, a direct load and a reload of each address, and "Open this screen in the app" landing on `ToolPage`, and axe on the page before and after the gaps are closed.

### Mock to page map

| Mock section | Verdict | What the page does, and why |
|---|---|---|
| Header: mark, Docs, eventline, archline, Open the app | Changed | The same bar. "Docs" opens frontline's README until the docs page exists (the next pull request). |
| Hero: headline on film over a screen, loose corner, "Peel it back" | Changed | The same film and motion. The screen is `ToolPage` drawn by the engine's data at the wireframe level, because nothing gives frontline a full design. |
| The stage that stays put while the film peels, from 36rem of window height | Changed | From 42rem, because a shorter window cuts off the button under the message box. Below that the page scrolls as it does on a small screen. |
| The question: line, heading, message box, "Write one for me", "Open this screen in the app" | Built | The line and code come from the engine. |
| (none) | Added | What the page wrote in the model, and on which line, is shown under the box, so the visitor sees that the answer is in the model. |
| Scrolling past without typing fills the example | Built | Not with reduced motion, as in the mock. |
| The scrap of film that peels off when the message is written | Built | It peels when the engine clears the gap. |
| The wall: "It caught four more", four sheets | Changed | The same wall. The count and the size of the model are counted. The words are rewritten to say what each check finds. |
| Wall sheet: the stale fact | Changed | The mock shows a renamed button. The engine's check finds a message for a refusal code the model no longer has, so the sheet says that. |
| Under each sheet: the fix and the finished part | Changed | The fix is the line written into the model. The part is the engine's part, drawn at the wireframe level, with gray bars for data. |
| Wireframe and full design slider with `tokens.json` | Left out | The engine reads no design tokens and draws no full design. |
| "Nothing left out." with one strip per open gap | Built | |
| "Peel off the rest", "Open the app", the sentence with the number left | Built | |
| Facts: Made for, Also does, Leaves alone | Changed | "Plays a flow as a clickable prototype" goes, because nothing plays a flow. |
| The floating "N gaps left" button | Built | |
| Footer: "This is a design mock, and the sample data is invented" | Changed | The footer keeps the links. It says instead that the tool library is an example model written for this page, and links to its text. |
| `noindex` | Left out | The page is public. |

### Gaps in the engine that the mock shows

These stay out until something can feed them.

1. The full design level, the brand from `tokens.json` and the slider between the two levels.
2. Playing a flow as a prototype.
3. Example rows and values: a model holds none, so screens show gray bars.
4. Labels written for people, such as "Reserve tool" for `reserveTool`.
5. A check for a button whose command was renamed; the engine only checks messages for codes.

## Success Criteria

- **SC-001**: Every number and line on the page equals what `frontline-axi check` prints for the same text.
- **SC-002**: `/` loads at most 200 kB of compressed JavaScript; the prototype, without the page's own code, is 175.03 kB with the engine in it.
- **SC-003**: From a key in the message box to the drawn screen takes under 100 ms.
- **SC-004**: axe finds no violation at desktop and phone width, before and after the gaps are closed.
- **SC-005**: archline's built files do not change, and productline's change only in the `<title>` of its `index.html` and in its icon.

## Clarifications

- **Q1** (2026-12-25): which model the page uses.
  Answer, decided by the team lead: the new tool library example with one gap per check, on the conditions of FR-005, FR-006, FR-016 and FR-023.
- **Added by the team lead** (2026-12-25): productline's published title, FR-024.
- **Added by the team lead** (2026-12-25): frontline's and productline's own icons, FR-025.
