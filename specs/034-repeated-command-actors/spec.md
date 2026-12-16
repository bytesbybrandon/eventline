# Feature Specification: Keep every actor when command names repeat outside contexts

**Feature Directory**: `specs/034-repeated-command-actors`

**Created**: 2026-12-16

**Status**: Clarified

**Input**: User description: "Issue #62 (https://github.com/bytesbybrandon/eventline/issues/62): two commands with the same name but different actors parse separately, then collapse into the first actor and command on the board; Mermaid, DOT and SVG share the graph. Keep both callers and their source ranges, or report incompatible declarations explicitly. Do not attribute one caller's output to another caller's declaration. Use one explicit command identity in grouping, node IDs, policy resolution, dependencies and links, and keep existing IDs for unambiguous models where possible."

## Reproduction on main (2026-12-16, eventline-axi 1.18.0)

The model from the issue still reproduces the problem:

```eventline
alice -> save(id) --[default]--> [item-saved { id }]
bob -> save(other) --[default]--> [other-saved { other }]
```

- `validate` exits 0 under `core`, `workshop`, `eventmodeling` and `slicerm`, with only information findings (`command-inputs`, `unknown-actor`, `boundaries`, and `slice-no-scenario` reporting "1 of 1 commands").
  No rule reports the repeated name.
- The board has one `actor:save` box labelled `alice` and one `cmd:save` box labelled `save(id)`.
  `item-saved` and `other-saved` both hang from it, and `bob`, `(other)` and line 2's source range are lost.
  SVG, Mermaid and DOT draw the same graph.
- The dataflow diagram draws one `save()` box with both `alice` and `bob` as callers, each arrow labelled with its own parameters.
- `deps <file> save` reports one command that records both events.
- The same loss happens for one actor with two parameter lists (`alice -> save(id)` and `alice -> save(other)`): the board shows only `save(id)`.

The board keeps two command groups internally (keyed by lowercased actor and name), but names their boxes `actor:<command>` and `cmd:<command>`, and the second group reuses the first group's boxes.
Command identity is written three ways today: by bare name (`deps`, `rejection-uncovered`, links, policy targets, dataflow), by `actor>name` with the actor's case kept (`missing-default`), and by lowercased actor and name (the board).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See every caller of a repeated command name on the board (Priority: P1)

A modeler writes two commands with the same name and different actors, outside any context, and draws the event model.
Every actor appears, and each recorded event hangs from the command declaration that records it.

**Why this priority**: the board silently drops an actor and attributes one caller's output to another caller's declaration, which breaks the rule that a diagram draws what the model states.

**Independent Test**: Draw the reproduction model in SVG, Mermaid and DOT and check that `bob` and `(other)` appear and `other-saved` is not attributed to `alice -> save(id)`.

**Acceptance Scenarios**:

1. **Given** the reproduction model, **When** the event model is drawn in any format, **Then** both `alice` and `bob` appear, the source ranges of both lines are kept, and each event's arrow leads back to the declaration that records it, through one shared `save` command box that has an actor box per caller.
2. **Given** a model where the same actor writes the same command twice with the same parameters (the documented "repeated block" variant), **When** it is drawn, **Then** the output is unchanged from main.
3. **Given** a model with no repeated command names, **When** it is drawn in any format, **Then** every box id, label and arrow is unchanged from main.

---

### User Story 2 - Be told when a repeated name is a mistake (Priority: P1)

A modeler who repeats a command name with a different parameter list sees a finding or error that names both lines.

**Why this priority**: the issue asks that incompatible declarations be reported explicitly rather than silently merged.

**Independent Test**: Validate the reproduction model and the same-actor different-parameters model.

**Acceptance Scenarios**:

1. **Given** two declarations of one command name with different parameter lists, **When** `validate` runs, **Then** a new warn finding `command-signature-mismatch` is reported under every rule set, and its message names both lines.
2. **Given** two declarations of one command name by different actors with the same parameter list, **When** `validate` runs, **Then** no signature finding is reported, and the board draws one shared command with both callers.

---

### User Story 3 - Name one command consistently across tools (Priority: P2)

An agent asks `deps` about a command, follows a link from the dataflow diagram to the board, or reads a policy that issues the command, and each tool treats a repeated name the same way.

**Why this priority**: the issue asks for one command identity in grouping, node IDs, policy resolution, dependencies and links; today each tool uses its own.

**Independent Test**: For the reproduction model, compare `deps save`, the board ids, the dataflow ids and the link index.

**Acceptance Scenarios**:

