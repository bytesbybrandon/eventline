# Feature Specification: Carry box notes into Mermaid and DOT, and escape Mermaid labels

**Feature Directory**: `specs/041-export-notes`

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "Issue #145 (https://github.com/bytesbybrandon/eventline/issues/145): Mermaid and DOT exports of the event model drop every box note that the SVG board draws; `boardToGraph` copies each box's label and sub-label but not its `notes`. Reuse the #64 path: append the notes as extra label lines after the sub-label, with the same text as the board, decide whether every note travels, and update the goldens on purpose. Folded in, issue #146 (https://github.com/bytesbybrandon/eventline/issues/146): Mermaid labels escape only `\"` and `#`, so a raw `<`, `>` or `&` reaches Mermaid's HTML labels; write them as Mermaid entity codes (`#lt;`, `#gt;`, `#amp;`) in `ql` for every label kind, in the event model and the system diagrams, and test one label of each kind."

## Today's behavior

Measured on 2026-12-16 in this copy, on main at eventline-axi 1.20.0 (910ae31), which already has #64 (refusal lines) and #67 (boundary bindings in the sub-label).

1. `boardToGraph` in `lib/diagram/board.js` copies each box's `id`, `label`, `kind`, `sub` and, since #64, `refusals`; it drops `notes`.
2. Only command boxes and read model boxes carry `notes`.
   Command notes are `translates from <system>` (clipped to 30), `checks <facts>` (not clipped; the SVG wraps it at 40 characters), the append and `@conflict` note such as `append #pair; retry 3`, and response notes such as `returns Match | swiped-right + position`.
   Read model notes are `from <facts nothing records>` (clipped to 40), `read in <triggers>` (clipped to 36) and `awaits <commands>` (clipped to 40).
   Policy boxes always have empty `notes`; event, actor and repeat boxes have none.
3. The SVG draws the notes in this order (`noteLines` in `lib/diagram/geometry.js`): `translates from`, `checks`, the refusal lines, then append and response notes.
4. Across the tracked `.dsl` files, the boards carry 32 notes (19 `checks`, 7 `from`, 2 `retry`, 2 `returns`, 1 `append`, 1 `awaits`), and none of the 32 appears in the Mermaid output.
   The longest is 59 characters; the most lines on one box, counting refusals, is 3.
   No tracked `.dsl` file has a box with both refusals and a `translates from` or `checks` note.
5. `examples/swipe-right.dsl` exports today as `n1["swipeRight(swiperId, targetId)<br/><i>state change</i><br/>rejects DAILY_LIMIT if count(today) >= 100"]` and `n4["Matches(swiperId)<br/><i>state view</i>"]`; the board notes `append #pair; retry 3`, `returns Match | swiped-right + position` and `awaits swipeRight` are lost, and DOT loses the same notes.
6. With #146's model (`user -> a(id) --[x < 3 & y]--> [a-done { id }] --[default]--> [b-done { id }]`), Mermaid writes `n2["a-done<br/><i>if x < 3 & y</i>"]`, raw `<` and `&` inside an HTML label.
   The refusal line above also carries a raw `>`.
   DOT writes `n2 [label="a-done\nif x < 3 & y" ...]`, which is correct: a quoted DOT string is plain text.
7. The guarantee goldens (`test/fixtures/guarantee/*.json`) store the board and the system diagram graphs, not Mermaid or DOT text.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Keep box notes in Mermaid and DOT (Priority: P1)

A modeler exports the event model to Mermaid or DOT to paste into a document or another tool.
The notes the SVG board draws under command and read model boxes survive the export, with the same text, so the exported diagram says what the board says.

**Why this priority**: the issue's whole ask; 27 of 29 complete models lose a note today.

**Independent Test**: Export `examples/swipe-right.dsl` as Mermaid and as DOT and confirm `append #pair; retry 3`, `returns Match | swiped-right + position` and `awaits swipeRight` appear in the label of their own node.

**Acceptance Scenarios**:

1. **Given** `examples/swipe-right.dsl`, **When** it is exported as Mermaid or DOT, **Then** the `swipeRight(swiperId, targetId)` node's label is its label, its sub-label, then one line per note and refusal in the order of FR-003, and the output has the same nodes and arrows as today (FR-001, FR-003, FR-005).
2. **Given** a read model with facts nothing records, a trigger and an await, **When** it is exported, **Then** its `from`, `read in` and `awaits` lines appear in its node's label, with the board's text (FR-001, FR-002).
3. **Given** a command with `translates from`, `checks`, a refusal, an append note and a response, **When** it is exported, **Then** all five lines appear in the order of FR-003 (FR-003).

