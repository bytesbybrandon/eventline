# Requirements Checklist: a formatter for .dsl models

**Purpose**: Test whether the requirements for #30 are complete, clear and consistent before planning.
**Created**: 2026-12-19
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is every region the parser keeps as written listed as verbatim, with the reason: multi-line strings, block comment bodies, extension block bodies, namespaced annotation arguments and scenario bodies? [Completeness, Spec §FR-007, §Edge Cases] (Reviewer: §FR-007 misses whitespace the parser keeps in raw text outside the listed bodies: trailing spaces after an extension block's `{` or a namespaced annotation's `(`, and the indentation of their closing line, both change `extensionBlocks[].text` and `namespaced[].raw`, so §FR-002 and §FR-005 contradict it.)
- [ ] CHK002 Is the indentation rule stated for every kind of line: statement first lines, continuation lines, lines inside brackets, closing brackets, comment-only lines and context attributes? [Completeness, Spec §FR-005, §Edge Cases] (Reviewer: §FR-005 gives no precedence between the closing-bracket rule and the further-line rule, no rule for several openers on one line, and §Edge Cases gives no level for a comment-only line followed by a closing bracket or by no code line; context attributes are not named.)
- [ ] CHK003 Are all three CLI forms (print, `--write`, `--check`) specified for both a file and a folder, with their output and exit codes? [Completeness, Spec §FR-009] (Reviewer: §FR-009 states no output for `--write` or for a passing `--check`, nor whether `--check` names files on stdout or stderr.)
- [ ] CHK004 Is the behaviour for a model that does not parse specified for the library, every CLI form and the app? [Completeness, Spec §FR-001, §FR-009, §FR-010] (Reviewer: §FR-009 does not say whether the other files of a folder are still printed or written when one part fails to parse, and no surface says what the CLI or app do when the §FR-003 self-check fails.)
- [x] CHK005 Are the docs that change named: EVENTLINE-AXI.md and LANGUAGE.md, plus any doc that quotes a reformatted example? [Completeness, Spec §FR-011, §FR-013]
- [x] CHK006 Are the build outputs named: the package entry, `site/format.js` and which pages load it? [Completeness, Spec §FR-012]

## Clarity

- [x] CHK007 Is "equivalent" defined so a test can check it, including what is ignored and why? [Clarity, Spec §FR-003]
- [x] CHK008 Is "layout only" defined by what may change and what may not, so a reviewer can tell a violation from a diff? [Clarity, Spec §FR-002]
- [ ] CHK009 Is the blank-line rule clear about runs, leading and trailing blank lines and blank lines inside verbatim regions? [Clarity, Spec §FR-008] (Reviewer: §FR-008 exempts verbatim regions, but §FR-007 and §Key Entities leave unclear whether a scenario body is one, and collapsing a blank-line run there changes the scenario text.)
- [ ] CHK010 Is the scenario body rule stated precisely enough to compute: which amount every line moves by, and where the closing `}` goes? [Clarity, Spec §Edge Cases] (Reviewer: §Edge Cases does not say how a tab in a scenario body's indentation converts, though the parser dedents by characters so a tab counts as one, nor at which level the closing `}` goes.)
- [ ] CHK011 Is the folder print format stated exactly, including the comment line before each file and the file order? [Clarity, Spec §FR-009] (Reviewer: §FR-009 does not say whether a blank line separates one file's section from the next `// <file name>` line, or that the name is the base name.)

## Consistency

- [x] CHK012 Do the user stories, FR-012 and the clarifications agree that `format` is not exported from `lib/index.js` and that only the app loads `site/format.js`? [Consistency, Spec §US3, §FR-012, §Clarifications]
- [ ] CHK013 Does the self-check in FR-003 agree with the "returned unchanged, with an error" shape of FR-001? [Consistency, Spec §FR-001, §FR-003] (Reviewer: §FR-003 returns an error when the self-check fails, but §FR-001 types `error` as the `ParseError` or null, and no error shape or message is given for that case.)
- [x] CHK014 Is reformatting the examples consistent with keeping every guarantee golden unchanged? [Consistency, Spec §FR-013, §SC-003]

## Measurability

- [x] CHK015 Does the acceptance test cover every example, every `.dsl` fixture and every guarantee model, including the inline and the parse-error ones, read from their sources? [Measurability, Spec §SC-001]
- [ ] CHK016 Are the bundle size and the 30 kB timing measurable with a named command and threshold? [Measurability, Spec §FR-012, §SC-005] (Reviewer: §SC-005 allows "a one-off timing" and `scripts/bench.js` measures no format today, and §FR-012 sets no size threshold for `site/format.js`.)
