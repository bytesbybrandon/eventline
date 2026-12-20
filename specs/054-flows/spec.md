# Feature Specification: Flows, a named series of steps across contexts

**Feature Directory**: `specs/054-flows`

**Created**: 2026-12-19

**Status**: Approved

**Input**: User description: "Issue #34 (https://github.com/bytesbybrandon/eventline/issues/34): a flow is a series of slices that together make one complete idea, such as placing an order, and that may cross several systems and contexts in a model. Name the whole with a `flow Name \"description\" { step, step, ... }` block whose steps name commands, read models or policies from any context or file of a folder model; check that each step connects to the next through an event or a policy; draw one flow end to end with each step's context; highlight a flow's steps in the existing diagrams."

Owner direction on the issue (2026-11-19): flows belong in eventline, and they use links, as the diagrams already do (`lib/diagram/links.js`, `@link`), to connect a flow's steps across separate compositions (contexts, files of a folder model, diagrams).
Whether a flow can branch was left open on the issue and is settled below: it cannot.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Name a flow and check that it holds together (Priority: P1)

A modeler has laid out events and slices across several contexts and files, and wants to say "placing an order is addItem, then checkout, then chargeCard, then reserveStock, then shipOrder" in one place.
They write a `flow` block, and `validate` tells them where the steps do not connect, such as "nothing connects checkout to chargeCard".

**Why this priority**: naming the whole and finding its gaps is the core of the issue; the diagram and highlight build on it.

**Independent Test**: Parse and validate a folder model with a flow whose steps sit in two contexts and two files, once with every step connected and once with one policy removed.

**Acceptance Scenarios**:

1. **Given** a flow whose consecutive steps each connect through an event or a policy, **When** `validate` runs, **Then** it reports no flow finding.
2. **Given** a flow where no event or policy leads from `checkout` to `chargeCard`, **When** `validate` runs, **Then** it reports one finding at the flow's `chargeCard` step that says nothing connects checkout to chargeCard.
3. **Given** a flow with a step that names no command, read model or named policy, or names more than one, **When** `validate` runs, **Then** it reports a `flow-step` error at that step, with the nearest name when one is close, and checks no gap on either side of it.
4. **Given** a folder model whose flow names steps defined in other files and contexts, **When** it is parsed, **Then** each step resolves and the finding lines point into the file that holds the flow.

---

### User Story 2 - List a model's flows (Priority: P1)

An agent reads `parse -f json` and sees each flow with its description and its steps, each step with what it is (command, read model or policy) and its context.

**Why this priority**: agents read the model through `parse`; a flow they cannot see does not exist for them.

**Independent Test**: Run `parse` in TOON, text and JSON on a model with one flow and on one with none.

**Acceptance Scenarios**:

1. **Given** a model with a flow, **When** `parse -f json` runs, **Then** the output has a `flows` list with `name`, `description`, `line`, `endLine` and `steps`, each step with `name`, `kind`, `context` and `line` (FR-007).
2. **Given** a model with no flow, **When** `parse -f json` runs, **Then** the output has no `flows` key and is byte-for-byte what it is today.

---

### User Story 3 - See one flow end to end (Priority: P2)

A modeler wants to see the order as one picture across contexts: each step as a box with its context, in flow order, with the event or policy that connects it to the next.

**Why this priority**: the picture is how a session checks the story; it depends on Story 1's resolution and connections.

**Independent Test**: Render the flow diagram for a model with a two-context flow in SVG, Mermaid and DOT.

**Acceptance Scenarios**:

1. **Given** a flow of five connected steps in two contexts, **When** the flow diagram is drawn, **Then** it shows five step boxes in flow order, each labelled with its context, and an arrow between each pair labelled with what connects them.
2. **Given** a flow with a gap, **When** the flow diagram is drawn, **Then** no arrow is drawn across the gap, because a diagram draws only what the model states; the gap is reported by `validate`.
3. **Given** `diagram --links`, **When** the flow diagram is drawn, **Then** each step box links to the same element on the event model board, and the board links each step back to its flow.

---

### User Story 4 - Highlight a flow in the existing diagrams (Priority: P3)

In the playground, a modeler picks a flow and the event model board highlights its steps and the events between them, dimming the rest.

**Why this priority**: useful in a session, but it is UI on top of Stories 1 and 3.

