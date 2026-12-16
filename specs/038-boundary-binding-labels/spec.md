# Feature Specification: Show each command's boundary binding on the board

**Feature Directory**: `specs/038-boundary-binding-labels`

**Created**: 2026-12-16

**Status**: Clarified

**Input**: User description: "Issue #67 (https://github.com/bytesbybrandon/eventline/issues/67): the board groups commands by boundary name and labels the entire group with the first command's key expression, so `b(id) in Order(otherId)` is drawn inside a group labelled `Order(id)` and `otherId` disappears from SVG, Mermaid and DOT. Preserve both stated key expressions, or use a neutral boundary-definition label and display the individual bindings. Do not imply that both commands use the first expression. Separate a boundary definition from each command's binding in the board representation, with no expression-equivalence inference, and preserve source selection and links while testing all three exporters."

## Reproduction on main (2026-12-16, eventline-axi 1.19.0 at `80ed5ab`)

The model from the issue still reproduces the problem:

```eventline
boundary Order(id)
user -> a(id) in Order(id) --[default]--> [order-created { id }]
user -> b(id) in Order(otherId) --[default]--> [order-updated { id }]
```

- The parser keeps both bindings: `parse -f json` gives `a` the boundary `{ name: "Order", args: "id" }` and `b` the boundary `{ name: "Order", args: "otherId" }`.
- `validate` reports only information findings (`command-inputs` and `unknown-actor` for each command); nothing mentions the bindings.
- `buildBoard` returns one group `{ id: "bnd:Order", label: "Order(id)" }` whose members are `cmd:a`, `evt:order-created`, `cmd:b` and `evt:order-updated`.
  The command boxes are labelled `a(id)` and `b(id)` with the sub-label `state change`.
- Mermaid draws `subgraph g0["Order(id)"]` around all four boxes, DOT draws `subgraph cluster_0 { label="Order(id)" ...}`, and the SVG contains the text `Order(id)` once; `otherId` appears in none of them.
- The `commands` listing has no boundary column and the `boundaries` listing shows the definition `Order` with params `id`, so neither shows a binding; the dataflow diagram draws no boundaries.

A second loss site exists when one command name is written twice with different bindings, which #62 made one shared command:

```eventline
boundary Order(id)
user -> a(id) in Order(id) --[default]--> [order-created { id }]
admin -> a(id) in Order(otherId) --[default]--> [order-updated { id }]
```

The board's `commandGroups` keeps only the first declaration's boundary (`if (!g.boundary && cmd.boundary)`), as `specs/034-repeated-command-actors` FR-006 states, so `otherId` is lost before the boundary groups are built.

The parser squashes the text inside the parentheses (`squash` in `lib/parser.js`): it trims the ends and collapses every inner run of whitespace to one space, so `Order( id )` gives `id` and `sorted(a,   b)` gives `sorted(a, b)`, while `sorted(a,b)` and `sorted(a, b)` stay different.
None of the 15 boundaries in `examples/`, the `eventline` blocks of `docs/` and `test/fixtures/` is bound with differing text by its commands, so no existing model is in the bug case.

The group id `bnd:<name>` is used by `lib/diagram/links.js` for source selection of a `boundary` line and for links between the event model and the deployment diagram's shard boxes, and appears in 8 guarantee goldens under `test/fixtures/guarantee/`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See every binding of a boundary on the board (Priority: P1)

A modeler writes two commands in one boundary with different key expressions and draws the event model.
Each command's stated binding is visible, and the board never implies that a command uses another command's expression.

**Why this priority**: the board drops `otherId` and attributes `Order(id)` to `b`, which breaks the rule that a diagram draws only what the model states.

**Independent Test**: Draw the reproduction model in SVG, Mermaid and DOT and check that `otherId` appears in each, attached to `b`, and that no label claims `Order(id)` for `b`.

**Acceptance Scenarios**:

