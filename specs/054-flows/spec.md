# Feature Specification: Flows, a named series of steps across contexts

**Feature Directory**: `specs/054-flows`

**Created**: 2026-12-19

**Status**: Clarified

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
3. **Given** a flow with a step that names no command, read model or named policy, **When** `validate` runs, **Then** it reports a finding at that step, with the nearest name when one is close.
4. **Given** a folder model whose flow names steps defined in other files and contexts, **When** it is parsed, **Then** each step resolves and the finding lines point into the file that holds the flow.

---

### User Story 2 - List a model's flows (Priority: P1)

An agent reads `parse -f json` and sees each flow with its description and its steps, each step with what it is (command, read model or policy) and its context.

**Why this priority**: agents read the model through `parse`; a flow they cannot see does not exist for them.

**Independent Test**: Run `parse` in TOON, text and JSON on a model with one flow and on one with none.

**Acceptance Scenarios**:

1. **Given** a model with a flow, **When** `parse -f json` runs, **Then** the output has a `flows` list with `name`, `description`, `line` and `steps`, each step with `name`, `kind`, `context` (when it has one) and `line`.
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

1. **Given** a model with flows, **When** the modeler picks one, **Then** the board highlights that flow's step boxes and the event boxes that connect them, and picking "none" clears it.
2. **Given** a model with no flows, **When** the playground loads it, **Then** no flow picker appears.

---

### Edge Cases

