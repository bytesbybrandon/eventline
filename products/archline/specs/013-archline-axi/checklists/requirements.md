# Requirements Checklist: archline-axi

**Purpose**: Test the quality of the requirements in spec.md before implementation.
**Created**: 2026-12-25
**Feature**: [spec.md](../spec.md)

- [x] CHK001 Does every command name the `src/index.js` exports it calls, and only those? [Completeness, Spec §Commands]
- [x] CHK002 Is what exists today verified against the code at a named commit? [Accuracy, Spec §What exists today]
- [ ] CHK003 Are the superseded spec rules, tests, store and docs each named? [Completeness, Spec §What this supersedes] (Reviewer: the docs list names only README's CLI section, but docs/architecture/README.md line 15, docs/guardrails/ARCHITECTURE.md lines 26 and 39 (documents saved only through the store, bin imports the parser only) and ADR-0013 line 17 also describe the removed CLI and file store, §What this supersedes.)
- [ ] CHK004 Is every dependent of the package name listed for the rename, the productline package included? [Completeness, Spec §FR-004] (Reviewer: FR-004 misses app/eslint.config.js (the engineOnly rule restricts the bare name `archline`) and the appProblems regex `^archline\/` with its fixtures in test/dependencies.test.js; both guards go silent after the rename with no test failing.)
- [ ] CHK005 Is there one rule that maps every error to an exit code and a message? [Consistency, Spec §FR-012] (Reviewer: FR-012 sends an `export -o` write failure to `cannot read <file>`, and no row or FR-010 case covers a flag with no value (`-f` last) or an extra positional (`graph a.dsl b.dsl`).)
- [x] CHK006 Is the one validity gate for the `.arch` text stated, and why `decodeDocument` alone is not it? [Clarity, Spec §How archline-axi reads, FR-024]
- [ ] CHK007 Are the TOON, JSON and text shapes of every command stated as the encoder prints them? [Measurability, Spec §FR-014 to FR-023] (Reviewer: the listing's JSON and text shapes appear only in contracts/cli.md, and the text encoder prints `undefined` for an absent cell such as a node's `detail`, which FR-020 does not address (FR-019 does for `line`).)
- [x] CHK008 Is the sidecar rule stated for a file model, a folder model and a folder with several `*.arch` files? [Coverage, Spec §How archline-axi reads, Edge Cases]
- [x] CHK009 Is the difference between no argument and `.` stated, with when `.` is suggested? [Clarity, Spec §Edge Cases, C5]
- [ ] CHK010 Is every departure from eventline-axi listed with its reason? [Completeness, Spec §Differs from eventline-axi] (Reviewer: the table states each difference but no reason per row; C1 covers the rubric rows, while the exit 74 and several-sidecar reasons live in FR-012 and Edge Cases, §Differs from eventline-axi.)
- [ ] CHK011 Is each success criterion a test that can run in CI? [Measurability, Spec §Success Criteria] (Reviewer: SC-005 is a manual rubric walk, not a CI test, and SC-001 names no golden file location while the plan says test/golden/ is unchanged.)
- [x] CHK012 Is the fast `--version` stated as something a test can check, not only a time? [Measurability, Spec §FR-007, SC-002]
- [x] CHK013 Is what moves to A3 (publishing, `npx -y` from the registry) kept out of scope? [Scope, Spec §Out of Scope]
- [ ] CHK014 Are all clarifications recorded with their date and source, and none left open? [Completeness, Spec §Clarifications] (Reviewer: the `.` suggestion acceptance (Edge Cases) and the drop of reading saved documents (Out of Scope) are team-lead decisions recorded outside Clarifications, with no C number.)
- [x] CHK015 One sentence per line and no em dashes in every file of this folder. [Style, constitution]