1. **Given** the reproduction model, **When** the event model is drawn in SVG, Mermaid or DOT, **Then** `Order(otherId)` appears in the output on or for `b`, `Order(id)` appears on or for `a`, and no group label states a key expression that some member command does not state: the group is labelled `Order`, `a`'s sub-label is `state change · in Order(id)` and `b`'s is `state change · in Order(otherId)`.
2. **Given** a model whose commands all bind one boundary with identical text, **When** it is drawn in any format, **Then** the output is unchanged from main.
3. **Given** the reproduction model, **When** a playground user selects the `boundary Order(id)` line, or follows a link between the event model and a deployment shard, **Then** the selection and the link reach the same `Order` group as on main.

---

### User Story 2 - Keep each binding of a repeated command name (Priority: P2)

A modeler writes one command name twice, as #62 allows, with different bindings of one boundary, and both bindings stay visible.

**Why this priority**: the same loss happens one step earlier for a shared command, so fixing only the group label would leave this case silently wrong.

**Independent Test**: Draw the second reproduction model in all three formats and check that `otherId` appears.

**Acceptance Scenarios**:

1. **Given** the second reproduction model, **When** the event model is drawn in any format, **Then** the shared `a` card's sub-label is `state change · in Order(id) | Order(otherId)` and the group is labelled `Order`.
2. **Given** a shared command `a` declared first `in Order(id)` and then `in Payment(id)`, with other commands binding `Order` only as `Order(id)` and `Payment` only as `Payment(id)`, **When** the event model is drawn, **Then** the `a` card sits in the `Order` group, its sub-label is `state change · in Order(id) | Payment(id)`, and both the `Order` and `Payment` groups keep their labels `Order(id)` and `Payment(id)` as on main.

---

### Edge Cases

