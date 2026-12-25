# Brief: frontline

Status: draft for owner review, 2026-12-24.
Points marked (decided) are the owner's; everything else is a proposal.

frontline is the engine behind the Screens aspect of [productline](../069-productline/brief.md), not an app of its own.
The mocks were made before that and show it as a separate app with its own landing page.

## Problem

An eventline model already says what people can do, what they can see and how a request can be refused.
Nothing turns that into screens, so an engineer without a designer starts the UI from a blank page and finds missing states late.

## Target user

Engineers who have an event model but no designer (decided).

## What it does

frontline turns an eventline model into screens and checks that the screens cover the model.
It has two levels of detail over the same screens:

1. **Wireframe:** plain layout with real field names, to settle what is on each screen and how screens connect.
2. **Full design:** the same screens with a visual identity applied, as a clickable prototype (decided).

React code is a possible later output, considered only after the prototype proves useful (decided).

The output is an agreed starting point for the UI, not the finished UI.
Scroll effects, 3D scenes and similar work need choices the model does not hold, so frontline has no language for them.

## What it reads from the model

| In the model | On the screen |
| :--- | :--- |
| `@trigger(type=ui, name, part)` | Which screen, and which part of it |
| Command and its parameters | A form or button, with its inputs |
| Read model and its shape | A list, table or detail view, with its fields |
| `@query(returns=list)` | A list, with an empty state |
| `reject CODE` | An error state that needs a message |
| `@update(async)` | A state for data that has not caught up yet |
| `actor` | Who sees the screen |
| `flow` | The order screens are visited in the prototype |

Commands and read models reached only by an endpoint, CLI, agent or worker get no screen.

## Coverage

This is what sets frontline apart from a drawing tool: it answers "does the UI cover everything the model says?" (decided).
The first checks are:

- A command a person starts that no screen offers.
- A read model meant for people that no screen shows.
- A refusal code with no message on the screen that can cause it.
- A list with no empty state.
- A screen element that names something the model no longer has.

A later step adds checks from archline, only when the project also uses Architecture.
For example, a command with a `timeout` needs a screen that says what happens when it times out.
Screens works from the eventline model alone, and never assumes an architecture choice nobody wrote down.

## Visual identity

frontline imports an identity and never creates one (decided).
It reads `tokens.json` and `DESIGN.md` from whichever design tool exports them, and ships with a plain default theme so it works without either.
Values come from `tokens.json`; `DESIGN.md` is shown as guidance and is not parsed.

## How it fits productline

- It appears as Screens in the productline app, off until a project adds it.
- It is built after the Model and Architecture aspects share one project.
- The engine and CLI would live in `products/frontline/` and share code only through package names.
- It uses `@productline/kernel` and parses models with `eventline-axi` (kernel use decided).
- Its own facts, such as layout choices and refusal messages, go in a namespace (`front` is the working name), as annotations, an extension block or a sidecar file.
- MIT for the engine and CLI, AGPL-3.0-only for the browser app (decided), which is now productline's.
  Note 2026-12-25: the owner changed this license to FSL-1.1-MIT (Functional Source License 1.1, MIT future license); the line above is history.
- Browser first and deterministic, with no hosted storage, sign-in or AI provider in the first version.

## Success

For three real models with a UI, a user can:

1. Open the model and get a wireframe for every named screen without drawing anything.
2. See every coverage gap, with a link to the line in the model.
3. Apply a `tokens.json` and click through one flow from start to finish.
4. Change the model and keep the layout choices that still apply.

## Stop or narrow

Stop if, for those three models, users redraw most of the generated wireframes instead of adjusting them.
If only the coverage checks prove useful, ship those alone.

## Out of scope at first

- Creating or editing a brand or visual identity.
- Freeform drawing.
- React or other production code.
- Real-time collaboration.

## Risks to settle first

1. **Most models name no screens.**
   Of the seven models in `products/eventline/examples/`, only `billing.dsl` has a `type=ui` trigger, and only one.
   frontline needs to suggest a first set of screens, for example one per actor and context, and let the user write them back as `@trigger` lines.
2. **The `tokens.json` format is not agreed.**
   Settle it with a sample export before building the full design level.
3. **The browser app may need more from eventline.**
   A browser-safe export of its host definition and overlays is still open, so check this before app work starts.
4. **The two levels may not both be needed.**
   The wireframe costs nothing extra to make, so people may go straight to the full design.
   One option is to open on the full design, call it Prototype, and keep the wireframe as an optional view of the model's own names.
   When scoring the mocks, note whether anyone switches to the wireframe, and why.

## First step

Take `billing.dsl` and one new UI-heavy model, and write out by hand the screens and coverage gaps frontline should produce.
That tests the mapping above before any code exists.

Must cap: 5 (wireframes, coverage checks, suggested screens, token import, clickable prototype).
