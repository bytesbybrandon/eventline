# Docs Examples Requirements Checklist

**Purpose**: test whether the docs-examples requirements are complete and checkable.
**Created**: 2026-12-13
**Feature**: [spec.md](../spec.md)

- [ ] CHK001 Are the three kinds of docs example (complete, fragment, counterexample) defined so each block can be classified? [Spec §Key Entities] (Open: Key Entities call any code block in docs/ a docs example, which would include ASCII diagrams and shell blocks (for example in TWITTER-TRANSLATION.md); only data-model and research R7 limit it to eventline blocks and classify by marker; put both in the spec)
- [ ] CHK002 Is "visibly marked" for fragments and counterexamples specific enough to check automatically? [Ambiguity, Spec §US3 AS2] (Open: US3 AS2 says only visibly marked; the checkable first-line // fragment or // counterexample comment exists only in research R7 and data-model; state the marker in the spec)
- [x] CHK003 Is the pass bar for a complete example defined (parse plus no error-level findings)? [Spec §FR-009] (Pass: FR-009 and US3 AS1 require parse plus no error-level findings)
- [x] CHK004 Is it stated whether warnings and info findings in examples are acceptable? [Gap, Spec §FR-009] (Pass: FR-009 sets the bar at error-level findings, so warnings and info pass; research R7 says so explicitly)
- [ ] CHK005 Is the scope limited to `docs/`, or are root docs such as EVENTLINE-AXI.md and CONTRIBUTING.md included? [Gap] (Open: FR-009 and FR-010 say docs/, which excludes root files like EVENTLINE-AXI.md and CONTRIBUTING.md, but do not say whether docs/superpowers/ design notes count; the plan checks docs/*.md, which silently skips them; state the scope in the spec)
- [ ] CHK006 Is keeping each page's teaching intent defined well enough to judge a correction? [Ambiguity, Spec §Assumptions] (Open: Assumptions say each page keeps its teaching intent but give no test, for example keep counterexamples wrong on purpose and correct only unintended errors; add that to the Assumptions or US3)
- [ ] CHK007 Are the writing rules (one sentence per line, no em dashes) stated with how lists, tables and code blocks are treated? [Clarity, Spec §FR-010] (Open: FR-010 does not say how lists, tables and code blocks are treated; only research R8 skips code fences and tables and treats list items as prose; state it in FR-010)
