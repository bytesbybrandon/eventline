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
The mock's own way of narrowing (filter the parsed model, then derive it again) is not adopted, because on eventline's board it states false things; see FR-006 and the research notes.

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
5. **Given** `--context Nowhere`, **When** the command runs, **Then** it prints `error:` naming the contexts the model has and exits 1, and writes nothing.
6. **Given** a model without contexts, **When** `--context` is given, **Then** it prints an error saying the model has no contexts and exits 1.

---

### User Story 2 - See every context and its ties (Priority: P1)

Before choosing a context, the modeler or agent runs `eventline-axi contexts shop.dsl` and gets one row per context: what it is for, how much is in it, and which contexts' events it uses and which contexts use its events.

**Why this priority**: the overview is how one finds the context to draw; without it `--context` needs the names from the text.

**Independent Test**: Run `contexts` in TOON, text and JSON on the generated large model and on a small model, and compare with the context map.

**Acceptance Scenarios**:

1. **Given** a model with contexts, **When** `contexts` runs, **Then** each context is one row in written order with its name, role, description, the number of its commands, read models and recorded events, the contexts whose events it uses, and the contexts that use its events.
2. **Given** an event recorded in Catalog and used by a Stock read model, **When** `contexts` runs, **Then** Stock's row lists Catalog among the contexts it uses and Catalog's row lists Stock among the contexts that use it.
3. **Given** the same model, **When** `diagram contextmap` is drawn, **Then** its arrows join the same pairs of contexts that the listing names.
4. **Given** a model without contexts, **When** `contexts` runs, **Then** it prints an empty result in that format and a hint that `context Name { ... }` makes contexts, and exits 0.
5. **Given** TOON output, **When** any row has a comma or a quote in its description, **Then** the output is still valid TOON.

---

### User Story 3 - Find where a name lives (Priority: P2)

An agent has a name, such as `checkStockCount` or `stock-count-added`, and needs the context to draw.
`eventline-axi deps shop.dsl checkStockCount` names the context the entity belongs to, beside what it depends on.

**Why this priority**: it is the CLI form of the mock's Find a name; the listings already show names but not always their context.

**Independent Test**: Run `deps` on a command, a read model, an event and a worker of the large model.

**Acceptance Scenarios**:

1. **Given** a command in Stock, **When** `deps` runs on it, **Then** the output has `context: Stock`.
2. **Given** an event recorded in Catalog and used in Stock, **When** `deps` runs on it, **Then** its context is Catalog, where it is recorded.
3. **Given** an event nothing records, **When** `deps` runs on it, **Then** its context is the context of the first element that uses it, or blank when none is in a context.
4. **Given** an entity outside any context, **When** `deps` runs on it, **Then** its context is blank.

---

### User Story 4 - Other diagrams of one context (Priority: P2)

The modeler draws the context map, the system context and the flows of one context with the same `--context` option, and writes every diagram of one context with `diagrams --context`.

**Why this priority**: the same narrowing reads well on the other diagrams, and `diagrams` should not need four calls.

**Independent Test**: Draw each kind with `--context` on the large model and on a model with flows.

**Acceptance Scenarios**:

1. **Given** `diagram contextmap --context Stock`, **When** it runs, **Then** it draws Stock and only the contexts it shares an event with, and only the arrows that start or end at Stock.
2. **Given** `diagram context --context Stock`, **When** it runs, **Then** it draws the system with only the actors and outside systems that issue Stock's commands.
3. **Given** `diagram flow --context Stock`, **When** it runs, **Then** it draws, whole, each flow with at least one step in Stock, and when no flow has one it stops as a model without flows does today.
4. **Given** `diagrams <file> --context Stock -o out`, **When** it runs, **Then** every diagram it writes is narrowed to Stock, and the ones with nothing to draw are skipped with a message, as today.

---

### User Story 5 - A large model points to its contexts (Priority: P3)

Running `eventline-axi shop.dsl` on a large model with several contexts tells the agent that the model is large and how to draw one context.

**Why this priority**: an agent that draws the whole board of a large model gets a drawing too wide to read; the home view is where it first learns better.

**Independent Test**: Run the home view on the large model and on a small one.

**Acceptance Scenarios**:

1. **Given** a model with at least two contexts and more than 60 names, **When** the home view runs, **Then** it shows the `contexts` table of FR-009 under the counts and a hint to run `diagram eventmodel <file> --context <name>`.
2. **Given** a smaller model, or one without contexts, **When** the home view runs, **Then** it is unchanged except for the counts FR-011 adds.

