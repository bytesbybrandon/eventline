# Research: shared event guards

## R1: Where routes are gathered

Decision: a first pass in `hangEvents` builds, for each command box id (`cmd:<name>`), a map from event name to its route set, walking every command group in board order and every recording (`Model.recordings`, so `always` is included).
Rationale: command groups are keyed by actor and name, but several groups share one `cmd:<name>` box, and the spec gathers routes per box (Key Entities, Owning command); the event box condition must be known when the box is placed, which happens at the first branch.
Alternatives considered: relabel boxes and arrows in a pass after placement, rejected because it has to find and rewrite deduplicated arrows and repeat arrows; gather per command group, rejected because `user -> choose` and `admin -> choose` share one box.

## R2: Combined text and the caps

Decision: one helper builds the text from a route set: `always` when the set holds `always`; blank for default only; today's single-guard text for one guard; otherwise each guard clipped as today (30 on a box, 24 on an arrow), joined by ` · `, `default` last, prefixed with `if ` on a box; while the whole text passes 60 (box) or 48 (arrow) and more than one guard remains, the last guard is dropped and ` · …` marks the cut before `default`.
Rationale: one guard clipped to its cap plus ` · … · default` is at most 47 characters on a box and 38 on an arrow, so the loop always ends inside the cap with at least one guard shown.
Alternatives considered: clip the joined text by character, rejected by FR-012 because it cuts a route in the middle.

## R3: One arrow per command box and event

Decision: keep `addEdge` and its key of source, target, kind and label; every arrow from one box to one event now carries the same label, so the key folds them into one.
Rationale: no change to the graph helper, and the owning box's tree line keeps its blank label as today.
Alternatives considered: change the edge key to ignore the label, rejected because other arrow kinds rely on distinct labels.

## R4: Byte-identical output elsewhere

Decision: the helper returns exactly today's strings for a single route (`if <clip30>` and `<clip24>` for a guard, blank for default, `always` for always), and the gathering only adds routes that today were dropped.
Rationale: FR-005; checked by running every example and guarantee model, which `test/guarantee.test.js` already does, and confirmed by the count in FR-009 that only the swipe-right models change.

## R5: Docs site boards

Decision: the swipe boards in `docs/CONSISTENCY.md` (`<!-- board: swipe-right-pair-stream -->` and `<!-- board: swipe-right -->`) are drawn from the examples when the site is built, so `node scripts/build-site.js` updates them with no hand edit.
