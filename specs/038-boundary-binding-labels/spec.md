# Feature Specification: Show each command's boundary binding on the board

**Feature Directory**: `specs/038-boundary-binding-labels`

**Created**: 2026-12-16

**Status**: Draft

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

The parser trims the text inside the parentheses (`Order( id )` gives `id`) and keeps it otherwise as written (`sorted(a,b)` and `sorted(a, b)` stay different).
None of the 15 boundaries in `examples/`, the `eventline` blocks of `docs/` and `test/fixtures/` is bound with differing text by its commands, so no existing model is in the bug case.

The group id `bnd:<name>` is used by `lib/diagram/links.js` for source selection of a `boundary` line and for links between the event model and the deployment diagram's shard boxes, and appears in three guarantee goldens.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See every binding of a boundary on the board (Priority: P1)

A modeler writes two commands in one boundary with different key expressions and draws the event model.
Each command's stated binding is visible, and the board never implies that a command uses another command's expression.

**Why this priority**: the board drops `otherId` and attributes `Order(id)` to `b`, which breaks the rule that a diagram draws only what the model states.

**Independent Test**: Draw the reproduction model in SVG, Mermaid and DOT and check that `otherId` appears in each, attached to `b`, and that no label claims `Order(id)` for `b`.

**Acceptance Scenarios**:

1. **Given** the reproduction model, **When** the event model is drawn in SVG, Mermaid or DOT, **Then** `Order(otherId)` appears in the output on or for `b`, `Order(id)` appears on or for `a`, and no group label states a key expression that some member command does not state. [NEEDS CLARIFICATION: group shape and label, see Q1; where the binding is drawn, see Q2]
2. **Given** a model whose commands all bind one boundary with identical text, **When** it is drawn in any format, **Then** the output is unchanged from main.
3. **Given** the reproduction model, **When** a playground user selects the `boundary Order(id)` line, or follows a link between the event model and a deployment shard, **Then** the selection and the link reach the same `Order` group as on main.

---

### User Story 2 - Keep each binding of a repeated command name (Priority: P2)

A modeler writes one command name twice, as #62 allows, with different bindings of one boundary, and both bindings stay visible.

**Why this priority**: the same loss happens one step earlier for a shared command, so fixing only the group label would leave this case silently wrong.

**Independent Test**: Draw the second reproduction model in all three formats and check that `otherId` appears.

**Acceptance Scenarios**:

1. **Given** the second reproduction model, **When** the event model is drawn in any format, **Then** both `Order(id)` and `Order(otherId)` appear for the shared `a` command. [NEEDS CLARIFICATION: how a shared command shows several bindings, see Q3]

---

### Edge Cases

- A command bound to an undeclared boundary (`in Ghost(x)`), which has no definition to take a label from.
- Bindings that differ only in spacing inside a call (`sorted(a,b)` and `sorted(a, b)`): text is compared as the parser keeps it, so these differ; no equivalence is inferred.
- A binding with a different number of keys than the definition (`in Order(id, extra)` against `boundary Order(id)`): drawn as written; whether it is reported is out of scope.
- A boundary with a `@partition(shardKey=...)`, whose group sub-label `shard by <key>` must stay.
- A command that is `@planned`, whose sub-label is `planned` rather than its slice type.
- A shared command (#62) whose declarations name two different boundaries.
- Three or more commands with three distinct bindings of one boundary.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The board MUST keep each command's stated boundary binding (`name` and `args` as the parser keeps them) separate from the boundary group, and MUST NOT label a group with a key expression that any member command does not state.
- **FR-002**: Two bindings are the same only when their `args` text is identical as the parser keeps it; the board MUST NOT infer that differently written expressions are equal.
- **FR-003**: When every command in a boundary group states the same binding text, the group id, label, members and every box MUST stay as on main.
  [NEEDS CLARIFICATION: see Q1; under the recommended option this holds, under the "always neutral" option it does not]
- **FR-004**: When the commands in one boundary group state different binding text, the board MUST draw [NEEDS CLARIFICATION: Q1, one group labelled with the boundary name alone, or one group per distinct binding] and MUST show each command's binding [NEEDS CLARIFICATION: Q2, in the command's sub-label, its box label, or a note line].
- **FR-005**: The group id `bnd:<name>` MUST keep its meaning for `lib/diagram/links.js`: selecting a `boundary` line and following a deployment shard link reach the group for that boundary as on main.
- **FR-006**: SVG, Mermaid and DOT MUST each show every stated binding of the reproduction models; tests MUST check all three exporters and the board model the playground draws.
- **FR-007**: A shared command (#62) whose declarations bind one boundary with different text MUST show every distinct binding in source order. [NEEDS CLARIFICATION: Q3]
- **FR-008**: `validate` [NEEDS CLARIFICATION: Q4, gains no finding, or gains a finding for differing bindings].
- **FR-009**: `docs/LANGUAGE.md` ("Primitive 4: Boundaries") MUST state how the board draws a boundary whose commands bind it with different keys.
- **FR-010**: The board functions changed (P0) MUST keep their budget blocks and show `node scripts/bench.js` before and after, and `site/eventline.js` MUST stay under 60,000 bytes gzip.

### Key Entities

- **Boundary definition**: `boundary Order(id)`, one per name, with its annotations; already `model.boundaries`.
- **Boundary binding**: a command's `in Order(otherId)`, `{ name, args }`; already `command.boundary`.
- **Boundary group**: the board's bracket `{ id: "bnd:<name>", label, kind: "boundary", members, sub }`, one per boundary name today.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For both reproduction models, `otherId` appears in the SVG, Mermaid and DOT output, and no group label in any of them states `Order(id)` for a group that contains a command bound as `Order(otherId)`.
- **SC-002**: For every model in `examples/`, the docs and the test fixtures, the board, links and `validate` output are byte-identical to main, and the guarantee goldens do not change (none of them binds a boundary with differing text).
- **SC-003**: `parse + check + board` stays under 50 ms at 30 kB in `node scripts/bench.js`.

## Assumptions

- The parser already keeps every binding; the change is confined to the board (`lib/diagram/board.js`) and, only if the chosen placement needs it, the exporters.
- The `commands` listing, the dataflow diagram and the deployment diagram are out of scope: the first shows no boundaries, and the other two draw boundaries per definition, not per binding.
- Reporting a binding whose key count differs from the definition is out of scope and can be a follow-up issue.
- Overlap with parallel lanes: #64 (refusal guards in exports) also changes command notes and `lib/diagram/export.js`, so a binding drawn as a note line would depend on #64; #65 (default and guard validation) adds rules to `lib/rules/catalogue.js` and `docs/RULES.md`, which a new rule here would also touch.