1. **Given** the reproduction model, **When** `deps <file> save` runs, **Then** it reports one command whose outputs are both events, as today.
2. **Given** a policy that issues `save(...)` in a model with two `save` declarations, **When** the board is drawn, **Then** the policy's arrow reaches the one shared `cmd:save` box.
3. **Given** a link from a dataflow `save` box, **When** it is followed, **Then** it reaches a board box for the same command.

---

### Edge Cases

- Actor names that differ only by case (`Alice` and `alice`) on one command name.
- A repeated name where one declaration is `@planned` and the other is not.
- A repeated name where the declarations sit in different boundaries.
- A repeated name where one caller is an `external` system and the other a person (translation and state change slices).
- A repeated name inside one context, or in two contexts; these stay with #51 and are out of scope here, but the behaviour chosen must not contradict #51's proposal.
- A scenario under one of the declarations whose `when` step names the command.

## Clarifications

### Session 2026-12-16

- Q: Are repeated command names across actors one shared command with several callers, two distinct commands, or a mistake? → A: One shared command with several callers. This also settles commands for #51: inside one scope, a command name declared by several actors is one command, not a clash.
- Q: What happens to two declarations of one name with different parameter lists? → A: A new warn rule names both lines; each caller's parameters show on its trigger arrow, and the command box keeps the first list.
- Q: What box ids do repeated names get? → A: `cmd:<name>` and the first `actor:<name>` stay; each later caller gets `actor:<name>@<actor-slug>`.
- Q: Which declaration does a policy that issues a repeated name reach? → A: The one shared command.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The parser and checks MUST treat command declarations with one name and different actors as one shared command with several callers: one command box, one actor box per distinct caller (actors compared without case), and the branches, facts and source ranges of every declaration.
- **FR-002**: Every diagram format of the event model (SVG, Mermaid, DOT, and the board model the playground draws) MUST show every actor that issues a command and MUST keep every declaration's source range.
- **FR-003**: Each recorded event's arrow MUST lead to the declaration, or the shared command, that records it; no event may be attributed to a declaration that does not record it.
- **FR-004**: Two declarations of one command name with different parameter lists MUST produce one `warn` finding from a new rule `command-signature-mismatch` that names the first declaration's line and the differing line, for both the same actor and different actors; the command box keeps the first declaration's parameter list, and each caller's trigger arrow shows that caller's own parameters when they differ from the box's.
- **FR-005**: One command identity MUST be used for grouping and node ids on the board, node ids on the dataflow diagram, the cross-diagram link index, policy targets, `deps`, and the rules that look commands up (`missing-default`, `rejection-uncovered`, `scenario-then-mismatch`, `slice-no-scenario`).
- **FR-006**: Box ids for models with no repeated command name MUST stay as on main (`cmd:<name>`, `actor:<name>`); a repeated name keeps `cmd:<name>`, its first caller keeps `actor:<name>`, and each later distinct caller gets `actor:<name>@<actor-slug>`, where the slug is the lowercased actor name with every run of other characters replaced by `-` (the `slug` in `lib/diagram/links.js`).
- **FR-007**: A policy rule that issues a repeated command name MUST reach the one shared command box.
- **FR-008**: `docs/LANGUAGE.md` ("Strings, comments and repeated blocks") MUST state what a repeated command name means across actors and parameter lists, and any new or changed rule MUST be in `lib/rules/catalogue.js` with `docs/RULES.md` regenerated.
- **FR-009**: The change MUST NOT touch name scoping by context (#51), and MUST stay compatible with #51; for commands, several actors declaring one name in one scope is one shared command, which #51 must keep.
- **FR-010**: The board functions changed (P0) MUST keep their budget blocks and show `node scripts/bench.js` before and after, and `site/eventline.js` MUST stay under 60,000 bytes gzip.

### Key Entities

- **Command declaration**: `{ actor, name, params, line, endLine, branches, on, from, ... }`, one per written block, already in the parsed model.
- **Command identity**: the key that tells two declarations apart or groups them, settled as the command name; the caller (actor compared without case) only tells actor boxes apart.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For the reproduction model, the board in every format shows `alice`, `bob`, `save(id)` and `save(other)` information, and neither event is attributed to the wrong declaration.
- **SC-002**: For every model in `examples/`, the docs and the test fixtures, which contain no command name repeated across actors or parameter lists, the board, dataflow, links and `validate` output are byte-identical to main, and the guarantee goldens do not change.
- **SC-003**: A repeated name with different parameter lists produces exactly one `command-signature-mismatch` warning per differing declaration under every rule set, and identical parameter lists produce none.
- **SC-004**: `parse + check + board` stays under 50 ms at 30 kB in `node scripts/bench.js`.

## Assumptions

- Commands outside contexts are in scope; scoping by context stays with #51.
- The same actor writing the same command with the same parameters twice stays one command with more branches, as `docs/LANGUAGE.md` documents today.