---

### User Story 2 - Mermaid labels show `<`, `>` and `&` as written (Priority: P1)

A modeler writes a guard, a label or a note that contains `<`, `>` or `&`.
The Mermaid export shows those characters as text, instead of handing them to Mermaid as HTML markup.

**Why this priority**: the folded-in issue #146; the notes in US1 add more labels that can carry these characters.

**Independent Test**: Export #146's model as Mermaid and confirm `n2["a-done<br/><i>if x #lt; 3 #amp; y</i>"]`.

**Acceptance Scenarios**:

1. **Given** #146's model, **When** it is exported as Mermaid, **Then** the `a-done` node is `n2["a-done<br/><i>if x #lt; 3 #amp; y</i>"]` (FR-006).
2. **Given** a node label, a sub-label, a refusal or note line, an arrow label and a group label that each contain `<`, `>` and `&`, in the event model and in a system diagram, **When** each is exported as Mermaid, **Then** every one shows the entity codes and the `<br/>` and `<i>` markup eventline writes stays markup (FR-006, FR-007).
3. **Given** the same models, **When** they are exported as DOT, **Then** the output is unchanged apart from the notes of US1 (FR-008).

---

### Edge Cases

- A box with no notes and no refusals: its Mermaid and DOT node is byte-identical to main (FR-005).
- A label that already contains `#`, such as `append #pair`: `#` is still written `#35;` first, so the new entity codes are never escaped twice (FR-006).
- A repeat box: not exported today (`boardToGraph` keeps one node per element), so it adds nothing.
- A `checks` note longer than 40 characters, such as `checks user-authenticated (assumed), tweet-exists (assumed)` in `examples/twitter-pure.dsl`: written as the board stores it, on one line, unless FR-004 decides otherwise.
- Click links: hrefs and titles keep `q` alone, as today (FR-007).
- A model that does not parse, or has nothing to draw: unchanged.

## Clarifications

### Session 2026-12-16

[NEEDS CLARIFICATION: Q1-Q4 below are open for the owner.]

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `boardToGraph` MUST copy each box's `notes` into the graph node, only when the box has at least one note, so that a box with no notes produces the same graph node as today.
  [NEEDS CLARIFICATION: Q1, which notes travel.]
- **FR-002**: Each note MUST use the same text as the board stores it, with the board's existing clipping.
  [NEEDS CLARIFICATION: Q3, length caps and the long `checks` line.]
- **FR-003**: In Mermaid and DOT, a node's label MUST be the box label, then the sub-label, then the note and refusal lines; in Mermaid each line follows as its own `<br/>` line outside the sub-label's `<i>` wrapper, as the refusal lines do; in DOT each follows as its own `\n` line, escaped with `esc`.
  [NEEDS CLARIFICATION: Q2, where the refusal lines sit among the notes.]
- **FR-004**: [NEEDS CLARIFICATION: Q3] A `checks` note MUST be written either on one line, or wrapped as the SVG wraps it.
- **FR-005**: No note MUST become a node or an arrow; node ids, arrows, groups and click links MUST stay as today, and a box with no notes MUST give byte-identical Mermaid and DOT output to main at the merge base of this branch.
- **FR-006**: Every text Mermaid places inside a label MUST have `#` written `#35;` first, then `<`, `>` and `&` written as Mermaid entity codes, then `"` written `#quot;`; this covers node labels, sub-labels, refusal and note lines, arrow labels and group labels, in the event model and in all system diagrams.
  [NEEDS CLARIFICATION: Q4, which entity codes.]
