# Research: export notes and Mermaid escaping

## R1: One ordered list on the graph node

Decision: `boardToGraph` gives the graph node one `notes` array, built by `noteOrder(n)`, holding the notes and refusal lines in SVG order; the graph node no longer carries `refusals`.
Rationale: the exporters write label lines and need no board knowledge; keeping `refusals` and `notes` apart would make `toMermaid` and `toDot` repeat the `translates from` and `checks` split that `noteLines` already does.
The graph node is internal: no golden stores it, and the only tests reading `.refusals` read board nodes, not graph nodes.
Alternatives considered: keep both fields and order them in the exporters, rejected as a second copy of the ordering rule; export the order from `geometry.js`, rejected because `geometry.js` requires `board.js`, so `board.js` cannot require it back.

## R2: Where noteOrder lives

Decision: `noteOrder(n)` in `lib/diagram/board.js`, exported, used by `noteLines` in `geometry.js` and by `boardToGraph`.
Rationale: one rule for the order (constitution III); `noteLines` keeps only the `checks` wrap, which applies to the SVG alone (FR-004).

## R3: Escaping order in ql

Decision: `ql(s)` is `q(String(s).replace(/#/g, '#35;').replace(/</g, '#60;').replace(/>/g, '#62;').replace(/&/g, '#38;'))`.
Rationale: `#` goes first, so the `#` of the new codes is never rewritten; `<`, `>` and `&` codes contain none of the three characters, so their order among themselves does not matter; `q` runs last and its `#quot;` is never rewritten.
Every Mermaid label already goes through `ql` (node label, sub-label, refusal and note lines, arrow labels, group labels, in every diagram kind), and the markup eventline writes is outside it, so one change covers FR-006 and FR-007.
The spec review rendered this form in Mermaid 11.17.2: the codes display as `<`, `>` and `&` in every label kind, `<br/>` and `<i>` stay markup, and nothing is decoded twice.
Alternatives considered: named codes `#lt;`, `#gt;`, `#amp;`, rejected by the owner in favour of the numeric form matching `#35;`.

## R4: DOT

Decision: no change to `esc`.
Rationale: a quoted DOT label is plain text, so `<`, `>` and `&` already show as written (spec Today's behavior 6).

## R5: The renderer check

Decision: at the end of implementation, render a scratch page with Mermaid 11 from a CDN through Playwright, with a model whose labels contain `<`, `>`, `&` and `#` in a node, a sub-label, a note line, an arrow and a group, read the rendered text back, and record the Mermaid version and result in the PR.
Rationale: FR-006 and SC-002 require it; the scratch page lives in the session scratchpad, never in the repository.

## R6: Tests that change

Decision: only `test/append-condition.test.js:118` flips, from `doesNotMatch(/retry 3/)` to `match(/retry 3/)`.
Rationale: measured on 2026-12-16 by searching the tests for exact Mermaid and DOT strings: the other exact node strings belong to boxes with no notes and no `<`, `>` or `&`; any further failure is examined, not regenerated.
