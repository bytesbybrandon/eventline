# Requirements Checklist: a formatter for .dsl models

**Purpose**: Test whether the requirements for #30 are complete, clear and consistent before planning.
**Created**: 2026-12-19
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is every region the parser keeps as written listed as verbatim, with the reason: multi-line strings, block comment bodies, extension block bodies, namespaced annotation arguments and scenario bodies? [Completeness, Spec §FR-007, §Edge Cases] (Reviewer: §FR-007 omits unquoted plain-annotation values that span lines, such as `@note(hello\n      world)` or `@ops(slo=b\n   c)`, whose inner indentation the parser keeps in `annotations`, so reindenting them fails the §FR-003 self-check on a valid model.)
- [ ] CHK002 Is the indentation rule stated for every kind of line: statement first lines, continuation lines, lines inside brackets, closing brackets, comment-only lines and context attributes? [Completeness, Spec §FR-005, §Edge Cases] (Reviewer: read literally, §FR-005 rule 3 gives a line that starts with a closer and whose owner is none or a context `{` one extra level, so every context's closing `}` and every top-level `}` or `]` lands at level 1, contradicting US1; and rule 4 does not say whether brackets in scenario prose or namespaced raw text count, so an unmatched `(` in a scenario shifts every later line.)
- [ ] CHK003 Are all three CLI forms (print, `--write`, `--check`) specified for both a file and a folder, with their output and exit codes? [Completeness, Spec §FR-009] (Reviewer: §FR-009 gives the exit code for `--check` and errors but not for `--write` or the print form on success.)
- [x] CHK004 Is the behaviour for a model that does not parse specified for the library, every CLI form and the app? [Completeness, Spec §FR-001, §FR-009, §FR-010]
- [x] CHK005 Are the docs that change named: EVENTLINE-AXI.md and LANGUAGE.md, plus any doc that quotes a reformatted example? [Completeness, Spec §FR-011, §FR-013]
- [x] CHK006 Are the build outputs named: the package entry, `site/format.js` and which pages load it? [Completeness, Spec §FR-012]

## Clarity

- [x] CHK007 Is "equivalent" defined so a test can check it, including what is ignored and why? [Clarity, Spec §FR-003]
- [x] CHK008 Is "layout only" defined by what may change and what may not, so a reviewer can tell a violation from a diff? [Clarity, Spec §FR-002]
- [x] CHK009 Is the blank-line rule clear about runs, leading and trailing blank lines and blank lines inside verbatim regions? [Clarity, Spec §FR-008]
- [x] CHK010 Is the scenario body rule stated precisely enough to compute: which amount every line moves by, and where the closing `}` goes? [Clarity, Spec §Edge Cases]
- [x] CHK011 Is the folder print format stated exactly, including the comment line before each file and the file order? [Clarity, Spec §FR-009]

## Consistency

- [x] CHK012 Do the user stories, FR-012 and the clarifications agree that `format` is not exported from `lib/index.js` and that only the app loads `site/format.js`? [Consistency, Spec §US3, §FR-012, §Clarifications]
- [x] CHK013 Does the self-check in FR-003 agree with the "returned unchanged, with an error" shape of FR-001? [Consistency, Spec §FR-001, §FR-003]
- [x] CHK014 Is reformatting the examples consistent with keeping every guarantee golden unchanged? [Consistency, Spec §FR-013, §SC-003]

## Measurability

- [x] CHK015 Does the acceptance test cover every example, every `.dsl` fixture and every guarantee model, including the inline and the parse-error ones, read from their sources? [Measurability, Spec §SC-001]
- [x] CHK016 Are the bundle size and the 30 kB timing measurable with a named command and threshold? [Measurability, Spec §FR-012, §SC-005]
