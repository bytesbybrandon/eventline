# Requirements Checklist: a formatter for .dsl models

**Purpose**: Test whether the requirements for #30 are complete, clear and consistent before planning.
**Created**: 2026-12-19
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is every region the parser keeps as written listed as verbatim, with the reason: multi-line strings, block comment bodies, extension block bodies, namespaced annotation arguments and scenario bodies? [Completeness, Spec §FR-007, §Edge Cases]
- [ ] CHK002 Is the indentation rule stated for every kind of line: statement first lines, continuation lines, lines inside brackets, closing brackets, comment-only lines and context attributes? [Completeness, Spec §FR-005, §Edge Cases]
- [ ] CHK003 Are all three CLI forms (print, `--write`, `--check`) specified for both a file and a folder, with their output and exit codes? [Completeness, Spec §FR-009]
- [ ] CHK004 Is the behaviour for a model that does not parse specified for the library, every CLI form and the app? [Completeness, Spec §FR-001, §FR-009, §FR-010]
- [ ] CHK005 Are the docs that change named: EVENTLINE-AXI.md and LANGUAGE.md, plus any doc that quotes a reformatted example? [Completeness, Spec §FR-011, §FR-013]
- [ ] CHK006 Are the build outputs named: the package entry, `site/format.js` and which pages load it? [Completeness, Spec §FR-012]

## Clarity

- [ ] CHK007 Is "equivalent" defined so a test can check it, including what is ignored and why? [Clarity, Spec §FR-003]
- [ ] CHK008 Is "layout only" defined by what may change and what may not, so a reviewer can tell a violation from a diff? [Clarity, Spec §FR-002]
- [ ] CHK009 Is the blank-line rule clear about runs, leading and trailing blank lines and blank lines inside verbatim regions? [Clarity, Spec §FR-008]
- [ ] CHK010 Is the scenario body rule stated precisely enough to compute: which amount every line moves by, and where the closing `}` goes? [Clarity, Spec §Edge Cases]
- [ ] CHK011 Is the folder print format stated exactly, including the comment line before each file and the file order? [Clarity, Spec §FR-009]

## Consistency

- [ ] CHK012 Do the user stories, FR-012 and the clarifications agree that `format` is not exported from `lib/index.js` and that only the app loads `site/format.js`? [Consistency, Spec §US3, §FR-012, §Clarifications]
- [ ] CHK013 Does the self-check in FR-003 agree with the "returned unchanged, with an error" shape of FR-001? [Consistency, Spec §FR-001, §FR-003]
- [ ] CHK014 Is reformatting the examples consistent with keeping every guarantee golden unchanged? [Consistency, Spec §FR-013, §SC-003]

## Measurability

- [ ] CHK015 Does the acceptance test cover every example, every `.dsl` fixture and every guarantee model, including the inline and the parse-error ones, read from their sources? [Measurability, Spec §SC-001]
- [ ] CHK016 Are the bundle size and the 30 kB timing measurable with a named command and threshold? [Measurability, Spec §FR-012, §SC-005]
