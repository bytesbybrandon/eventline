# Requirements Checklist: frontline-axi

**Purpose**: Test the quality of the requirements in spec.md before planning.
**Created**: 2026-12-25
**Feature**: [spec.md](../spec.md)

- [ ] CHK001 Does every command name the engine data it prints, and only data `frontline()` or `FRONT` already gives, apart from FR-005? [Completeness, Spec §Commands]
- [ ] CHK002 Is what exists today verified against the code at a named commit? [Accuracy, Spec §What exists today]
- [ ] CHK003 Are the superseded spec 070 rules, contract sections and tests each named? [Completeness, Spec §What this supersedes]
- [ ] CHK004 Is every place the locked contract 068 is touched stated, with who decides it? [Completeness, Spec §Where the locked contract is touched]
- [ ] CHK005 Is every reference to the package name or command listed for the rename, and are product-name mentions that stay told apart? [Completeness, Spec §What exists today, FR-004]
- [ ] CHK006 Is the one engine change bounded, pure and shown to leave `report` and `html` unchanged? [Clarity, Spec §FR-005, SC-004]
- [ ] CHK007 Is there one rule that maps every error to an exit code and a message, write failures and folders included? [Consistency, Spec §FR-012, FR-013]
- [ ] CHK008 Are the TOON, JSON and text shapes of every command stated well enough to write a golden from? [Measurability, Spec §FR-015 to FR-022]
- [ ] CHK009 Is the order of `check`'s rows the same as the report's order, and is the source of each row's message named? [Consistency, Spec §FR-019, What exists today]
- [ ] CHK010 Is when `check` exits 1 stated for every format, including a malformed `@front` annotation? [Clarity, Spec §FR-019, Edge Cases]
- [ ] CHK011 Is every departure from archline-axi listed with its reason? [Completeness, Spec §Differs from archline-axi]
- [ ] CHK012 Is the `-o` guard stated to run before any file is read, for every path spelling of the model? [Coverage, Spec §FR-009, FR-010]
- [ ] CHK013 Is each success criterion a test that can run in CI, or named as manual evidence? [Measurability, Spec §Success Criteria]
- [ ] CHK014 Is the release prep bounded so archline-axi's publish steps keep their behaviour and nothing publishes or tags? [Scope, Spec §FR-024, Out of Scope]
- [ ] CHK015 Does every owner-level or team-lead question have options and a recommendation, with none decided silently? [Completeness, Spec §Questions for the team lead]
- [ ] CHK016 One sentence per line, no em dashes, and every at-word in a code span in every file of this folder. [Style, constitution]
