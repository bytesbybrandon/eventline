# Requirements Checklist: archline-axi

**Purpose**: Test the quality of the requirements in spec.md before implementation.
**Created**: 2026-12-25
**Feature**: [spec.md](../spec.md)

- [ ] CHK001 Does every command name the `src/index.js` exports it calls, and only those? [Completeness, Spec §Commands]
- [ ] CHK002 Is what exists today verified against the code at a named commit? [Accuracy, Spec §What exists today]
- [ ] CHK003 Are the superseded spec rules, tests, store and docs each named? [Completeness, Spec §What this supersedes]
- [ ] CHK004 Is every dependent of the package name listed for the rename, the productline package included? [Completeness, Spec §FR-004]
- [ ] CHK005 Is there one rule that maps every error to an exit code and a message? [Consistency, Spec §FR-012]
- [ ] CHK006 Is the one validity gate for the `.arch` text stated, and why `decodeDocument` alone is not it? [Clarity, Spec §How archline-axi reads, FR-024]
- [ ] CHK007 Are the TOON, JSON and text shapes of every command stated as the encoder prints them? [Measurability, Spec §FR-014 to FR-023]
- [ ] CHK008 Is the sidecar rule stated for a file model, a folder model and a folder with several `*.arch` files? [Coverage, Spec §How archline-axi reads, Edge Cases]
- [ ] CHK009 Is the difference between no argument and `.` stated, with when `.` is suggested? [Clarity, Spec §Edge Cases, C5]
- [ ] CHK010 Is every departure from eventline-axi listed with its reason? [Completeness, Spec §Differs from eventline-axi]
- [ ] CHK011 Is each success criterion a test that can run in CI? [Measurability, Spec §Success Criteria]
- [ ] CHK012 Is the fast `--version` stated as something a test can check, not only a time? [Measurability, Spec §FR-007, SC-002]
- [ ] CHK013 Is what moves to A3 (publishing, `npx -y` from the registry) kept out of scope? [Scope, Spec §Out of Scope]
- [ ] CHK014 Are all clarifications recorded with their date and source, and none left open? [Completeness, Spec §Clarifications]
- [ ] CHK015 One sentence per line and no em dashes in every file of this folder. [Style, constitution]
