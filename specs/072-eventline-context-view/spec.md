# Feature Specification: Draw a large eventline model one context at a time

**Feature Directory**: `specs/072-eventline-context-view`

**Created**: 2026-12-25

**Status**: Draft

**Input**: The owner's description, with the name of a private design tool replaced by a description of it: "[The owner's design tool's] integration of eventline accounts for extremely large models by allowing context filtering. I think something like that would be good in eventline."
The reference for behaviour is that tool's mock of the productline app, which is not product code; its "Large models" notes say:

> - A model with several contexts and more than 60 names opens on an overview: every context, what is in it, and whose events it uses.
> - The **Context** list goes to one context, back to the overview, or to everything in one drawing.
> - **Find a name** selects it wherever it is, and so does clicking it in the text; the drawing then goes to its context.
> - The contexts whose events this one uses, and the ones that use its events, are beside the list.
> - The text, the names and the `.arch` choices always cover the whole model; only the drawing is narrowed.
> - An event from another context is drawn, but not what records it.
> - A model without contexts can't be split, so a large one still opens as one drawing.

This feature brings that behaviour to eventline's library and to `eventline-axi`.
The mock's own way of narrowing (filter the parsed model, then derive it again) is not adopted, because on eventline's board it states false things; see FR-006 and the Evidence section below.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Draw one context of a large model (Priority: P1)

A modeler or agent has a model of 20 contexts and 240 commands, whose whole board is about 100,000 px wide and takes longer than the edit-loop budget to draw.
They run `eventline-axi diagram eventmodel shop.dsl --context Stock` and get a board of the Stock context only.
An event that another context records, and that Stock uses, is on that board and says which context records it; the command that records it is not.

**Why this priority**: this is the ask: a large model is readable and drawable only one context at a time.

**Independent Test**: Draw the board of one context of the generated large model and of a small model whose contexts read each other's events and read models; inspect the boxes and labels.

**Acceptance Scenarios**:

1. **Given** a model with contexts, **When** `diagram eventmodel <file> --context Stock` runs, **Then** the board holds Stock's commands, read models and policies, the actors who issue its commands, and the events they record or use, and nothing else of the model.
2. **Given** a Stock read model fed by `product-added`, which only Catalog records, **When** Stock's board is drawn, **Then** `product-added` is drawn as an event marked as recorded in Catalog, and no Catalog command is drawn.
3. **Given** a Navigation command that reads `Management.ShortUrls`, **When** Navigation's board is drawn, **Then** `Management.ShortUrls` is drawn as a read model marked as Management's, without its sources, and is never marked "not declared".
4. **Given** the same model, **When** the whole board is drawn without `--context`, **Then** it is the same board as before this feature.
5. **Given** `--context Nowhere` or `--context stock`, **When** the command runs, **Then** it prints the FR-005 error, with a did-you-mean suggestion when a context name is near, exits 1 and writes nothing.
6. **Given** a model without contexts, **When** `--context` is given, **Then** it prints an error saying the model has no contexts and exits 1.

---

### User Story 2 - See every context and its ties (Priority: P1)

Before choosing a context, the modeler or agent runs `eventline-axi contexts shop.dsl` and gets one row per context: what it is for, how much is in it, and which contexts' events it uses and which contexts use its events.

**Why this priority**: the overview is how one finds the context to draw; without it `--context` needs the names from the text.

**Independent Test**: Run `contexts` in TOON, text and JSON on the generated large model and on a small model, and compare with the context map.

**Acceptance Scenarios**:

