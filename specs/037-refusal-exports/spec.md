# Feature Specification: Show which guard produces each refusal in every board export

**Feature Directory**: `specs/037-refusal-exports`

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "Issue #64 (https://github.com/bytesbybrandon/eventline/issues/64): Show refusal guards and codes consistently in board exports. The board drops the condition that selects each refusal; text exporters drop the refusal codes as well. Show which guard produces each refusal in SVG, Mermaid and DOT. Keep refusals distinct from events, since `reject CODE` records nothing. A command note is sufficient if it preserves the guard-to-code mapping; no synthetic domain event is needed. Test multiple refusals and a normal event branch in every format."

## Today's behavior

Measured on 2026-12-16 in this copy, on main at eventline-axi 1.19.0 (80ed5ab), with the issue's model `user -> choose(id) --[bad]--> reject INVALID --[worse]--> reject BLOCKED --[default]--> [choice-made { id }]`.

1. `parse` keeps both refusing branches with their guards (`bad` with `INVALID`, `worse` with `BLOCKED`), and `validate -f json` exits 0 with info findings only (`command-inputs`, `unknown-actor`, `boundaries`).
2. The board (the JSON that `buildBoard` returns and the guarantee goldens store) gives `cmd:choose` the single note `rejects INVALID, BLOCKED`.
   The guards `bad` and `worse` appear nowhere in the board.
3. The SVG draws that note under the command box: `rejects INVALID, BLOCKED`, with no guard.
4. Mermaid and DOT show neither code nor guard.
   `boardToGraph` copies each box's label and sub-label but not its notes, so every command note is dropped from both text formats.
   Both draw only `user`, `choose(id) / state change` and `choice-made`.
5. Events keep their guard today: adding `--[vip]--> [vip-chosen { id }]` gives the `vip-chosen` box the sub-label `if vip` in the board, SVG, Mermaid and DOT, so only refusals lose the condition.
6. The note lists each code once in branch order and is merged across every declaration that shares the command box.
   For `user -> choose(id) --[bad]--> reject INVALID --[also bad]--> reject INVALID --[default]--> reject NOPE` plus `admin -> choose(id) --[worse]--> reject BLOCKED --[default]--> [choice-made { id }]`, the note reads `rejects INVALID, NOPE, BLOCKED`, which hides that `INVALID` has two guards and that `NOPE` is the default route.
7. The whole note is clipped at 40 characters, so a model with several codes already loses some of them.
8. The shipped models that refuse are `examples/billing.dsl` (also `site/examples/billing.dsl`), `examples/swipe-right.dsl`, `examples/username.dsl`, `test/fixtures/guarantee/forms.dsl` and code blocks in `docs/LANGUAGE.md` and `docs/CONSISTENCY.md`.
   Of the 29 complete models among tracked `.dsl` files and docs `eventline` blocks, 15 have a refusal note today.
   Their guarantee goldens `example-billing.json`, `example-swipe-right.json`, `example-username.json` and `forms.json` record the guard-less note, for example `rejects TAKEN` where the guard is `count(username-claimed) > 0`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See which guard produces each refusal on the board (Priority: P1)

A modeler writes a command with several refusing branches and a normal event branch.
The board and its SVG show, for every refusal code, the guard or guards that produce it, so a reader can tell which condition leads to which code without opening the model text.

**Why this priority**: the board is the primary view, and today it drops every refusal guard.

**Independent Test**: Draw the issue's model as SVG and confirm `INVALID` appears with `bad` and `BLOCKED` with `worse`, and `choice-made` stays an event box.

**Acceptance Scenarios**:

1. **Given** the issue's model, **When** the board is built, **Then** the `cmd:choose` notes pair `INVALID` with `bad` and `BLOCKED` with `worse`, in branch order (FR-001, FR-002).
2. **Given** the issue's model, **When** it is drawn as SVG, **Then** both pairs are readable under the command box, and `choice-made` is the only event box (FR-001, FR-005).
3. **Given** one code produced by two guards, **When** the board is built, **Then** that code shows both guards, once, at the code's first place (FR-003).
4. **Given** `examples/username.dsl`, **When** the board is built, **Then** `TAKEN` shows its guard `count(username-claimed) > 0` (FR-001).

---

### User Story 2 - Keep refusals in Mermaid and DOT (Priority: P1)

A modeler exports the event model diagram to Mermaid or DOT to paste into a document or another tool.
Every refusal code and the guard that produces it survive the export, and refusals still do not look like events.

**Why this priority**: the issue's second half; today the text formats drop refusals entirely.

**Independent Test**: Export the issue's model as Mermaid and as DOT and confirm `INVALID`, `bad`, `BLOCKED` and `worse` appear and no event node is added for either code.

**Acceptance Scenarios**:

1. **Given** the issue's model, **When** it is exported as Mermaid or DOT, **Then** both code-and-guard pairs appear [NEEDS CLARIFICATION: Q2, where in the Mermaid and DOT output the refusals appear], and the output has exactly three nodes from today plus none styled as events (FR-004, FR-005).
2. **Given** a model with refusals and a guarded event branch, **When** it is exported in every format, **Then** the event keeps its `if <guard>` condition as today and the refusals keep theirs (FR-004, FR-006).