- A command bound to an undeclared boundary (`in Ghost(x)`), which has no definition to take a label from.
- Bindings that differ only in spacing inside a call (`sorted(a,b)` and `sorted(a, b)`): text is compared as the parser keeps it, so these differ; no equivalence is inferred.
- A binding with a different number of keys than the definition (`in Order(id, extra)` against `boundary Order(id)`): drawn as written; reporting it is #66, out of scope here.
- A boundary with a `@partition(shardKey=...)`, whose group sub-label `shard by <key>` must stay.
- A command that is `@planned`, whose sub-label is `planned` rather than its slice type.
- A shared command (#62) whose declarations name two different boundaries.
- A repeat box of a command, planned or not.
- Three or more commands with three distinct bindings of one boundary.

## Clarifications

### Session 2026-12-16

- Q: How should the boundary bracket look when the bindings differ? → A: One bracket, labelled with the boundary name alone only when the bindings differ; when every binding matches, the bracket stays as today (`Order(id)`), so `bnd:<name>`, its links and the goldens are unchanged.
- Q: Where is a command's binding drawn? → A: In the command's sub-label (the grey second line), such as `state change · in Order(otherId)`, which SVG, Mermaid and DOT already draw, so this does not depend on #64.
- Q: How does a shared command (#62) with different bindings show them? → A: One merged card listing each distinct binding in source order, such as `in Order(id) | Order(otherId)`; the card stays in its first boundary's group.
- Q: Is the binding part of a command's sub-label capped? → A: Yes, at 60 characters, cutting at a whole binding with ` | …`, following the existing caps of #63 and #64.
- Q: Does `validate` report commands that bind one boundary with different keys? → A: No new rule; differing keys are ordinary modelling, and the issue is about drawing.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The board MUST keep each command's stated boundary binding (`name` and `args` as the parser keeps them) separate from the boundary group, and MUST NOT label a group with a key expression that any member command does not state.
- **FR-002**: A binding's identity is its boundary name plus its `args` text after the parser's squash; two bindings are the same only when both are identical, and the board MUST NOT infer that differently written expressions are equal.
- **FR-003**: The distinct bindings of a boundary group are the distinct bindings to that group's boundary by its member cards, counting every declaration of a shared command (#62); a card's binding to another boundary does not count toward this group, nor toward that other boundary's group unless the card is a member of it.
  When a group has one distinct binding, the group id, label, members and every box except a card with more than one distinct binding of its own (FR-005) MUST stay as on main.
- **FR-004**: When a group has more than one distinct binding, the board MUST keep one group with id `bnd:<name>` and the same members as on main, labelled with the boundary name alone (such as `Order`), and every member command card MUST show its bindings in its sub-label.
  The group's `shard by <key>` sub-label stays.
- **FR-005**: A command card shows its own bindings (to any boundary) when its group has more than one distinct binding, or when the card itself has more than one distinct binding, such as a shared command whose declarations name two boundaries.
  The sub-label is then the existing sub-label (the slice type, or `planned`), then ` · in `, then each distinct binding written `Name(args)` in source order of first appearance, joined by ` | `, such as `state change · in Order(otherId)` or `state change · in Order(id) | Order(otherId)`.
  The binding part (after ` · in `) is capped at 60 characters, following the existing caps of #63 and #64: it keeps as many whole bindings, in order, as fit within 60 characters counting the trailing ` | …`, and always keeps the first binding whole even when it alone is longer.
  Repeat boxes never show a binding, planned or not: a repeat's sub-label stays `repeat` or `repeat · <original's sub-label without the binding part>`, so a planned repeat reads `repeat · planned` as on main.
  Any other card keeps its sub-label as on main.
- **FR-006**: The group id `bnd:<name>` MUST keep its meaning for `lib/diagram/links.js`: selecting a `boundary` line and following a deployment shard link reach the group for that boundary as on main.
- **FR-007**: SVG, Mermaid and DOT MUST each show every stated binding of the reproduction models, through the command sub-label they already draw; tests MUST check all three exporters and the board model the playground draws.
  In Mermaid and DOT the sub-label, which holds the binding, comes before the refusal lines that #64 adds to a command's label.
- **FR-008**: A shared command (#62) keeps one card that sits in the group of its first declaration that names a boundary, as `specs/034-repeated-command-actors` FR-006 states; it MUST record every declaration's binding so FR-003 and FR-005 can see them.
  `validate` gains no rule and no finding for differing bindings.
- **FR-009**: `docs/LANGUAGE.md` ("Primitive 4: Boundaries") MUST state how the board draws a boundary whose commands bind it with different keys.
- **FR-010**: The board functions changed (P0) MUST keep their budget blocks and show `node scripts/bench.js` before and after, and `site/eventline.js` MUST stay under 60,000 bytes gzip, as checked by `test/site.test.js` through `npm test`.

### Key Entities

- **Boundary definition**: `boundary Order(id)`, one per name, with its annotations; already `model.boundaries`.
- **Boundary binding**: a command's `in Order(otherId)`, `{ name, args }`; already `command.boundary`.
- **Boundary group**: the board's bracket `{ id: "bnd:<name>", label, kind: "boundary", members, sub }`, one per boundary name today.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For both reproduction models, `otherId` appears in a command sub-label in the SVG, Mermaid and DOT output, and no group label in any of them states `Order(id)` for a group that contains a command bound as `Order(otherId)`.
- **SC-002**: For every model in `examples/`, the docs and the test fixtures, the board, links and `validate` output are byte-identical to main, and the guarantee goldens do not change (none of them binds a boundary with differing text).
- **SC-003**: `parse + check + board` stays under 50 ms at 30 kB in `node scripts/bench.js`.

## Assumptions

- The parser already keeps every binding; the change is confined to the board (`lib/diagram/board.js`) and, only if the chosen placement needs it, the exporters.
- The `commands` listing, the dataflow diagram and the deployment diagram are out of scope: the first shows no boundaries, and the other two draw boundaries per definition, not per binding.
- Mermaid's `<i>` sub-labels write a raw `<` unescaped today; that is pre-existing and out of scope.
- Reporting a binding whose key count differs from the definition is #66 and out of scope.
- Overlap with parallel lanes: #64 (refusal guards in exports) also changes command notes and `lib/diagram/export.js`, so the chosen sub-label placement does not depend on #64, though both branches may touch `export.js` or `board.js`; #65 (default and guard validation) adds rules to `lib/rules/catalogue.js` and `docs/RULES.md`, which this feature does not touch because it adds no rule.
