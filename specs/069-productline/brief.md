# Brief: productline

Status: draft for owner review, 2026-12-24.
Points marked (decided) are the owner's; everything else is a proposal.

## Promise

Describe your system once.
See how it behaves, how it runs and what people see.

## Problem

An event model is the building block for both the architecture and the screens, but the tools do not feel that way.
eventline and archline are separate apps, and archline keeps its own copy of the model.
A change made in one has to be carried to the other by hand.
A third app for screens would add a third copy.

## Target user

Engineers who model a system before or while they build it.
Some want only the event model, and the app must stay as simple for them as eventline is today.

## What it is

productline is one app, and each project chooses which aspects it uses (decided).

| Aspect | Question it answers | Engine | On by default |
| :--- | :--- | :--- | :--- |
| Model | What does the system do? | eventline | Always |
| Architecture | How does it run? | archline | No |
| Screens | What do people see? | frontline | No |

- An aspect that is off adds no tab, warning or file.
- Adding an aspect creates its own file beside the model.
- Hiding an aspect keeps its file, so nothing is lost.
- The Model cannot be turned off, because the others are built from it.

## What a project holds

| File | Holds | Written by |
| :--- | :--- | :--- |
| `shop.dsl` | The event model, and the only copy of it | Model |
| `shop.arch` | Architecture choices | Architecture |
| `shop.front` | Layout choices and refusal messages (`front` is a working name) | Screens |

These are eventline's existing sidecar files, so the command-line tools can read an exported project.
Which aspects are on, diagram positions and the timeline are also part of a project, but not part of any of these files.
Undo is kept in memory and not saved.
The [project spec](spec.md) says how all of it is stored.

## What only one app can do

- **One edit, seen everywhere:** every aspect reads the same model.
- **One selection:** selecting `refundInvoice` in one aspect finds it in the others.
- **Checks across aspects:** "`refundInvoice` can time out, but no screen handles it" needs Architecture and Screens together.
  Such a check runs only when every aspect it needs is on.

## Live sync

Every aspect that is on updates as the model changes, with no import, refresh or update button (decided).
The rest of this section is how it would work:

- **While you type:** the other aspects follow after a short pause in typing.
- **While the model does not parse:** they keep the last version that did, and say they are behind.
- **What is kept:** positions, architecture choices and layout choices stay where they still apply.
- **What no longer applies:** a choice that names something the model lost is kept and flagged, never deleted.
- **Side by side:** Model can sit beside another aspect, so the change is visible as it happens.
- **Two windows:** the same project open in two tabs of one browser stays in step.
- **Undo:** a burst of typing is one undo step, not one per update.
- **One direction:** Architecture and Screens never change the model by themselves.
  An action that writes to it, such as accepting a suggested screen, is always the user's.

This is sync between the views of one person's project.
Several people editing one project at once needs a server or a peer connection, and stays out of scope at first.

## Names

- **productline** is the app people open.
- **eventline** stays the name of the language and of the `eventline-axi` command-line tool.
- **archline** and **frontline** stay as package names; the app says Architecture and Screens.

## How it is built

- eventline's app moves to React (decided).
- The productline app grows from archline's React app, which already has the canvas, panels and tests.
- The engines stay separate packages that share code only through package names, so each can still be used alone.
- eventline's parser, diagrams, model storage, autocomplete, editing helpers and practice logic are kept.
  Its app screen, text editor, practice screens and playground are rebuilt, roughly 2,200 lines of JavaScript.
- Browser first and deterministic, with no hosted storage, sign-in or AI provider.
- The engines and command-line tools are MIT, and the app is AGPL-3.0-only, as both apps are today.
  Note 2026-12-25: the owner changed this license to FSL-1.1-MIT (Functional Source License 1.1, MIT future license); the line above is history.

## Order of work

1. **Project:** one model with an optional file for each aspect, saved in the browser.
2. **App:** productline from archline's app, with Architecture reading the shared model.
3. **Model:** eventline's editor as the Model aspect.
   The current eventline app stays up until the new one does everything it does.
4. **Screens:** the [frontline](../068-frontline/brief.md) engine as the Screens aspect.
5. **Addresses:** the old app addresses forward to productline.

Steps 1 to 3 are the first release.

Note 2026-12-25: the owner widened the first release to everything the owner's mocks show, so it now needs step 4 too.
From step 3 on, the order is:

1. The Model's drawing, in the four pull requests of [spec 078](../078-productline-model-diagrams/spec.md): the diagrams beside the text, links and large models, checks, and the mock's look.
2. Share links, files and Export all.
3. Screens, step 4 above.
4. The sides together: the three unfolded sides with their fixes, one selection across them, and `billing.arch` beside `billing.dsl`.
   The parts that concern only Architecture need not wait for Screens.
   Its spec is one design with writing eventline directly in archline, where the architecture follows as you type and the load, service and data choices are kept.
5. The Room: the model as blocks with a wall for each side.

The last two each get a spec of their own.

## Success

For the first release, a user can:

1. Write a model, add Architecture, and see the diagram without pasting or importing anything.
2. Type in the model and watch Architecture follow, with positions and choices kept where they still apply.
3. Use only the Model and never meet an architecture setting or warning.
4. Open the models and the archline document already saved in their browser.
5. Open an old eventline or archline share link.

## Stop or narrow

Test step 2, live sync included, with a plain model text box before rebuilding eventline's editor.
If people with a model do not add Architecture once it takes one click, keep the apps separate, link them, and skip steps 3 to 5.

## Out of scope at first

- Accounts, hosted storage and several people editing one project at once.
- Turning the engines into one package.
- Rebuilding eventline's homepage in React.
- Aspects made by other people.

## Risks to settle first

1. **archline's saved document holds the model.**
   Format 7 has the model's text, the `.arch` text, positions and history in one record.
   The [project spec](spec.md) proposes to leave that format alone and build it in memory from the project.
2. **Undo across aspects.**
   The project spec proposes one undo list for the whole project.
3. **Two playgrounds for a while.**
   eventline's homepage and app share `playground.js`, so the homepage keeps the old one after the app moves.
4. **The browser may need more from eventline.**
   Reading extension files is part of `eventline-axi/node`, and a browser-safe export of the overlays and host definition is still open.
5. **The promise is broader.**
   "One tool for a whole system" is harder to explain than "a notation for event models".
   eventline's homepage stays as the simple way in and leads to productline.
6. **Renames during live sync.**
   archline knows an element by its name unless it has an `@id`, so typing a new name looks like removing one element and adding another.
   Its position and choices would come loose while you type.
   The project spec proposes to flag what a retyped name leaves behind, and to add a rename action in the Model spec.

## Open questions

1. Where does the app live: at `/productline/`, which lists the products today, or at `/productline/app/`?
2. Does undo cover the project or the aspect?
3. Does eventline's practice mode move in the first release, or later?

## First step

Review the [project spec](spec.md): what a project holds, how it is saved and shared, and how existing eventline models and archline documents become projects.
It includes the paper test with one saved eventline model and one saved archline document.
Then build the test under "Stop or narrow".

Must cap: 5 (shared project, optional aspects, Model, Architecture, old work and links still open).
