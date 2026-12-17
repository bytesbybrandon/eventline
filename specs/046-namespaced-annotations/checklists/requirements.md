# Requirements Checklist: namespaced annotations

**Purpose**: Test whether the requirements for #157 are complete, clear and consistent before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is every element kind that accepts a namespaced annotation listed, including every policy trigger form and a context's annotation position? [Completeness, Spec §FR-002]
- [ ] CHK002 Are the fields, order and presence rule of `namespaced` fully specified, including `raw` for a bare annotation? [Completeness, Spec §FR-003, §FR-004]
- [ ] CHK003 Is every parse error the feature adds given with its exact message and line? [Completeness, Spec §FR-005 to §FR-007]
- [ ] CHK004 Is the content of the known list specified, with a mechanism that keeps it in step with the code? [Completeness, Spec §FR-009, §FR-010]
- [ ] CHK005 Are both new rules specified with id, profile, severity, message, line and how often they fire? [Completeness, Spec §FR-011, §FR-012]
- [ ] CHK006 Is what `check(model, { extensions })` does with each loaded namespace, and with a load-time error, specified? [Completeness, Spec §FR-013, §FR-014]
- [ ] CHK007 Are the budget change, its recorded numbers and its reason specified? [Completeness, Spec §FR-017]

## Clarity

- [ ] CHK008 Is "the text as written" for `raw` defined precisely enough to test comments, spacing and strings holding `)`? [Clarity, Spec §FR-004, Edge Cases]
- [ ] CHK009 Is "close" for the nearest-match suggestion defined (distance and tie rule)? [Clarity, Spec §FR-011, §FR-017a]
- [ ] CHK010 Are the fields of kernel and extension findings in `check` output stated, including what they keep from eventline's enrichment? [Clarity, Spec §FR-013, Clarifications Q2]

## Consistency

- [ ] CHK011 Do the parse-output requirements agree with "parse -f json unchanged" and the unchanged guarantee goldens? [Consistency, Spec §FR-003, §FR-008]
- [ ] CHK012 Does the browser stub for extensions agree with the bundle test's ban on kernel messages and the api test's allowed requires? [Consistency, Spec §FR-013, §FR-017, §FR-017a]
- [ ] CHK013 Is the scope of `unknown-annotation` (elements only, names not positions) stated the same way in the rule, the edge cases and the assumptions? [Consistency, Spec §FR-011, Edge Cases, Assumptions]

## Scope and measurability

- [ ] CHK014 Are #158 to #161's deliverables (blocks, sidecars, `--extension`, overlays from `check`, extension rules and profiles) kept out, with no requirement that builds them? [Scope, Spec §Assumptions, §Overlap]
- [ ] CHK015 Can each success criterion be checked by a test or a recorded measurement? [Measurability, Spec §Success Criteria]