---

### Edge Cases

- A command with no refusing branch: board, SVG, Mermaid and DOT output stay byte-identical to main at 80ed5ab (FR-006).
- One code from two or more guards: one entry for the code listing every guard, joined by ` · ` as #63 does for events (FR-003).
- A refusal on the default route (which `default-rejects` already warns about): shown with the word `default`, last among that code's guards, as #63 does for events; when the default route is the only route to that code the entry shows the code alone, as today (FR-003).
- A command box shared by several declarations (same-name blocks, and same-name commands from different actors): its refusals are gathered from all of them in declaration order, then branch order, as today's note is (FR-002).
- Two guards whose text matches only after clipping stay two guards (FR-007).
- An `always` group never refuses, so it adds nothing to the refusals.
- Long guards and many codes: cut by the length rule (FR-008) [NEEDS CLARIFICATION: Q4].
- Overlap with #65: a model with duplicate guards, duplicate defaults or an empty guard draws whatever the parser keeps; this feature neither checks nor merges branches beyond the dedup in FR-003.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The board MUST record, for every refusal code a command box can produce, the guards of the branches that produce it, and the SVG MUST draw them under the command box [NEEDS CLARIFICATION: Q1, the notation for a code and its guards].
- **FR-002**: Refusal codes MUST be listed in declaration order, then branch order, each code once at its first place, as the note lists them today.
- **FR-003**: A code produced by several guards MUST list each distinct guard once, in branch order, joined by ` · `, with `default` once and last when the default route also produces it; a code produced only by the default route MUST show the code alone.
- **FR-004**: Mermaid and DOT output for the event model MUST carry every refusal code with its guards [NEEDS CLARIFICATION: Q2, the form; Q3, whether other command notes travel with them].
- **FR-005**: No refusal MUST become an event node, an event-styled node or an arrow into an event; refusals stay notes of their command (or the form chosen in Q2), because `reject CODE` records nothing.
- **FR-006**: A model with no refusing branch MUST produce byte-identical board, SVG, Mermaid and DOT output to main at 80ed5ab [NEEDS CLARIFICATION: Q3 may widen the set of changed models].
- **FR-007**: Guards MUST be compared by their full text before any clipping, so two distinct guards never merge because their clipped text is equal.
- **FR-008**: Each refusal entry MUST fit a stated character cap, cutting guards from the end with a visible `…` and never cutting the code or `default` [NEEDS CLARIFICATION: Q4, the caps].
- **FR-009**: Box ids MUST stay as today, so links and anchors into the board keep working.
- **FR-010**: The parsed model, `parse -f json`, `validate` findings and the rule catalogue MUST NOT change.
- **FR-011**: The guarantee goldens that change MUST be only those whose models refuse: `example-billing.json`, `example-swipe-right.json`, `example-username.json` and `forms.json`; the PR MUST explain each, and MUST note that the docs site boards drawn from refusing code blocks in `docs/LANGUAGE.md` and `docs/CONSISTENCY.md` change.
- **FR-012**: `docs/LANGUAGE.md` MUST say how a refusal and its guard are drawn on the board and in Mermaid and DOT, beside the existing sentence that `reject CODE` refuses the command and records nothing, one sentence per line, no em dashes.
- **FR-013**: Tests MUST cover the issue's model plus a guarded event branch in the board, SVG, Mermaid and DOT, one code from two guards, and a default-route refusal.
- **FR-014**: The browser bundle `site/eventline.js` MUST stay under the 60,000-byte gzip budget, and the board MUST stay within its P0 budget (parse, check and board under 50 ms at 30 kB).

### Key Entities

- **Refusal**: one code a command box can produce with `reject CODE`, together with the full text of every guard whose branch produces it, and whether the default route produces it.
  It records nothing, so it is never an event.
- **Command note**: a line of text under a command box on the board; today `translates from`, `checks`, `rejects`, append and response notes; the SVG draws them and Mermaid and DOT drop them.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For the issue's model, `bad` and `INVALID`, and `worse` and `BLOCKED`, each appear as a pair in SVG, Mermaid and DOT output.
- **SC-002**: For the issue's model, Mermaid and DOT have the same nodes and arrows as today, apart from the refusal text Q2 adds.
- **SC-003**: Every model with no refusing branch gives byte-identical output to main at 80ed5ab in all formats (subject to Q3).
- **SC-004**: All existing tests pass, apart from the four refusing goldens regenerated on purpose and the `rejects` note assertions in `test/append-condition.test.js` and `test/syntax.test.js` updated to the new notation.

## Assumptions

- Refusals keep living in the command box's notes; no new box kind, lane or legend entry is added to the SVG board.
- The change is a board and export change only, and ships as a patch release; the release note goes in the PR body.
- #67 (boundary binding labels) may also change `boardToGraph` and `lib/diagram/export.js`; whichever lands second rebases.
- #65 (default and guard validation) changes findings only; this feature draws the branches the parser keeps.

## Open questions for the owner

- **Q1** Notation on the command box.
- **Q2** Form of refusals in Mermaid and DOT.
- **Q3** Whether Mermaid and DOT gain only refusals or every command note.
- **Q4** Length caps for a refusal entry.
