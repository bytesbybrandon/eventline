# Docs Examples Requirements Checklist

**Purpose**: test whether the docs-examples requirements are complete and checkable.
**Created**: 2026-12-13
**Feature**: [spec.md](../spec.md)

- [ ] CHK001 Are the three kinds of docs example (complete, fragment, counterexample) defined so each block can be classified? [Spec §Key Entities]
- [ ] CHK002 Is "visibly marked" for fragments and counterexamples specific enough to check automatically? [Ambiguity, Spec §US3 AS2]
- [ ] CHK003 Is the pass bar for a complete example defined (parse plus no error-level findings)? [Spec §FR-009]
- [ ] CHK004 Is it stated whether warnings and info findings in examples are acceptable? [Gap, Spec §FR-009]
- [ ] CHK005 Is the scope limited to `docs/`, or are root docs such as EVENTLINE-AXI.md and CONTRIBUTING.md included? [Gap]
- [ ] CHK006 Is keeping each page's teaching intent defined well enough to judge a correction? [Ambiguity, Spec §Assumptions]
- [ ] CHK007 Are the writing rules (one sentence per line, no em dashes) stated with how lists, tables and code blocks are treated? [Clarity, Spec §FR-010]
