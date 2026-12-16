# Research: boundary-binding-labels

## R1: Where the bindings are lost

- Decision: fix it in `commandGroups` and `boundaryGroups` in `lib/diagram/board.js`.
- Rationale: `boundaryGroups` labels a group `${name}(${args})` from the first command it meets, so later bindings vanish from the label; `commandGroups` keeps only the first declaration's `boundary` for a shared command (#62), so a second binding never reaches `boundaryGroups`.
- Alternatives considered: change each exporter. Rejected: the board model is shared by all three exporters and the playground, and the loss is upstream of them.

## R2: Binding identity

- Decision: a binding is `{ name, args }` exactly as the parser stores it; its key is `` `${name}(${args})` ``.
- Rationale: the parser already squashes `args` (trims, collapses inner whitespace), so string equality on this key is FR-002 with no inference.

## R3: Where the binding is drawn and when

- Decision: append ` · in <bindings>` to a command card's `sub` after `placeRepeats`, for cards whose group has more than one distinct binding to its boundary, or that have more than one distinct binding of their own.
- Rationale: `sub` is already drawn by SVG (second text line), Mermaid (`<br/><i>...</i>`) and DOT (`\n...`), so no exporter changes, and #64's refusal lines in Mermaid and DOT come after it in the label. Running after `placeRepeats` means `repeatSub` read the sub-label before the binding was added, so a planned repeat reads `repeat · planned` (FR-005).
- Alternatives considered: a note line (Mermaid and DOT drop notes, #64); the box label (rejected by the owner's Q2 answer).

## R4: The 60-character cap

- Decision: join the bindings with ` | `; if the result is over 60 characters, keep the longest prefix of whole bindings whose text plus ` | …` is at most 60, keeping the first binding whole even when it alone is longer.
- Rationale: the existing `clip` in `board.js` cuts mid-word; FR-005 asks for whole bindings, matching the 60-character caps of #63 and #64.

## R5: Goldens and existing output

- Decision: no golden or existing output changes.
- Rationale: none of the 15 boundaries in `examples/`, the docs and the fixtures has differing bindings, and no fixture has a shared command naming two boundaries, so every group keeps its label and every card its sub-label; the 8 guarantee goldens that contain `bnd:` keep their ids. The test suite checks this; the quickstart diffs every example against main.

## R6: Box width

- Decision: accept the wider box.
- Rationale: `boxSize` in `lib/diagram/geometry.js` sizes a box to its sub-label, so a long binding widens its card. The 60-character cap bounds the growth, and only cards in the bug case change.

## R7: Links

- Decision: keep one group per boundary name with id `bnd:<name>`.
- Rationale: `lib/diagram/links.js` maps a `boundary` line and the deployment shard boxes to `bnd:<name>`; one group per name keeps that one-to-one map (FR-006).