1. **Given** a model with contexts, **When** `contexts` runs, **Then** each context name is one row, in the order of its first block, with its name, role, description, the number of its commands, read models and recorded events, the contexts whose events it uses, and the contexts that use its events.
2. **Given** an event recorded in Catalog and used by a Stock read model, **When** `contexts` runs, **Then** Stock's row lists Catalog among the contexts it uses and Catalog's row lists Stock among the contexts that use it.
3. **Given** the same model, **When** `diagram contextmap` is drawn, **Then** its arrows join the same pairs of contexts that the listing names, leaving out the `(outside any context)` row's pairs, which the map has no node for.
4. **Given** a context written in two blocks, in one file or in two files of a folder model, **When** `contexts` runs and the context map is drawn, **Then** it is one row and one node, with everything of both blocks.
5. **Given** a model without contexts, **When** `contexts` runs, **Then** it prints the formatter's empty result (`[]` in JSON) on stdout and a hint that `context Name { ... }` makes contexts on stderr, and exits 0.
6. **Given** TOON output, **When** any row has a comma or a quote in its description, or lists several contexts in `uses`, **Then** the output is still valid TOON.

---

### User Story 3 - Find where a name lives (Priority: P2)

An agent has a name, such as `checkStockCount` or `stock-count-added`, and needs the context to draw.
`eventline-axi deps shop.dsl checkStockCount` names the context the entity belongs to, beside what it depends on.

**Why this priority**: it is the CLI form of the mock's Find a name; the listings already show names but not always their context.

**Independent Test**: Run `deps` on a command, a read model, an event and a worker of the large model.

**Acceptance Scenarios**:

1. **Given** a command in Stock, **When** `deps` runs on it, **Then** the output has `context: Stock`.
2. **Given** an event recorded in Catalog and used in Stock, **When** `deps` runs on it, **Then** its context is Catalog, where it is recorded.
3. **Given** an event declared inside `context Shop` that nothing records, **When** `deps` runs on it, **Then** its context is Shop.
4. **Given** an event recorded only by commands outside any context, **When** `deps` runs on it, **Then** its context is `(outside any context)`.
5. **Given** an event nothing records or declares, **When** `deps` runs on it, **Then** its context is blank.

---

### User Story 4 - Other diagrams of one context (Priority: P2)

The modeler draws the context map, the system context and the flows of one context with the same `--context` option, and writes every diagram of one context with `diagrams --context`.

**Why this priority**: the same narrowing reads well on the other diagrams, and `diagrams` should not need four calls.

**Independent Test**: Draw each kind with `--context` on the large model and on a model with flows.

**Acceptance Scenarios**:

1. **Given** `diagram contextmap --context Stock`, **When** it runs, **Then** it draws Stock, only the contexts joined to Stock by an arrow of the whole context map, and only those arrows; a third context that uses the same event as Stock, with no arrow to or from Stock, is not drawn.
2. **Given** `diagram context --context Stock`, **When** it runs, **Then** it draws the system box, titled with Stock, and only the actors, services and outside systems that issue Stock's commands; outside systems the model gives no command, drawn today as "depends on", are left out, because the model does not say which context depends on them.
3. **Given** `diagram flow --context Stock`, **When** it runs, **Then** it draws, whole, each flow with at least one step in Stock, and when no flow has one it stops as a model without flows does today.
4. **Given** `diagrams <file> --context Stock -o out`, **When** it runs, **Then** every diagram it writes is narrowed to Stock, into `out`; without `-o` it writes into `diagrams/Stock/`; the ones with nothing to draw are skipped with a message, as today.

---

### User Story 5 - A large model points to its contexts (Priority: P3)

Running `eventline-axi shop.dsl` on a large model with several contexts tells the agent that the model is large and how to draw one context.

**Why this priority**: an agent that draws the whole board of a large model gets a drawing too wide to read; the home view is where it first learns better.

**Independent Test**: Run the home view on the large model and on a small one.

**Acceptance Scenarios**:

1. **Given** a model with at least two contexts and more than 60 names, **When** the home view runs, **Then** it shows the `contexts` table of FR-009 under the counts and a hint to run `diagram eventmodel <file> --context <name>`.
2. **Given** a smaller model, or one without contexts, **When** the home view runs, **Then** it is unchanged except for the counts FR-011 adds.
3. **Given** `-f json` on a large model, **When** the home view runs, **Then** the JSON has `counts.contexts` and a `contexts` array of the FR-009 rows.