**Independent Test**: Load a model with two flows in the playground, pick each in turn, and check which boxes are highlighted.

**Acceptance Scenarios**:

1. **Given** a model with flows, **When** the modeler picks one, **Then** the board highlights that flow's step boxes, every repeat of them, and the event, read model and policy boxes that connect adjacent steps, and picking "none" clears it.
2. **Given** a model with no flows, **When** the playground loads it, **Then** no flow picker appears.

---

### Edge Cases

- A flow with one step: valid, nothing to connect.
- A flow with no steps, `flow X {}` or `flow X { , }`: a parse error.
- A trailing comma, as in `{ a, b, }`: allowed, and adds no step.
- The same step twice in one flow, such as a retry: allowed; each pair is checked on its own, and each position gets its own box.
- Two flows with the same name: a parse error naming the first line, as for two workers.
- A flow named `from`: not a flow, because `flow from` is excluded (FR-001); `flow from [View] -> ...` keeps its old meaning, and `flow from { a }` stays the parse error it is on `main`, pinned by a test.
- A step name that is both a command and a read model (the language allows that today), or one name defined in two contexts (#51): the step is ambiguous and reported, never guessed (FR-004).
- A command written in several blocks in one context, or in several blocks at the top level: one command, so one step; every block's events count.
- An unnamed policy cannot be a step, because a step names it; a named policy can (#33).
- A flow inside a context block: a parse error.
- Line and block comments inside the step list, and a step list over several lines, parse and format as any other brace list.
- These keep their old meaning, a policy on an event named `flow`, each pinned by a test: `flow -> worker -> cmd()`, `flow { id } -> ...`, `flow --[g]--> ...`, `flow -[g]-> ...`, `flow @note("x") -> ...`, `flow from [View] -> ...`, and `flow` followed by a line break and then `-> ...`.

## Clarifications

### Session 2026-12-19

- Q: The flow check and diagram do not fit the 64,000-byte gzip budget of `site/eventline.js` (parser alone +179 bytes, parser and check +949, measured on a throwaway prototype). How is that settled? → A: Raise the budget to 66,000 bytes gzip, as #157 raised it from 60,000, in `test/site.test.js`, `PERFORMANCE-STANDARDS.md`, `docs/ARCHITECTURE.md` and the constitution's Principle IV; everything ships in `site/eventline.js`, and the PR gives the reason.
- Q: Can a flow branch? → A: No. A flow is one path; alternatives, such as payment failing and the order being cancelled, are separate flows that may share their first steps.
- Q: What does "connects" mean, and how strict is it? → A: Strict adjacency: each step must connect to the very next one. Step A connects to step B when an event A records is read by B (B's `on [...]`, a read model B folds or reads with `from [...]`, or B's trigger), when a policy that reacts to A's events, directly or through a read model they feed, runs B, when B reads read model A, or when policy A runs command B.
- Q: What severity and profile do the findings have? → A: A gap is `warn` in the core profile, always on; an unknown or ambiguous step is an `error`.
- Q: What form does the flow diagram take? → A: A new diagram kind `flow` that draws every flow of the model, one row per flow, as a graph like the context map: step boxes in flow order, each with its context, and arrows labelled with the connecting event or policy. It needs no new option.
- Q: Where does highlighting live? → A: The playground's event model board only, with a flow picker.
- Q: Where may a flow be written? → A: Outside any context block, like `system`; a flow inside a context is a parse error.

## Requirements *(mandatory)*

### Functional Requirements

#### Grammar

- **FR-001**: `flow Name "description" { step, step, ... }` MUST declare a flow.
  `flow` is a flow only when followed, after spaces or tabs on the same line, by a name that is not the word `from`, the `(?!from(?![\w-]))` exclusion `event` uses; the keyword shape is `[ \t]+(?!from(?![\w-]))[A-Za-z_]`, so no flow can be named `from`.
  The name follows the policy name rule, `[A-Za-z_][\w-]*`.
  The description is one optional double-quoted string after the name.
  `{` may be on the flow's line or the next line.
  Steps are names separated by commas, may span lines, may hold line and block comments, and may end with a trailing comma.
  Every other use of the word `flow` keeps its meaning as a policy on an event named `flow` (see Edge Cases).
- **FR-002**: A flow MUST be written outside any context block, like `system`; a flow inside a context is the parse error `A flow goes at the top level, outside any context`.
  A flow crosses contexts, so it belongs to none.
- **FR-003**: A flow name MUST be unique among flows; a repeated name is the parse error `flow PlaceOrder is declared twice (first on line 12); a flow name is unique across the model`.
  A flow name lives apart from step names, because a flow is never a step.
  A flow with no step is the parse error `flow PlaceOrder names no steps; write flow PlaceOrder { first, second }`.
- **FR-018**: A flow MUST be one path; there is no syntax for alternatives.

#### Resolving steps

- **FR-004**: Each step MUST be a bare name that resolves model-wide, across every context and every file of a folder model, to exactly one element: a command, a read model or a named policy.
  Names are global today, so this is today's resolution.
  A name that exists only as the command a policy rule runs, `-> worker -> cmd()`, such as `sendReminder` in `examples/billing.dsl`, resolves to kind `command`, with the context of the policy that runs it; when policies in two contexts run it, it is ambiguous.
  Every block of a command written in one context, or at the top level, is one element; so is a read model written more than once in one context.
  The same name in two different contexts, or as two kinds (a command and a read model), is two elements, so the step is ambiguous, consistent with #51.
  An unknown or ambiguous step is reported at its own line by rule `flow-step` (FR-006), and a pair that includes such a step is not checked for a gap.

#### Connections

- **FR-005**: Step A connects to the next step B when the table below says so; strict adjacency applies, so only consecutive steps are compared.
  `records(A)` is the events A records: for a command, every branch and the `always` edge of every block; for a policy, the events its rules record directly, with `-> [events]` or `-> worker -> [events]`; for a read model, nothing.
  `@returns` adds nothing, because it names an event the command already records.
  "A read model fed by A" means a read model that folds an event in `records(A)`.
  A policy "reacts to A" when its trigger event is in `records(A)`, or a read model in its `from [...]` (whether it starts from read models or reads them after its event or timer) is A itself or is fed by A.
  A timer has no trigger event, so a timer policy reacts to A only through its `from [...]`.
  A policy triggered by event E that also reads `from [V]` reacts both to what records E and to what feeds V, as intended.
  A command known only as a policy's target (FR-004) has no `on [...]`, `from [...]` or events of its own, so it connects only through "a rule of A runs B", and as A it connects to nothing.
  A connection counts whatever the contexts publish; reading an event another context does not publish is reported by its own rule, not by this one.

  | A \ B | command B | read model B | policy B |
  |---|---|---|---|
  | command A | B's `on [...]` reads an event in `records(A)`; or B's `from [...]` reads a read model fed by A; or a policy that reacts to A runs B | B folds an event in `records(A)` | B reacts to A |
  | read model A | B's `from [...]` reads A; or a policy that reacts to A (its `from [...]` reads A) runs B | never: a read model records nothing, so this pair is always a gap | B reacts to A (its `from [...]` reads A) |
  | policy A | a rule of A runs B; or B's `on [...]` reads an event in `records(A)`; or B's `from [...]` reads a read model fed by A; or a policy that reacts to A runs B | B folds an event in `records(A)` | B reacts to A |

- **FR-019**: When step B has nothing in the whole model that leads to it, the finding for the pair reads `flow PlaceOrder: nothing triggers reserveStock` instead of the gap message; it is one finding, not two.
  Something leads to B when: B is a command written as a statement (its actor issues it); B is a command known only as a policy's target (the policy that runs it leads to it); B is a read model and some command or policy records an event it folds; B is a policy on a timer; B is a policy on an event that some command or policy records; or B reads a read model with `from [...]` that some command or policy feeds.
  Any earlier step that connects counts too, but such a step would already connect under FR-005.

#### Findings

- **FR-006**: Two rules MUST be added to `lib/rules/catalogue.js`, each with an example, and `docs/RULES.md` regenerated with `node scripts/build-rules-doc.js`:

  | Rule | Profile | Severity | Category | Message |
  |---|---|---|---|---|
  | `flow-step` | core | error | references | `flow PlaceOrder: step chargCard is not a command, read model or named policy` and, when the kernel's nearest match finds one, `; did you mean chargeCard?` |
  | `flow-step` | core | error | references | `flow PlaceOrder: step Cart is ambiguous: command Cart in Shop, read model Cart at the top level` (each element as `<kind> <name> in <Context>` or `at the top level`, in model order, joined with `, `) |
  | `flow-gap` | core | warn | triggers | `flow PlaceOrder: nothing connects checkout to chargeCard` |
  | `flow-gap` | core | warn | triggers | `flow PlaceOrder: nothing triggers reserveStock` (FR-019) |

  Each finding is at the later step's line for a gap, and at the step's own line for `flow-step`.

#### Outputs

- **FR-007**: `Model` MUST hold `flows`, and `toJSON` MUST include a `flows` key only when the model has a flow, so a model without one has the same JSON as today.
  Each flow is `{ name, description, steps, line, endLine }`, with `description` null when absent.
  Each step is `{ name, kind, context, line }`: `kind` is `command`, `view` or `policy`; `context` is the element's context, or null at the top level; both are null for an unknown or ambiguous step.
  The formatter's safety check reads `toJSON`, so it then sees a changed or dropped step.
- **FR-008**: `parse` MUST print a `flows` table in TOON and text when the model has a flow, last, after the `policies` table.
  Its columns are `name, steps, description`; `steps` is the step names in order joined with ` → `, and `description` is blank when absent.
  The counts block does not change.
- **FR-009**: `lib/keywords.js` MUST list `flow` with its shape, so the playground highlighter, editor completion and docs grammar follow it, and the parser's "A statement starts with ..." error MUST name it.
- **FR-010**: The formatter MUST lay out a flow block like any brace block, and `lib/format.js` MUST add `model.flows` to the elements `statementStarts` reads.
  The fixture is the folder model `test/fixtures/flows/` (`orders.dsl` holding context Shop and a multi-line flow with a comment and a trailing comma, `billing.dsl` holding context Billing), which the format acceptance test in `test/format.test.js` ("every example, fixture and guarantee model formats to an equivalent model ...", SC-001) reads because it walks `test/fixtures`.

#### The flow diagram

- **FR-011**: A new diagram kind `flow` MUST draw every flow of the model, one row per flow in declaration order, as a graph like the context map.
  - Each step is a box with id `flow:<Name>:<position>`, position counting from 1, so a repeated step gets its own box; its label is the step name, and its sub-label is its kind and context, such as `command · Shop`, or the kind alone at the top level; an unknown or ambiguous step's sub-label is `unresolved`.
  - Each row is a group with id `flow:<Name>`, labelled with the flow's name and description.
  - An arrow joins consecutive steps only when they connect (FR-005), labelled with what connects them: event names, the names of the policies in between (named or as `Model.policyLabel` gives them), `reads` when B reads read model A, and `runs` when policy A runs B.
    Several connectors are sorted, de-duplicated and joined with `, `; past three, the label is the first three and `+N`, the form the context map already uses (`short` in `lib/diagram/system.js`).
  - A gap is never drawn, because a diagram draws only what the model states; `validate` reports it.
  - A model with no flow has nothing to draw: the builder throws an error with code `NO_FLOWS` and the message `No flows declared. Write "flow Name { first, second }" to get a flow diagram.`, as `contextmap` throws `NO_CONTEXTS`.
    `SKIPPED` in `lib/diagram/links.js` and `runAll` in `lib/commands/diagram.js` skip `NO_FLOWS` as they skip `NO_CONTEXTS`, and the playground's picker disables it with that hint, as it disables `contextmap`.
  - `flow` is added last to `KINDS`, and `NAMES` in `lib/diagram/kinds.js` gains `flow: 'flow diagram'`; the playground's `KIND_FILE` gains `flow: 'flow'`, and `site/app/practice-ui.js`'s list gains it.
  - `sourceRanges` maps each step box to its step's line.
- **FR-012**: Links MUST connect a flow's steps across compositions, through `linkMap`:
  - with `--links`, each step box on the flow diagram opens the same element on the event model board, `cmd:<name>`, `view:<name>` or `policy:<name>`; an unresolved step has no link;
  - each board box that is a step opens the flow diagram at the first row that holds it, at its first position, `flow:<Name>:<position>`, and when the element is in more than one flow its tooltip says so: `Open flow PlaceOrder` for one flow and `Open flow PlaceOrder (first of 2 flows)` for several;
  - `@link to="flow"` MUST be accepted wherever `to=` names a diagram, `node=` takes the flow diagram's ids above, and `link-target` checks both.
- **FR-013**: The playground's event model board MUST offer a flow picker when the model has flows.
  Picking a flow highlights, and dims everything else: every step box and every repeat of it on the board, and, between each pair of adjacent steps that connect, the event, read model and policy processor boxes on the path between them.
  Picking none clears it. The modeling app and the CLI do not highlight.

#### Budget, performance, docs and release

- **FR-014**: The library path from `lib/index.js` MUST stay pure, and `site/eventline.js` MUST stay at or under 66,000 bytes gzip.
  The budget rises from 64,000 to 66,000 in `test/site.test.js`, `PERFORMANCE-STANDARDS.md`, `docs/ARCHITECTURE.md` and Principle IV of `specs/constitution.md` (a minor constitution version), by owner decision; the PR reports the bundle's gzip size before and after and the reason for the raise.
  Estimate from main's 63,197: the parser and model about +200 bytes, the check and its two catalogue rules about +770 (both measured on a prototype), the flow diagram builder about +600 to +800, the links about +150, the keyword entry, the JSON and the highlight's path export about +150; about +1,900 to +2,100 in all, so about 65,100 to 65,300, leaving about 700 to 900 bytes under 66,000.
- **FR-015**: The parser is P0: `node scripts/bench.js` before and after, alternating main and branch, both tables in the PR, and a 50x repeat when a cell moves more than 5%.
- **FR-016**: `docs/LANGUAGE.md` MUST describe flows in section 9, `EVENTLINE-AXI.md` the `parse` table and the diagram, and the docs MUST stay one sentence per line with no em dashes.
- **FR-017**: New syntax and a new diagram, so the release is a minor version with a release note in the PR body; the version is set at merge.
- **FR-020**: These output changes are intended and listed in the PR, and nothing else changes:
  - the `link-target` message's "Choose one of: ..." list gains `flow`, in its four occurrences in `test/fixtures/guarantee/forms.json` and in `docs/LANGUAGE.md`'s `to` list (line 1137);
  - `test/guarantee.test.js` leaves `flow` out of `diagrams` and `ranges` when `model.flows` is empty, so every existing golden stays byte-identical apart from those four lines in `forms.json`; a new model with a flow in `test/fixtures/guarantee/models.js` pins `flow` in its own new golden, written on purpose with `UPDATE_GOLDENS=1`;
  - `diagrams` prints one more skip line, `skipped flow: No flows declared. ...`, for a model without a flow;
  - the parser's "A statement starts with ..." message names `flow`, so the two entries in `test/fixtures/guarantee/parse-errors.json` that hold it and the expectation in `test/extension-blocks.test.js` change;
  - the loop in `test/diagram.test.js` ("every kind and format renders ...", line 182) excludes `flow` alongside `contextmap`.

### Compatibility with #51 (scope names to their context)

- Today a step is a bare name, and names are global, so a step finds its element wherever it is defined.
- #51 would resolve a bare reference in its own context, then outside any context. A flow is outside every context, so under that rule alone every step defined in a context would stop resolving.
- This design stays compatible by fixing the flow rule now: a step resolves model-wide and is an error only when it matches more than one element. If #51 lands, flow steps keep that rule, and #51 adds the qualified form `Context.name` for a name that two contexts define. This PR does not add `Context.name`.

### Key Entities

- **Flow**: `{ name, description, steps, line, endLine }`, declared at the top level.
- **Step**: `{ name, kind, context, line }`; `kind` is `command`, `view`, `policy` or null, and `context` a context name or null.
- **Connection**: between two consecutive steps, the event or the policy that leads from one to the next, as the check found it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The folder model `test/fixtures/flows/`, a five-step flow across two contexts and two files, validates with no flow finding, and removing the policy between two steps yields exactly one gap finding at the right line. A flow whose last step is a command known only as a policy's target resolves it as a command and finds no gap.
- **SC-002**: Every model that parses on `main` parses to the same JSON on the branch, and every existing guarantee golden is unchanged except the lines FR-020 lists.
- **SC-003**: `site/eventline.js` stays at or under 66,000 bytes gzip, and the P0 bench shows no cell more than 5% slower after a 50x repeat.
- **SC-004**: `npm test` passes from the root.

## Assumptions

- "Slice" in the issue means a command, read model or named policy, the three things a step can name.
- Steps name elements, never events: events are how steps connect.
- Highlighting is UI only; it adds nothing to the language.