- **FR-007**: The markup eventline itself writes (`<br/>`, `<i>`, `</i>`) MUST NOT be escaped, and click hrefs and titles MUST keep today's `q` escaping.
- **FR-008**: DOT escaping MUST NOT change: `<`, `>` and `&` are already plain text in a quoted DOT label.
- **FR-009**: The board (`buildBoard`), SVG output, the parsed model, `parse -f json`, `validate` findings and the rule catalogue MUST NOT change, so the guarantee goldens stay byte-identical; if any golden changes, the PR MUST explain why.
- **FR-010**: `docs/LANGUAGE.md` MUST say that Mermaid and DOT carry the notes under command and read model boxes as extra label lines, beside the existing refusal sentence, and `EVENTLINE-AXI.md` MUST be updated if it describes Mermaid or DOT labels; one sentence per line, no em dashes.
- **FR-011**: Tests MUST cover, in Mermaid and DOT, every note kind on a command box and a read model box, a box with no notes staying unchanged, and the order of FR-003; and in Mermaid, `<`, `>` and `&` in one label of each kind (node, sub-label, refusal or note line, arrow, group) in the event model and one system diagram.
- **FR-012**: The browser bundle `site/eventline.js` MUST stay under the 60,000-byte gzip budget, and `toMermaid`, `toDot` and `boardToGraph` MUST stay within their P0 budget; `node scripts/bench.js` runs before and after, both tables in the PR.

### Key Entities

- **Box note**: one line of text in a command or read model box's `notes`, as the board builds it; the SVG draws it under the box.
- **Graph node**: the form `boardToGraph` hands to `toMermaid` and `toDot`: `id`, `label`, `kind`, `sub`, and, when present, `refusals` and (new) `notes`.
- **Mermaid label text**: any model-derived text placed inside a Mermaid label; it is escaped by `ql`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All 32 notes on the boards of the tracked `.dsl` files appear in their models' Mermaid and DOT output (today 0 of 32), subject to Q1.
- **SC-002**: #146's model exports with no raw `<`, `>` or `&` inside any Mermaid label.
- **SC-003**: Every box with no notes gives byte-identical Mermaid and DOT output to main at the merge base of this branch, apart from the escaping of `<`, `>` and `&` in Mermaid.
- **SC-004**: All existing tests pass; the guarantee goldens stay byte-identical; exact Mermaid strings in `test/diagram.test.js`, `test/cli.test.js` and `test/refusal-exports.test.js` change only where a model has notes or one of the three characters, each explained in the PR.

## Assumptions

- This is an export change only, and ships as a patch release; the release note goes in the PR body.
- The notes keep the board's wording; the text formats get no new wording of their own.
- Overlap with #66 (boundary arity check): validation only; it adds a finding and changes no label text this feature writes, and the boundary binding in the sub-label (#67) gets the new Mermaid escaping like any sub-label.
- Overlap with #68 (confidence annotation validation): validation only; the diagrams draw no confidence today, so nothing here changes with it.
- No other open pull request touches `lib/diagram/export.js` or `boardToGraph` at the time of writing.

## Open questions for the owner

**Q1. Which notes travel into Mermaid and DOT?**
- A (recommended): every note the SVG draws: command `translates from`, `checks`, append and `@conflict`, responses; read model `from`, `read in`, `awaits`. The exports then say what the board says.
- B: command notes only; read model notes stay SVG-only.
- C: every note except `checks`, to keep labels short.

**Q2. Where do the refusal lines sit among the notes?**
- A (recommended): the SVG order: `translates from`, `checks`, refusals, then append and response notes. The text formats then read like the board. No tracked `.dsl` file has a box with both refusals and a `translates from` or `checks` note, so no shipped export differs from option B.
- B: refusals first, right after the sub-label as #64 ships them, then every note in board order.

**Q3. What length caps apply, and how is a long `checks` line written?**
- A (recommended): the board's text as stored: its existing clips (`translates from` 30, `from` 40, `read in` 36, `awaits` 40, refusals 60) and `checks` unclipped on one line (longest today 59 characters). No new cap, no golden change.
- B: as A, but wrap `checks` at 40 characters as the SVG does, so the text formats match the SVG line for line.
- C: no clipping in the text formats (full text). This needs unclipped notes on the board, which changes the board and the goldens of every model with a clipped note.

**Q4. How are `<`, `>` and `&` written in Mermaid labels?**
- A (recommended): named entity codes `#lt;`, `#gt;`, `#amp;`, as #146 proposes; they read clearly in the exported text.
- B: numeric codes `#60;`, `#62;`, `#38;`, matching today's `#35;` for `#`.

**Goldens**: under every option except Q3 C, no guarantee golden changes, because the goldens store the board, not Mermaid or DOT text.