---

### Edge Cases

- An event recorded in two contexts and used in a third: marked with both recording contexts, in written order of the statements that record it.
- An event recorded in the drawn context and also in another one: drawn as recorded here, as today, with no mark.
- A command's `on [...]` fact that another context records: the checks note marks it with that context instead of `(assumed)`.
- A policy rule in the drawn context that calls another context's command: the command is drawn marked as that context's, without its branches.
- A boundary declared at the top level and used by the drawn context's commands: drawn as today.
- An event recorded only outside any context, or a read model outside any context that the drawn context reads by bare name: drawn marked `outside any context`, as FR-006 marks another context's.
- A context written in several blocks or files: one context, as LANGUAGE.md says; its role and description are those of the first block in written order that states them (folder models: file order, then line), and its name is listed once everywhere.
- Statements outside any context in a model with contexts: `contexts` lists them in a last row named `(outside any context)`, `--context` cannot select them, and they are drawn only in the whole model (FR-009).
- A name defined in two contexts, such as `ShortUrls`: its box id and label stay `Navigation.ShortUrls` in the narrowed board, as in the whole one, even when the other definition is not drawn.
- A context with no commands, read models or policies: its board is drawn empty, not an error.
- `--context` given twice: the last one wins, as other single-value options do.
- `--context` is matched case-sensitively and exactly; `stock` does not select `Stock`, and the error suggests it.
- `--context` with `--links`: refused (FR-010).
- A folder model: `--context` names a context across all its files, as references do.

## Clarifications

### Session 2026-12-25

Answered by the team lead on 2026-12-25, subject to the owner's override.

- Q: How are statements outside any context listed and drawn in a model with contexts? → A: `contexts` adds a last row for them with their counts and ties; `--context` cannot select them, and they are drawn only in the whole model.
- Q: What does the home view show for a large model? → A: The full `contexts` table under the counts, plus the `--context` hint, as the reference opens a large model on its overview.
- Q: Does the context picker of the web editor and the playground belong here? → A: No; it belongs to the roadmap's React Model aspect lane, which retires today's web editor, and this feature exports the library functions that lane needs.
- Q: What does `--context` do together with `--links`? → A: It is refused with an error for now, because links derived from the whole model would lead to boxes a narrowed diagram does not draw; links in narrowed diagrams are a follow-up.
- Q: Which context does an event belong to, after the plan review? → A: Where it is recorded, by the first recording statement in line order; the context it is declared in applies only while nothing records it, as LANGUAGE.md says; `deps` and `events` counts use that one context, ties and marks every recording context. This replaces the earlier rule that put the declaring context first.
- Q: Which role does a context written in several blocks have? → A: The first block's role that is not `core`, else `core`, with no parser change.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `eventline-axi diagram <kind> <file>` and `diagrams <file>` MUST take `--context <name>`, which narrows every drawn diagram to that context; without it every diagram is unchanged, byte for byte.
- **FR-002**: The library's `render(model, kind, format, theme, opts)` MUST take `opts.context`, a context name, and draw the same narrowed diagram, so the browser and the CLI share one implementation; it MUST NOT change or copy-and-refinalize the model it is given, and a narrowed board MUST NOT be served from, or stored as, the whole model's cached board.
- **FR-003**: A narrowed board MUST hold exactly: the context's commands, read models and policies with their workers and the timer boxes of its timer-started policies; the actors and outside systems that issue those commands; the boundaries those commands state; the events those elements record or use; the elements of other contexts, or outside any context, that those elements reference by name (FR-006); and what the board already derives from these under the chosen profile, namely the to-do read model an event-started automation implies and the repeats that keep arrows running forward, drawn by today's rules within the narrowed set.
  Nothing that only another context's elements use is drawn.
  The board's title names the context, such as `Shop · event model · Stock`.
