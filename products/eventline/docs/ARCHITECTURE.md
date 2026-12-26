# Architecture

A short map of the code, for people changing it.

## The pipeline

```text
.dsl text  ->  parser  ->  Model  ->  commands (inspect, validate, deps, triggers, scenarios)
                                  ->  diagram builders  ->  svg | mermaid | dot
```

| Piece | File | Job |
| :--- | :--- | :--- |
| Parser | `lib/parser.js` | A recursive-descent parser. Reads statements in any order and reports the line and what it expected. |
| Model | `lib/model.js` | Holds the statements and, after `finalize()`, an event index: who emits each event, who reads it, which facts nobody emits. |
| Commands | `lib/commands/*.js` | One file per CLI command. They read the model and print. |
| Board | `lib/diagram/board.js` | Builds the Event Modeling board: lanes, columns, slices, boundary brackets. |
| System diagrams | `lib/diagram/system.js` | Builds the context diagram and the context map as one generic graph. |
| Layout | `lib/diagram/layout.js` | Layering shared by the diagrams. Edges that close a loop are set aside, so loops never break placement. |
| Board geometry | `lib/diagram/geometry.js` | Works out where the board's boxes, notes, brackets, arrows and labels go, in pixels. |
| Renderers | `lib/diagram/svg.js`, `export.js` | SVG with no dependencies. Mermaid and DOT from the same graph. |
| Folder models | `lib/folder.js` | Reads a file or a folder of `.dsl` files as one model, with the sidecars of loaded extensions and a source map back to each file. Node only. |
| Node entry | `lib/node.js` | `eventline-axi/node`: exports `load`, so file reading stays out of the pure entry. |
| Parser entry | `lib/parse.js` | `eventline-axi/parser`: exports `parse` only, so a parse-only bundle leaves out the rules and the diagram (#282). |
| Flows | `lib/flows.js` | What each step of a `flow` names, model-wide, and what connects one step to the next; the model, the check, the flow diagram, its links and the playground highlight all read it. |
| Flow checks | `lib/rules/flows.js` | `flow-step` and `flow-gap`. |
| Flow diagram | `lib/diagram/flow.js` | Draws each flow as a row of its steps, with an arrow only where two steps connect. |
| Rules | `lib/rules/` | The validation rules. `core.js` is the language, `profile.js` the Event Modeling and stricter rules, `catalogue.js` says what each rule means. |
| Comments | `lib/comments.js` | Finds the block comments of a model text. The parser reads through them, and the playground and the app editor paint and skip the same ones. |
| Library entry | `lib/index.js`, `lib/diagram/index.js` | The public API: `parse`, `check`, `render`. Nothing in this path touches the file system. |

## One rule

A diagram draws only what the model states.

- A command's `on [...]` fact that nobody emits shows as `(assumed)`, or `(declared)` when the model declares it, in the command's `checks` note, not as a node, unless a policy starts on that event and so gives it a box.
- The board draws an unnamed `automation` processor for a rule with no worker, which the model does not write.
- Under the `workshop`, `eventmodeling` and `slicerm` rule sets the board also draws an implied read model, drawn dashed, because those rule sets teach the to-do read model.
  Under `core` it does not, because the model states no read model, and the event's arrow runs straight into the processor.
- A command that a policy calls but nobody declared is drawn dashed and marked "not modeled".
- A repeat draws an element the model states again where it is used, so arrows run forward in time; it is not a new element and is not counted.
- A board of one context (`--context`) draws an element another context states, dashed and marked with that context, such as `recorded in Catalog`, rather than as assumed or not declared, because the model states it.

If a diagram needs something the model cannot say, change the language, not the diagram.
That is how `in Boundary(key)` came to exist.

## Rules

Every rule is listed once in `lib/rules/catalogue.js`, with its namespace (`eventline`), tier (`core`), profile, severity, category, why and how to fix it.
eventline's four profiles are written there too, as kernel profile definitions (`PROFILE_DEFS`): `includes`, a `severity` map and `demote`.
`lib/rules/profiles.js` turns `profile` or `profiles` into the kernel's resolved profiles with `resolveProfiles`: against the catalogue as a fixed host, cached per list, or against the registry when extensions are loaded.
`check(model, { profile })` or `check(model, { profiles })` runs the core rules, then the rule sets the resolved list turns on, takes each finding's severity from it, and gives each finding its category, namespace, tier, the statement it is about and where that statement ends.
`@accept` rule text is read with the kernel's `acceptRule`, so `rule`, `eventline.rule` and `ns.rule` all work.
`docs/RULES.md` is generated from the catalogue: run `node scripts/build-rules-doc.js` after changing it.
`lib/keywords.js` holds the keywords and the annotation table: what each annotation goes on, its shortest form and its fixed words, which the parser, the rules and completion read.
`lib/explanations.js` holds one sentence for each; run `node scripts/build-words-doc.js` after changing either, and it writes the two tables in `docs/LANGUAGE.md`.
Tests fail if a rule reports an id that is not in the catalogue, if a catalogue example does not behave as it says, or if the page is stale.
The editor shows the findings as marks beside the lines, badges on the boxes and a list; the profile is part of the shared address as `&p=`.

## The board

The event model board has three rows: `ACTOR` (actors, timers and processors; a screen or other trigger names the actor's arrow), `COMMAND · READ MODEL`, and `EVENT`.
Columns come from causality, as in [EVENTLINE-AXI.md](../EVENTLINE-AXI.md#derived-diagrams).
The board graph is internal and is not public API; the library API and the output keys keep the word `views`.

- A policy's worker is a processor in the actor row, with the id `pol:<worker>`, so links to the other diagrams keep working.
- A named policy (`policy NotifyLiker = ...`) is one processor with the id `policy:<Name>`, labelled with its name and listing its workers.
  Every rule hangs off that box, and each result edge carries its rule's guard.
- A policy rule with no worker gets an unnamed processor labelled `automation`, with the id `auto:<policy line>:<rule index>`: one per rule, with the policy's source lines and no links.
- `buildBoard(model, { profile, profiles, extensions })` and `render(..., { profile, profiles, extensions })` take the rule set as `check` does, `core` by default, and throw on an unknown profile.
  The board draws the to-do read model when the resolved list includes `eventline:eventmodeling`, and its cache keys on the resolved list and `showUnused`.
- `buildBoard(model, { showUnused: false })`, which the playground uses while its "Show loose ends" box is off, leaves out the loose ends: each read model that no command or policy reads with `from [...]`, that no `@trigger` reaches and that no live event feeds, and each declared worker no policy runs.
  An event is live when a command can record it, a policy rule records it, or it starts a policy.
  A refusing branch records nothing, and neither does an `always` edge that can never run because every outcome refuses; an `on [...]` check or an `event` declaration alone does not make an event live.
  By default, and in every CLI output, the board draws every element.
- When an event starts a policy and no `from [...]` read model it reads is fed by that event, the board under `core` draws a solid `triggers` arrow from the event to the processor, which sits in the column after the event.
  The arrow carries the rule's guard for an unnamed policy and no label for a named one.
- Under `workshop`, `eventmodeling` and `slicerm` the board instead draws an implied read model with the id `implied:<event>` between the event and the processor.
  There is one per triggering event, shared by every policy that event triggers.
  It takes the source lines of those policies and has no links.
- A policy that starts on `from [...]` has no event and no implied read model.
  Its processor sits right of the latest read model it reads.
- A declared event (`event item-added { ... }`) is drawn only when something uses it.
  When nothing records it and it starts a policy, its box is filled with a dashed outline and has the sub-label `declared` instead of `assumed`.
- A dotted "decides from" arrow runs from each event box a command reads in `on [...]` to the command; the only other edge from an event into the actor row is the solid arrow into a processor that `core` draws in place of an implied read model.
  The command's `checks ...` note keeps only the facts that have no box.
  Command ordering still uses them.
- An arrow that would run from a later column to an earlier one is drawn from or to a repeat instead: the source is repeated just left of a command or read model it feeds, and the target just right of the processor or command that produces it, or under the second command that records an event; a command's own event keeps its short return arrow.
  A repeat has the id `rep:<n>:<original id>`, keeps its original's look, is marked `↻` and `repeat`, leads where its original leads, and is left out of the counts, the slices, the boundary brackets and the Mermaid and DOT exports.
- `boardGeometry(board)` in `lib/diagram/geometry.js` lays the board out, and `renderBoard` only draws what it returns.
  An arrow touches only its two ends: it never passes through another box, a note under a box, or a bracket label.
  It crosses a bracket's outline once when exactly one of its ends is inside the bracket, and otherwise not at all.
  When the outlines leave no route that keeps that rule, the arrow takes the first route that breaks it least.
- Arrows are routed on a grid first and placed in pixels after.
  An arrow leaves its source on the right, runs down the gap after the source's column, along a channel between two rows, and down the gap before its target's column into the target's left side.
  An arrow to the next column on the same row is one straight line, and an arrow to the row below in the same column drops straight down.
  Each run gets its own track, 8 px from its neighbours, and a gap or channel grows to fit its tracks.
- An arrow label sits 6 px above its horizontal run, at the first place along it where it meets no line, box, note, bracket or other label.
  A bracket's label sits above its top edge and slides right past any line it would meet.
  When a label finds no room, the column or gap it needs grows and the layout is worked out again.
- `test/board-crossings.test.js` checks this on the geometry for every example, the guarantee models and the model in issue #102, under every rule set, with loose ends shown and hidden.

## The site

Links between diagrams are in `lib/diagram/links.js`: one place that knows how the six diagrams name the same box, with `@link` annotations overriding what it derives.
`render(..., { links: true })` hands the result to the SVG, Mermaid and DOT writers.

`site/` is eventline's part of the GitHub Pages site, served at `/productline/eventline/`, and is published by `.github/workflows/pages.yml`.
Its example file, its board image and the browser bundle come from the model, so run this after changing an example, the diagram code or anything in `lib/`:

```bash
node scripts/build-site.js
```

The Write one section on the landing page runs `site/eventline.js`, which is `lib/index.js` bundled for the browser, so it uses the same parser, checks and board renderer as the CLI.
The build minifies the bundle with terser, a dev dependency, and `test/site.test.js` fails when the bundle is over its gzip limit in `bundle-limits.json`.
The bundle's rule catalogue leaves out each rule's `why`, `fix` and `example`, which only `docs/RULES.md` and the CLI show, so `window.eventline.RULES` holds every other field (#213); each finding's "why" in the playground links to the rule's section of the docs site.
Every diagram but the board is in a second file, `site/diagrams.js`, which the page loads the first time it opens another tab, turns links on, or checks a model whose `@link` names another diagram (#196).
In `site/eventline.js`, `lib/diagram/system.js`, `lib/diagram/graph.js` and `lib/diagram/export.js` are stubs that throw an Error with code `NOT_LOADED` until that file has loaded, and the page then loads it and draws again.
`site/diagrams.js` takes the modules it shares with the board from `window.eventline.modules`, so nothing is bundled twice; `test/site.test.js` fails when it is over its gzip limit in `bundle-limits.json` or draws anything differently from `lib/`.
The board SVG tags every node and edge with `data-id`, `data-from` and `data-to`, which the page uses to light a box's lineage.
Command, read model and policy nodes also carry `data-lines`, the source lines the parser recorded (`line` to `endLine`), so a click on a box finds its text in the editor and the caret finds its box.
`test/site.test.js` fails when the page's counts, DSL listing, board, bundle or example copies drift from `examples/`.
A model can be shared as `/productline/eventline/#play=<base64url of the text>`; the docs link to the app with the same hash, `/productline/eventline/app/#play=...`.
The link can also name a diagram and a box, `&d=context&n=actor%3Auser`, and turn on links between diagrams, `&links=1`.
The editor's diagram tabs and Links button read and write those parts, and the back button walks the links you followed.

## The app

`site/app/` is a static page for writing and keeping models.
It reuses `site/playground.js`, so it parses, checks and draws exactly as the homepage does.
`index.html` is the page and `app.css` its styles.
`app.js` wires the page together.
`store.js` keeps models in the browser's `localStorage`, and nowhere else.
`session.js` holds the state of the open model, reads the page address and checks imported files.
`editor.js` attaches the completion popup and the editing help to the editor.
`complete.js` suggests completions as you type; an app can pass it the annotations of an extension.
`editing.js` handles indentation, Tab, bracket pairs and bracket matching.
`zip.js` writes the zip a set of models is exported as.
`practice.js` holds the rules of a practice attempt: its timer, pausing, finishing and past attempts.
`practice-ui.js` draws the practice screens and stores each attempt as a model.
`prompts.json` holds the practice prompts and their requirements, and names each one's reference model in `site/examples/`.
The pure modules (`store.js`, `session.js`, `complete.js`, `editing.js`, `zip.js`, `practice.js`) are tested under Node.
Model text never leaves the browser.
The Write one section's "Open in the app" button and the docs' Open in the app links open `app/#play=<base64url of the text>` as a draft.

## The docs site

`docs-site/` at the repository root builds the documentation site at `/productline/eventline/docs/` with Astro Starlight.
The Markdown in `docs/`, `EVENTLINE-AXI.md` and the repository's `CONTRIBUTING.md` stays the source.
`docs-site/scripts/sync-docs.mjs` turns it into Starlight pages when the site builds:
it takes the title from the first heading, turns links between docs into site routes, tags code blocks that hold eventline source so they are highlighted, renders the diagrams derived from `examples/billing.dsl`, and replaces each `<!-- board: NAME -->` line with the event model board of `examples/NAME.dsl`, as the consistency guide does.
A block that parses as a model with a command, read model or policy also gets an Open in the app link.
Nothing it writes is committed.
The build fails on a broken link between pages.
`.github/workflows/pages.yml` runs `scripts/build-pages.js`, which puts the products page at `/productline/`, the landing page and app under `eventline/`, the docs under `eventline/docs/`, archline's app under `archline/` and productline's app under `app/`, and deploys them as one Pages artifact.

To preview locally, run `npm ci && npm run build` in `docs-site/` and `npm run build` in `products/productline/app/`, then `node scripts/build-pages.js <dir>/productline` at the repository root, and serve `<dir>` so the artifact appears at `/productline/`.
A new file in `docs/` needs an entry in `PAGES` in the sync script and in the sidebar in `docs-site/astro.config.mjs`.
`test/docs-site.test.js` fails if either is missing.

## The kernel

`@productline/kernel`, at `packages/kernel` in this repository's workspace, is the contract that lets other tools add their own facts and rules to an event model.
It has no dependencies, imports nothing from eventline, and stays pure: no file system, network or process, so it can run in the browser.
eventline depends on it; an extension depends on the kernel and never on eventline's internals.

| Part | Exports | Job |
| :--- | :--- | :--- |
| ids | `ids` | The id form, the element kinds, element keys, and resolving `#id` and name references, with broken and ambiguous ones reported. |
| extension | `defineExtension`, `createRegistry` | Checks a definition and a set of them, sorts them by `requires`, and checks version ranges (exact, `^` and `~`). |
| overlay | `runCarrier`, `buildOverlay`, `createView`, `runRules` | Runs an extension's parsers, merges their facts into its overlay, and runs its rules on a view that holds only what it may read. |
| diagnostics | `finding`, `TIERS`, `SEVERITIES`, `acceptRule`, `canAccept`, `KernelError`, `createSourceMap` | The finding shape and tiers, `@accept` rule text, and mapping lines back to files. |
| profiles | `resolveProfiles` | Which rules run under a list of profiles, and at what severity. |
| conformance | `@productline/kernel/conformance` | A Node-only test helper every extension runs; it is not reachable from the pure entry. |

The words every later issue uses:

- A namespace is the one id an extension owns, such as `arch`; `eventline` and `kernel` are reserved.
- The element kinds are `command`, `view`, `policy`, `boundary`, `event`, `context`, `actor`, `service` and `worker`.
- An element key is `<kind>:#<id>` when the element has an id, otherwise `<kind>:<name>`; it is not a diagram box id.
- A reference names an element by `#id` or by name; one that matches nothing, or several elements, is an error, never a guess.
- An overlay is plain data an extension produces, keyed by element key, that sits beside the model and never changes it.
- A view is what a rule sees: the model and the overlays of its own namespace and the ones it requires.
- A tier is `invariant` (the model cannot be read; no profile or `@accept` changes it), `core` or `extension`.
- eventline is the host: its namespace reaches the registry only through the host definition, never through `defineExtension`.

The package ships an example extension, `@productline/kernel/example`, which the kernel's tests and eventline's later tests load.
Only `@productline/kernel/id-form`, which the parser reads, `@productline/kernel/nearest`, which suggests the nearest known annotation, `@productline/kernel/profiles`, which composes profiles, and `@productline/kernel/diagnostics`, which reads `@accept` rule text, are in `site/eventline.js`; `scripts/build-site.js` resolves them through the kernel's `exports`.
`test/site.test.js` fails if registry, carrier or overlay code reaches the bundle.

`check(model, { extensions })` loads extensions through `lib/rules/extensions.js`.
That module takes eventline's host definition from `lib/rules/host.js` and adds the package version, builds one element per element of the model as `lib/rules/ids.js` identifies it, and runs every namespaced annotation and extension block of a loaded namespace through the kernel's `runCarrier`.
A block whose parser is missing, returns no list or throws becomes one error at the block's line, so a block never stops `check`.
Its `run()` also merges each loaded namespace's entries, inline annotations in written order, then blocks, then sidecars, into an overlay with the kernel's `buildOverlay`, and returns `overlays` and `factSources` beside the findings; `check()` returns only the findings, and `load()` returns the overlays.
`load(target, { extensions })` in `lib/folder.js` reads the sidecars of the loaded namespaces, builds a source map with the kernel's `createSourceMap()` (origin `model` for the joined `.dsl` text, each sidecar's file name for its own lines), and records both against the model in a `WeakMap` inside `lib/rules/extensions.js`.
For a model with that record, `run()` hands each sidecar to the kernel's `runCarrier`, maps inline and block sources to each file's own numbering, and reports `buildOverlay`'s `fact-twice` findings; a sidecar finding has no joined line and carries `source` instead.
A model from `parse()` has no record, so `check()` reads no sidecar for it, and the bundle and `check()`'s signature stay unchanged.
`load()` and `check()` each run the carriers, so each extension parser runs twice per `validate`.
Known limit: a single-file model is read as written, and `parse()` turns a lone `\r` into a line break that the file's line count does not, so the `source` lines of a model with lone `\r` line endings can be off.
`check()` requires it only when extensions are given, and `scripts/build-site.js` bundles a stub in its place that throws, so the browser runs no extension and the kernel's registry stays out of the bundle.
It then resolves the profile list against the registry and runs the loaded extensions' rules with the kernel's `runRules`, which turns a rule that throws or reports outside its namespace into one `rule-failed` finding with a `cause`.
eventline's host definition, in `lib/rules/host.js`, holds every catalogue rule, each `core`, and the four profiles (#161).
The eventmodeling and slicerm rule sets are checks in an extension's shape: each is one `check(view)` on its set's first rule (`hotspot-open`, `rejection-uncovered`), reads only `view.model`, and reports only rules of its own profile; the core rules have no check and run built in.
With extensions, `runRules` runs the sets beside the extensions' rules, skipping a rule the profiles leave off.
Without them, `runSets` in the same module runs the active checks on the plain model, so the browser loads neither the registry nor the read-only view; `test/rulesets.test.js` pins the two paths to the same findings.
The kernel's conformance suite runs on the host definition for every example.
An extension rule's finding gets eventline's shape (category, its rule's profile, subject, slice) without a docs link, takes its severity from the resolved profiles, and can be accepted.
The carrier and kernel findings keep the kernel's rule, namespace and tier, skip the catalogue and `@accept`, and carry no docs link.

## Tests

`npm test` runs the parser, diagram, CLI and site tests with Node's built-in runner.
