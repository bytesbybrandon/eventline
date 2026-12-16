# Feature Specification: Show which guard produces each refusal in every board export

**Feature Directory**: `specs/037-refusal-exports`

**Created**: 2026-12-16

**Status**: Implemented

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

1. **Given** the issue's model, **When** the board is built, **Then** the `refusals` field of `cmd:choose` is `["rejects INVALID if bad", "rejects BLOCKED if worse"]`, in branch order, and its `notes` has no `rejects` line (FR-001, FR-002).
2. **Given** the issue's model, **When** it is drawn as SVG, **Then** the lines `rejects INVALID if bad` and `rejects BLOCKED if worse` are drawn under the command box, and `choice-made` is the only event box (FR-001, FR-005).
3. **Given** one code produced by two guards, **When** the board is built, **Then** that code shows both guards, once, at the code's first place (FR-003).
4. **Given** `examples/username.dsl`, **When** the board is built, **Then** the `refusals` field of `cmd:claimUsername` is `["rejects TAKEN if count(username-claimed)…"]`, the guard `count(username-claimed) > 0` clipped to 24 characters (FR-001, FR-008).

---

### User Story 2 - Keep refusals in Mermaid and DOT (Priority: P1)

A modeler exports the event model diagram to Mermaid or DOT to paste into a document or another tool.
Every refusal code and the guard that produces it survive the export, and refusals still do not look like events.

**Why this priority**: the issue's second half; today the text formats drop refusals entirely.

**Independent Test**: Export the issue's model as Mermaid and as DOT and confirm `INVALID`, `bad`, `BLOCKED` and `worse` appear and no event node is added for either code.

**Acceptance Scenarios**:

1. **Given** the issue's model, **When** it is exported as Mermaid or DOT, **Then** the Mermaid node is `n1["choose(id)<br/><i>state change</i><br/>rejects INVALID if bad<br/>rejects BLOCKED if worse"]`, the DOT node is `n1 [label="choose(id)\nstate change\nrejects INVALID if bad\nrejects BLOCKED if worse" shape=box style="filled" fillcolor="#ffffff"];`, and the output has the same three nodes and two arrows as today (FR-004, FR-005).
2. **Given** a model with refusals and a guarded event branch, **When** it is exported in every format, **Then** the event keeps its `if <guard>` condition as today and the refusals keep theirs (FR-004, FR-006).

---

### Edge Cases

- A command with no refusing branch: board, SVG, Mermaid and DOT output stay byte-identical to main at the merge base of this branch (FR-006).
- One code from two or more guards: one entry for the code listing every guard, joined by ` · ` as #63 does for events (FR-003).
- A refusal on the default route (which `default-rejects` already warns about): shown with the word `default`, last among that code's guards, as #63 does for events; when the default route is the only route to that code the entry shows the code alone, as today (FR-003).
- A command box shared by several declarations (same-name blocks, and same-name commands from different actors): its refusals are gathered from all of them in declaration order, then branch order, as today's note is (FR-002).
- Two guards whose text matches only after clipping stay two guards (FR-007).
- An `always` group never refuses, so it adds nothing to the refusals.
- Long guards and many guards to one code: cut by the length rule (FR-008); many codes give many lines, none dropped.
- Overlap with #65: a model with duplicate guards, duplicate defaults or an empty guard draws whatever the parser keeps; this feature neither checks nor merges branches beyond the dedup in FR-003.

## Clarifications

### Session 2026-12-16

- Q: How is each refusal written under the command box? → A: One line per code, such as `rejects INVALID if bad`.
- Q: Where do refusals go in Mermaid and DOT? → A: Extra lines in the command node's own label, after the sub-label; no new nodes.
- Q: Do Mermaid and DOT gain only refusals or every command note? → A: Refusals only; the other notes are follow-up issue #145.
- Q: What length caps apply to a refusal line? → A: #63's `routeText` caps, each guard 24 characters and the line 60; the code and `default` are never cut; Mermaid and DOT use the same text.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The board MUST record a command box's refusals in a separate per-node field `refusals`, an array of finished lines, one per code, written `rejects <CODE> if <guards>`, such as `rejects INVALID if bad`; the field MUST be present only on a box that has refusals, MUST never be folded into `sub`, and today's `rejects A, B` line MUST leave `notes`.
  The SVG MUST draw the `refusals` lines under the command box where today's `rejects` line sits: after the `translates from` and `checks` notes, before the append and response notes.