- **FR-004**: The text, the names and the checks MUST keep covering the whole model: `parse`, `validate`, every listing and `deps` read the whole model whatever is drawn, and `--context` is accepted only by `diagram` and `diagrams`.
- **FR-005**: `--context` matches a context name case-sensitively and exactly.
  A name the model does not have MUST print `error: <name> is not a context of this model; did you mean <near>? Its contexts are A, B, C` on stderr, in the did-you-mean style of `flow-step`, with the suggestion only when a name is near and the list of unique names in first-block order, and exit 1, and a model without contexts MUST print `error: this model has no contexts; wrap statements in context Name { ... } to draw one` and exit 1; nothing is written in either case.
- **FR-006**: What another context states MUST be drawn as stated, never as missing:
  an event recorded only in other contexts, or only outside any context, is drawn, where the board gives it a box, as an event marked with the contexts that record it, and in a checks note it is marked with them instead of `(assumed)`;
  a read model, command or named policy of another context, or outside any context, that the drawn context references (a `Context.Name` or bare `from [...]` read, or a policy rule's command) is drawn marked with its context, or with `outside any context`, without what feeds it or what it records;
  none of these is drawn "assumed", "not declared" or "not modeled", and none is counted as the drawn context's own.
  The exact wording of the mark, such as `from Catalog`, is set in the plan and documented in `docs/LANGUAGE.md` and `docs/ARCHITECTURE.md`.
- **FR-007**: Box ids and labels in a narrowed diagram MUST be those of the whole model, so `Navigation.ShortUrls` keeps its context prefix and a box can be found in the whole board by the same id.
- **FR-008**: `diagram contextmap --context X` MUST draw X, the contexts joined to X by an arrow of the whole context map, and only those arrows; `diagram context --context X` MUST draw the system box, with X in its title, only the actors and services that issue a command of X, and only the outside systems that issue a command of X (the one tie the model states between an outside system and a command); it draws no actor without a command of X and so no "no commands" edge, and leaves out the outside systems drawn today as "depends on", because the model does not say which context depends on them; `diagram flow --context X` MUST draw, whole, each flow with a step in X, and stop as a model without flows does when there is none.
- **FR-009**: `eventline-axi contexts <file>` MUST list one row per context name, in the order of each name's first block, with the columns `name, role, description, commands, readmodels, events, uses, usedBy`, through the shared formatter in TOON, text and JSON.
  A context written in several blocks or files is one row with everything of all its blocks; its description is that of the first block in written order that states one (folder models: file order, then line); its role is that of the first block whose role is not `core`, else `core`, because the parser gives every block `core` when it states none, so a block's stated `core` and an unstated role look the same; the parser does not change.
  Its `publishes` is the union of all its blocks' lists, so the context map's dashed arrows use every block.
  `events` counts the events whose context (FR-012) is this one; `commands` counts unique command names, as the board does for a command written in several blocks; `uses` lists the contexts that record an event this context's commands, read models or policies use, and `usedBy` the contexts whose elements use an event this context records; each list is in first-block order and compares contexts by name.
  Ties are events only, on purpose, as the context map's arrows are: a `Context.Name` read-model reference or a policy rule calling another context's command is drawn on a narrowed board (FR-006) but is not listed as a tie.
  The pairs of named contexts in `uses` and `usedBy` MUST be the same pairs the context map joins with an arrow, computed by one shared function.
  When some command, read model or policy is outside any context, a last row named `(outside any context)` counts them and gives their event ties; its `role` and `description` are blank, it is not a name `--context` accepts, and it appears in another row's `uses` or `usedBy` only when an event ties them, while the context map still draws no node or arrow for it.
  The context map keeps today's edge order: events in index order, then recording context, then using context.
  In TOON and text, `uses` and `usedBy` are each one cell, the names joined by `, ` and quoted as any cell with a comma; in JSON, `contexts -f json` prints an array of row objects whose `uses` and `usedBy` are arrays of names.
  It takes `-f` and `--extension` as other listings do, and MUST be pure library code, exported for the browser as `contexts(model)`, with only the printing in `lib/commands/`.
- **FR-009a**: The context map MUST draw one node per context name, with the counts of all its blocks, fixing today's repeated node for a context written twice; a test covers a context opened twice in one file and a folder model whose context spans two files.
- **FR-009b**: `contexts(model)`, `contextOf(model, name)` and the tie function MUST live in a module that both browser bundles load (`lib/model.js` or `lib/summary.js`, not `lib/diagram/system.js`), so `contexts()` works from `site/eventline.js` before `site/diagrams.js` loads.
  The `BUILDERS` stub `scripts/build-site.js` writes into `site/eventline.js` MUST forward every argument, not only the model, so a narrowed context map, system context and flow diagram draw from the browser bundles; tests load the built bundles and check both.
- **FR-010**: `--context` together with `--links` MUST print `error: --links cannot be used with --context yet` on stderr, exit 1 and write nothing, on `diagram` and on `diagrams`; the library's `render` with `{ context, links: true }` throws an error with the same message.
- **FR-011**: The home view and `parse` counts MUST include `contexts`, the number of unique context names; for a model with at least two contexts and more than 60 names (commands, read models, events, named policies and workers, counted once each), the home view MUST add the `contexts` table of FR-009 under the counts and the `--context` hint, and `diagram eventmodel` without `--context` MUST print one stderr line starting `note:`, saying the model has N contexts and that `--context <name>` draws one, while still drawing the whole board and exiting 0; `diagrams` without `--context` prints the same note once.
  In JSON the home view is `{ file, system, counts }` as today, with `counts.contexts`, and for a large model also `contexts`, the array `contexts -f json` prints.
  The homepage's sample of the CLI's counts in `site/index.html` MUST show the new `contexts` line.
- **FR-012**: `deps` MUST print the entity's context: for a command, read model, boundary or named policy, its own context; for a worker, its declaring context, else the context of the first policy by line that runs it; for an event, the context of the first statement by line (folder models: file order, then line) that records it, commands and policies alike, with `(outside any context)` when that statement is in none; only while nothing records it, the context it is declared in (LANGUAGE.md, "Inside a `context` the event belongs to that context while nothing records it"); blank when the model has no contexts or nothing records or declares the event.
  An entity is named as `deps` names it: a bare name or `Context.Name`, with a bare name that several contexts define reported as `deps` reports it.
  This is the event's one context in `deps` and in `events` counts; ties (FR-009) and FR-006 marks name every context that records it, as the context map's arrows do; an event nothing records has no tie, and is marked with its declaring context as today (`declared · Shop`).
  The library MUST export this as `contextOf(model, name)` for the browser.
- **FR-013**: The large test model MUST be generated by a test helper ported from the reference mock's generator (20 contexts, 240 commands, read models, cross-context policies, about 72 kB), and not added to `examples/`; the small cross-context model of the acceptance scenarios is written in the tests.
- **FR-014**: No context picker is added to the web editor or the homepage playground: it belongs to the roadmap's React Model aspect lane, which imports `render` with `opts.context`, `contexts(model)` and `contextOf(model, name)`.
  The homepage's CLI counts sample is text and changes under FR-011.
- **FR-015**: `EVENTLINE-AXI.md` MUST document `--context`, `contexts` and the `deps` context; `docs/LANGUAGE.md`'s contexts section and the "One rule" list in `docs/ARCHITECTURE.md` MUST say how another context's elements are marked, the board's legend MUST gain an item for the marks only when the board has such a box, as it does for implied read models; docs stay one sentence per line with no em dashes, and the docs-steward refresh runs in maintain mode with the owner's approval.

### Key Entities

- **Context**: `{ name, description, role, publishes, attributes, line }` from `context Name { ... }`, already in the parsed model.
- **Context**: several `context Name { ... }` blocks of one name are one context.
- **Context overview row**: `{ name, role, description, commands, readmodels, events, uses: [name], usedBy: [name] }`, returned by `contexts(model)`; joined strings in TOON and text.
- **Narrowed diagram**: a diagram drawn with `opts.context`; it has no model of its own, only a selection of the whole model's elements plus marked elements of other contexts.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the generated large model, a test in one process renders the whole board and the board of each of three named contexts repeatedly (after one warm-up render each) and asserts that each narrowed board's median render time is at most a fifth of the whole board's median and its width at most a tenth of the whole board's width; absolute times are reported only by the bench (main: whole board about 83 ms and 102,744 px wide at 72 kB on the development machine).
- **SC-002**: On the small cross-context model, no narrowed board contains `assumed`, `not declared` or `not modeled` for an element or event that another context states.
- **SC-003**: A golden test, committed before any diagram code changes, records a hash of every diagram drawn without `--context` for every model in `examples/`, every kind, every format and both themes; it passes unchanged after the feature, with no exception expected, because no model in `examples/` writes a context twice (checked on main), so FR-009a changes no example's context map; and the guarantee goldens do not change; `site/assets/eventmodel.svg` shows no diff after `node scripts/build-site.js`.
- **SC-004**: `node products/eventline/scripts/bench.js` before and after is in the PR, and the whole-model board, parse and check are no more than 5% slower than main by PERFORMANCE-STANDARDS.md's gate, the median of 50 alternating runs of main and the branch; a narrowed-board row on the large model is added to the bench.
- **SC-005**: `site/eventline.js` stays under its 62,500-byte gzip budget, with the size before (52,645 bytes on main) and after in the PR, and `site/diagrams.js` stays under its 8,000-byte budget, with its size before (4,884 bytes on main) and after in the PR.
- **SC-006**: `test/toon-output.test.js` checks the `contexts` table, including the `(outside any context)` row and a `uses` cell of several names, and `deps` with its context, and `npm test` passes.

## Evidence

The reason for FR-002, probed on main at 2026-12-25 with the reference mock's narrowing (filter the parsed model's arrays to one context, then `finalize()` again):