---

### Edge Cases

- An event recorded in two contexts and used in a third: marked with both recording contexts, in written order.
- An event recorded in the drawn context and also in another one: drawn as recorded here, as today, with no mark.
- A command's `on [...]` fact that another context records: the checks note marks it with that context instead of `(assumed)`.
- A policy rule in the drawn context that calls another context's command: the command is drawn marked as that context's, without its branches.
- A boundary declared at the top level and used by the drawn context's commands: drawn as today.
- Statements outside any context in a model with contexts: `contexts` lists them in a last row named `(outside any context)`, `--context` cannot select them, and they are drawn only in the whole model (FR-009).
- A name defined in two contexts, such as `ShortUrls`: its box id and label stay `Navigation.ShortUrls` in the narrowed board, as in the whole one, even when the other definition is not drawn.
- A context with no commands, read models or policies: its board is drawn empty, not an error.
- `--context` given twice: the last one wins, as other single-value options do.
- `--context` with `--links`: refused (FR-010).
- A folder model: `--context` names a context across all its files, as references do.

## Clarifications

### Session 2026-12-25

Answered by the team lead on 2026-12-25, subject to the owner's override.

- Q: How are statements outside any context listed and drawn in a model with contexts? → A: `contexts` adds a last row for them with their counts and ties; `--context` cannot select them, and they are drawn only in the whole model.
- Q: What does the home view show for a large model? → A: The full `contexts` table under the counts, plus the `--context` hint, as the reference opens a large model on its overview.
- Q: Does the context picker of the web editor and the playground belong here? → A: No; it belongs to the roadmap's React Model aspect lane, which retires today's web editor, and this feature exports the library functions that lane needs.
- Q: What does `--context` do together with `--links`? → A: It is refused with an error for now, because links derived from the whole model would lead to boxes a narrowed diagram does not draw; links in narrowed diagrams are a follow-up.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `eventline-axi diagram <kind> <file>` and `diagrams <file>` MUST take `--context <name>`, which narrows every drawn diagram to that context; without it every diagram is unchanged, byte for byte.
- **FR-002**: The library's `render(model, kind, format, theme, opts)` MUST take `opts.context`, a context name, and draw the same narrowed diagram, so the browser and the CLI share one implementation; it MUST NOT change or copy-and-refinalize the model it is given, and a narrowed board MUST NOT be served from, or stored as, the whole model's cached board.
- **FR-003**: A narrowed board MUST hold exactly: the context's commands, read models and policies with their workers; the actors and outside systems that issue those commands; the boundaries those commands state; the events those elements record or use; and the elements of other contexts that those elements reference by name (FR-006).
  Nothing that only another context's elements use is drawn.
- **FR-004**: The text, the names and the checks MUST keep covering the whole model: `parse`, `validate`, every listing and `deps` read the whole model whatever is drawn, and `--context` is accepted only by `diagram` and `diagrams`.
- **FR-005**: A `--context` name the model does not have MUST print `error: <name> is not a context of this model; its contexts are A, B, C` on stderr and exit 1, and a model without contexts MUST print `error: this model has no contexts; wrap statements in context Name { ... } to draw one` and exit 1; nothing is written in either case.
- **FR-006**: What another context states MUST be drawn as stated, never as missing:
  an event recorded only in other contexts is drawn, where the board gives it a box, as an event marked with the contexts that record it, and in a checks note it is marked with them instead of `(assumed)`;
  a read model, command or named policy of another context that the drawn context references is drawn marked with its context, without what feeds it or what it records;
  none of these is drawn "assumed", "not declared" or "not modeled", and none is counted as the drawn context's own.
  The exact wording of the mark, such as `from Catalog`, is set in the plan and documented in `docs/LANGUAGE.md` and `docs/ARCHITECTURE.md`.
- **FR-007**: Box ids and labels in a narrowed diagram MUST be those of the whole model, so `Navigation.ShortUrls` keeps its context prefix and a box can be found in the whole board by the same id.
- **FR-008**: `diagram contextmap --context X` MUST draw X and the contexts it shares an event with, and only the arrows to or from X; `diagram context --context X` MUST draw only the actors and outside systems that issue X's commands; `diagram flow --context X` MUST draw, whole, each flow with a step in X, and stop as a model without flows does when there is none.
- **FR-009**: `eventline-axi contexts <file>` MUST list one row per context in written order with the columns `name, role, description, commands, readmodels, events, uses, usedBy`, through the shared formatter in TOON, text and JSON, where `events` counts the events recorded in it, `uses` lists the contexts whose recorded events its elements use, and `usedBy` lists the contexts whose elements use its recorded events, each list in written order.
  The pairs of contexts in `uses` and `usedBy` MUST be the same pairs the context map joins with an arrow, computed by one shared function.
  When some command, read model or policy is outside any context, a last row named `(outside any context)` counts them and gives their ties; its `role` and `description` are blank, and it is not a name `--context` accepts.
  It takes `-f` and `--extension` as other listings do, and MUST be pure library code, exported for the browser as `contexts(model)`, with only the printing in `lib/commands/`.