- **FR-002**: Refusal codes MUST be listed in declaration order, then branch order, each code once at its first place, as the note lists them today.
- **FR-003**: A code produced by several guards MUST list each distinct guard once, in branch order, joined by ` · `, with `default` once and last when the default route also produces it; a code produced only by the default route MUST show the code alone.
- **FR-004**: Mermaid and DOT output for the event model MUST read the `refusals` field and add each line, with the same text, to the command node's own label, adding no node and no arrow; no other command or box note is added to Mermaid or DOT (follow-up issue #145).
  The label order is the box label, then the sub-label (which also holds #67's boundary binding if that lands), then the refusal lines.
  In Mermaid each refusal line follows the closing `</i>` of the sub-label as its own `<br/>` line, outside the `<i>` wrapper, escaped with `ql` as the sub-label is; in DOT each follows as its own `\n` line, escaped with `esc` as the sub-label is.
  Raw `<`, `>` and `&` in Mermaid labels are a known gap on main that already affects event sub-labels; it is left to follow-up issue #146 and not fixed here.
- **FR-005**: No refusal MUST become a node or an arrow in any format; refusals stay lines of their command, because `reject CODE` records nothing.
- **FR-006**: A model with no refusing branch MUST produce byte-identical board, SVG, Mermaid and DOT output to main at the merge base of this branch.
- **FR-007**: Guards MUST be compared by their full text before any clipping, so two distinct guards never merge because their clipped text is equal.
- **FR-008**: Each refusal line MUST follow #63's `routeText` rule: each guard clipped to 24 characters on its own, and the whole line (including `rejects <CODE> if `) targets at most 60 characters by dropping guards from the end.
  The 60-character cap is a target, not absolute: the code, `default` and at least one guard (clipped to 24) always show, even when that passes 60.
  ` · …` MUST appear only when a guard was actually dropped.
  Measured on 2026-12-16: `routeText` today returns `rejects VERY_LONG_CODE_NAME_HERE_X if count(username-claimed)… · …` for one guard and a long prefix, a cut mark with nothing dropped.
  If `routeText` writes ` · …` without dropping a guard, it MUST be fixed there; with today's prefixes (`if `, none) and caps (30 and 60, 24 and 48) that case cannot arise, so no existing event condition or arrow label changes.
  Mermaid and DOT use the same text as the board.
- **FR-009**: Box ids MUST stay as today, so links and anchors into the board keep working.
- **FR-010**: The parsed model, `parse -f json`, `validate` findings and the rule catalogue MUST NOT change.
- **FR-011**: The guarantee goldens that change MUST be only those whose models refuse, and the other 9 MUST stay byte-identical because the `refusals` field is absent from their boxes: `example-billing.json`, `example-swipe-right.json`, `example-username.json` and `forms.json`; the PR MUST explain each, and MUST note that the docs site boards drawn from refusing code blocks in `docs/LANGUAGE.md` and `docs/CONSISTENCY.md` change.
- **FR-012**: `docs/LANGUAGE.md` MUST say how a refusal and its guard are drawn on the board and in Mermaid and DOT, beside the existing sentence that `reject CODE` refuses the command and records nothing, one sentence per line, no em dashes.
- **FR-013**: Tests MUST cover the issue's model plus a guarded event branch in the board, SVG, Mermaid and DOT, one code from two guards, and a default-route refusal.
- **FR-014**: The browser bundle `site/eventline.js` MUST stay under the 60,000-byte gzip budget, and the board MUST stay within its P0 budget (parse, check and board under 50 ms at 30 kB).

### Key Entities

- **Refusal**: one code a command box can produce with `reject CODE`, together with the full text of every guard whose branch produces it, and whether the default route produces it.
  It records nothing, so it is never an event.
- **Refusal line**: one entry of a command box's `refusals` field, `rejects <CODE> if <guards>`, or `rejects <CODE>` when only the default route produces it.
- **Command note**: a line of text in a command box's `notes`; after this feature `translates from`, `checks`, append and response notes, no longer `rejects`; the SVG draws them and Mermaid and DOT drop them (#145).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For the issue's model, `bad` and `INVALID`, and `worse` and `BLOCKED`, each appear as a pair in SVG, Mermaid and DOT output.
- **SC-002**: For the issue's model, Mermaid and DOT have the same nodes and arrows as today, and the `choose(id)` node is exactly the text in US2 scenario 1.
- **SC-003**: Every model with no refusing branch gives byte-identical output to main at the merge base of this branch in all formats.
- **SC-004**: All existing tests pass, apart from the four refusing goldens regenerated on purpose and the `rejects` note assertions, which move to the `refusals` field while `notes` loses the line: in `test/syntax.test.js` the `notes` become `[]`, and in `test/append-condition.test.js` the `notes` keep only their other lines, such as `['append #pair; retry 3']`.

## Assumptions

- Refusals stay lines under the command box, moving from its `notes` to its `refusals` field; no new box kind, lane or legend entry is added to the SVG board.
- The SVG layout counts the refusal lines: `noteLines` in `lib/diagram/geometry.js` includes them after the `checks` lines, so box heights, note placement and the board-crossings obstacles see them; refusals are never copied onto repeat boxes.
- The change is a board and export change only, and ships as a patch release; the release note goes in the PR body.
- #67 (boundary binding labels) may also change `boardToGraph` and `lib/diagram/export.js`; whichever lands second rebases, keeping the label order in FR-004.
- #65 (default and guard validation) changes findings only; this feature draws the branches the parser keeps.