- A Navigation command reading `Management.ShortUrls` drew that read model as `not declared` and its repeat as `repeat · not declared`, because the filtered model no longer defines it.
- An event recorded only in another context lost its recorder and was drawn or noted as assumed (1 to 4 `assumed` marks per context on the large model).
- `check` on the filtered model reported `unknown-context`, `unknown-boundary`, `assumed-events` and `boundaries`, none of which the whole model reports.
- Mutating a model already drawn returned its cached whole board (`buildBoard` caches by model in a WeakMap): the narrowed render was byte-identical to the whole one.
- The repeated context node of FR-009a was seen on main: a model writing `context A` twice draws node A twice in `diagram contextmap -f mermaid`.

The plan's research.md keeps the probe script and its output.

## Assumptions

- A context is the unit to narrow by because the language already has it, the context map already draws contexts and their crossing events, and references already resolve as `Context.Name`; no new language construct is needed.
- An event's context is where it is recorded, so a context's `events` and a tie follow its recorders, matching the context map.
- The mock's 60-name threshold is taken as given for the home view hint; it is a hint, so nothing is hidden by it.
- The whole board stays the default; narrowing is always asked for.
- A narrowed board of a large model can still be wide (one context of the large example is about 6,000 px); zooming and paging inside one context are out of scope.
- The editor and playground move to React in the roadmap's Model aspect lane, which retires today's web editor; that lane imports the library functions this feature exports.
- `--context` takes one context; drawing several chosen contexts together is a follow-up if asked for.
- No backward compatibility is needed: `deps` and the counts gain fields directly, and the release note in the PR names them.