- **FR-010**: `--context` together with `--links` MUST print `error: --links cannot be used with --context yet` on stderr, exit 1 and write nothing, on `diagram` and on `diagrams`.
- **FR-011**: The home view and `parse` counts MUST include `contexts`; for a model with at least two contexts and more than 60 names (commands, read models, events, named policies and workers, counted once each), the home view MUST add the `contexts` table of FR-009 under the counts and the `--context` hint, and `diagram eventmodel` without `--context` MUST print one stderr line saying the model has N contexts and that `--context <name>` draws one, while still drawing the whole board.
- **FR-012**: `deps` MUST print the entity's context: the context of the element; for an event, the first context that records it, else the first context of an element that uses it; blank when there is none.
  The library MUST export this as `contextOf(model, name)` for the browser.
- **FR-013**: The large test model MUST be generated by a test helper ported from the reference mock's generator (20 contexts, 240 commands, read models, cross-context policies, about 72 kB), and not added to `examples/`; the small cross-context model of the acceptance scenarios is written in the tests.
- **FR-014**: The context picker of the web editor and of the homepage playground is out of scope: it belongs to the roadmap's React Model aspect lane, which imports `render` with `opts.context`, `contexts(model)` and `contextOf(model, name)`; today's web editor and homepage playground are not changed.
- **FR-015**: `EVENTLINE-AXI.md` MUST document `--context`, `contexts` and the `deps` context; `docs/LANGUAGE.md`'s contexts section and the "One rule" list in `docs/ARCHITECTURE.md` MUST say how another context's elements are marked; docs stay one sentence per line with no em dashes, and the docs-steward refresh runs in maintain mode with the owner's approval.

### Key Entities

- **Context**: `{ name, description, role, publishes, attributes, line }` from `context Name { ... }`, already in the parsed model.
- **Context overview row**: `{ name, role, description, commands, readmodels, events, uses: [context], usedBy: [context] }`, returned by `contexts(model)`.
- **Narrowed diagram**: a diagram drawn with `opts.context`; it has no model of its own, only a selection of the whole model's elements plus marked elements of other contexts.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the generated large model (about 72 kB, whose whole board is about 100,000 px wide and takes about 80 ms to draw on the reference machine), the board of any one context draws in under 15 ms and is at most a tenth of the whole board's width.
- **SC-002**: On the small cross-context model, no narrowed board contains `assumed`, `not declared` or `not modeled` for an element or event that another context states.
- **SC-003**: Every diagram drawn without `--context` on the repository's examples is byte-identical to main's, and the guarantee goldens do not change.
- **SC-004**: `node products/eventline/scripts/bench.js` before and after shows the whole-model board, parse and check within noise of main (no cell slower by more than 5% over three runs), and the PR carries both tables.
- **SC-005**: `site/eventline.js` stays under its 62,500-byte gzip budget, with the size before (52,645 bytes on main) and after in the PR, and `site/diagrams.js` under its 8,000.
- **SC-006**: `contexts`, `deps` and a narrowed `diagram` pass `test/toon-output.test.js`'s validity checks, and `npm test` passes.

## Assumptions

- A context is the unit to narrow by because the language already has it, the context map already draws contexts and their crossing events, and references already resolve as `Context.Name`; no new language construct is needed.
- The mock's 60-name threshold is taken as given for the home view hint; it is a hint, so nothing is hidden by it.
- The whole board stays the default; narrowing is always asked for.
- A narrowed board of a large model can still be wide (one context of the large example is about 6,000 px); zooming and paging inside one context are out of scope.
- The editor and playground move to React in the roadmap's Model aspect lane, which retires today's web editor; that lane imports the library functions this feature exports.
- `--context` takes one context; drawing several chosen contexts together is a follow-up if asked for.
- No backward compatibility is needed: `deps` and the counts gain fields directly, and the release note in the PR names them.