- A flow with one step: valid, nothing to connect.
- A flow with no steps, `flow X {}`: a parse error.
- The same step twice in one flow, such as a retry: allowed; each pair is checked on its own.
- Two flows with the same name: a parse error, as for two workers.
- A step name that is both a command and a read model (the language allows that today), or a read model defined in two contexts (#51): the step is ambiguous and reported, never guessed.
- A command written in several blocks: one command, so one step; every block's events count.
- An unnamed policy cannot be a step, because a step names it; a named policy can (#33).
- `flow -> worker -> cmd()`, `flow { id } -> ...`, `flow --[g]--> ...` and `flow from [View] -> ...` keep their old meaning, a policy on an event named `flow`.
- A flow inside a context block: a parse error.
- Comments inside the step list, and a step list over several lines, parse and format as any other brace list.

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

- **FR-001**: `flow Name "description" { step, step, ... }` MUST declare a flow. The description string is optional. Steps are separated by commas and may span lines. Only `flow` followed by a name on the same line is a flow; every other form keeps its meaning as a policy on an event named `flow`.
- **FR-002**: A flow MUST be written outside any context block, like `system`; a flow inside a context is a parse error that says so. A flow crosses contexts, so it belongs to none.
- **FR-003**: A flow name MUST be unique among flows; a repeated name is a parse error naming the first line. A flow name lives apart from step names, because a flow is never a step.
- **FR-004**: Each step MUST be a bare name that resolves model-wide, across every context and every file of a folder model, to exactly one command, read model or named policy. Names are global today, so this is today's resolution. A name that matches nothing, or matches more than one element, is reported at `error` at the step's own line, with the nearest name when one is close.
- **FR-005**: `validate` MUST report, at `warn` in the core profile, each pair of consecutive steps that do not connect under the strict adjacency rule in Clarifications, with a message of the form `flow PlaceOrder: nothing connects checkout to chargeCard`, and, when nothing in the model leads to the later step at all, `flow PlaceOrder: nothing triggers reserveStock`.
- **FR-006**: The new rules MUST be in `lib/rules/catalogue.js` with an example, and `docs/RULES.md` regenerated with `node scripts/build-rules-doc.js`.
- **FR-007**: `Model` MUST hold `flows`, and `toJSON` MUST include a `flows` key only when the model has a flow, so every existing golden and JSON output stays the same. The formatter's safety check reads `toJSON`, so it then sees a changed or dropped step.
- **FR-008**: `parse` MUST print a `flows` table (`name, steps, description`) in TOON and text when the model has a flow; the counts block does not change.
- **FR-009**: `lib/keywords.js` MUST list `flow` with its shape, so the playground highlighter, editor completion and docs grammar follow it, and the parser's "A statement starts with ..." error MUST name it.
- **FR-010**: The formatter MUST lay out a flow block like any brace block, and a fixture with a multi-line flow MUST be covered by its acceptance test.
- **FR-011**: The flow diagram MUST draw only what the model states: step boxes and the connections the check found; a gap is never drawn as an arrow. It is a new diagram kind `flow` that draws every flow of the model, one row per flow, step boxes in flow order with each step's context, and an arrow between consecutive steps labelled with the event or policy that connects them. A model with no flow has nothing to draw: `diagram flow` reports that, as `contextmap` does for a model with no contexts, and `diagrams` skips it. `flow` joins the diagram kinds everywhere they are listed, the playground's diagram picker included.
- **FR-012**: Links MUST connect a flow's steps across compositions: with `--links`, each step box on the flow diagram opens the same element on the event model board, and each board box that is a step opens its flow. `@link to="flow"` MUST be accepted wherever `to=` names a diagram, and `link-target` checks it.
- **FR-013**: The playground's event model board MUST offer a flow picker when the model has flows; picking a flow highlights its step boxes and the event boxes that connect them and dims the rest, and picking none clears it. The modeling app and the CLI do not highlight.
- **FR-014**: The library path from `lib/index.js` MUST stay pure, and `site/eventline.js` MUST stay at or under 66,000 bytes gzip. The budget rises from 64,000 to 66,000 in `test/site.test.js`, `PERFORMANCE-STANDARDS.md`, `docs/ARCHITECTURE.md` and Principle IV of `specs/constitution.md` (a minor constitution version), by owner decision; the PR reports the bundle's gzip size before and after and the reason for the raise.
- **FR-015**: The parser is P0: `node scripts/bench.js` before and after, alternating main and branch, both tables in the PR, and a 50x repeat when a cell moves more than 5%.
- **FR-016**: `docs/LANGUAGE.md` MUST describe flows in section 9, `EVENTLINE-AXI.md` the `parse` table and the diagram, and the docs MUST stay one sentence per line with no em dashes.
- **FR-017**: New syntax and a new diagram, so the release is a minor version with a release note in the PR body; the version is set at merge.
- **FR-018**: A flow MUST be one path; there is no syntax for alternatives.

### Compatibility with #51 (scope names to their context)

- Today a step is a bare name, and names are global, so a step finds its element wherever it is defined.
- #51 would resolve a bare reference in its own context, then outside any context. A flow is outside every context, so under that rule alone every step defined in a context would stop resolving.
- This design stays compatible by fixing the flow rule now: a step resolves model-wide and is an error only when it matches more than one element. If #51 lands, flow steps keep that rule, and #51 adds the qualified form `Context.name` for a name that two contexts define. This PR does not add `Context.name`.

### Key Entities

- **Flow**: `{ name, description, steps, line, endLine }`, declared at the top level.
- **Step**: `{ name, line }` as written; the check and the outputs resolve it to `{ kind: command | view | policy, context }`.
- **Connection**: between two consecutive steps, the event or the policy that leads from one to the next, as the check found it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A folder model with a five-step flow across two contexts and two files validates with no flow finding, and removing the policy between two steps yields exactly one gap finding at the right line.
- **SC-002**: Every model that parses on `main` parses to the same JSON on the branch, and every existing golden is unchanged.
- **SC-003**: `site/eventline.js` stays at or under 66,000 bytes gzip, and the P0 bench shows no cell more than 5% slower after a 50x repeat.
- **SC-004**: `npm test` passes from the root.

## Assumptions

- "Slice" in the issue means a command, read model or named policy, the three things a step can name.
- Steps name elements, never events: events are how steps connect.
- Highlighting is UI only; it adds nothing to the language.
