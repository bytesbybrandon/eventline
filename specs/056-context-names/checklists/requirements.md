# Requirements Checklist: context-scoped names

**Purpose**: Test whether the requirements for #51 are complete, clear and consistent before planning.
**Created**: 2026-12-20
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Is every kind that becomes scoped, and every kind that stays model-wide, listed? [Completeness, Spec §FR-001]
- [ ] CHK002 Is every reference position that accepts `Context.Name` listed, and is it stated that definitions stay bare? [Completeness, Spec §FR-003]
- [ ] CHK003 Is every consumer that today matches names itself named, so that none keeps a global lookup (event index, rules, `deps`, board, system diagrams, flows, links, `needsImpliedReadModel`)? [Completeness, Spec §FR-009]
- [ ] CHK004 Is every box id prefix built from an element name listed, including `actor:<command>`, the deployment ids and the flow highlight ids? [Completeness, Spec §FR-014]
- [ ] CHK005 Are the text and line of every new parse error and finding specified: repeated read model or boundary, repeated policy name per scope, ambiguous reference, unknown qualifier, cross-context hint? [Completeness, Spec §FR-002, §FR-010, §FR-012, §FR-013]
- [ ] CHK006 Is the dot in box ids covered for each output that carries an id: Mermaid, DOT, derived link hrefs, SVG attributes, `@link(node=...)` and the playground `&n=`? [Completeness, Spec §Edge Cases, §FR-016]

## Clarity

- [ ] CHK007 Is the resolution order unambiguous for a reference inside a context, at the top level and in a flow step, for zero, one and several matches? [Clarity, Spec §FR-005, §FR-006]
- [ ] CHK008 Is it clear when a box name is bare and when it is qualified, including a name defined both at the top level and in a context? [Clarity, Spec §FR-014, §Edge Cases]
- [ ] CHK009 Is it clear which named-policy clashes are per scope and which stay model-wide? [Clarity, Spec §FR-012]
- [ ] CHK010 Is it clear which readers and which read models the cross-context hint reports, and under which profiles? [Clarity, Spec §FR-013]

## Consistency

- [ ] CHK011 Do the flow-step rules (FR-011, User Story 4) and the general resolution rules (FR-005, FR-006) describe one rule, with no special case for flows? [Consistency, Spec §FR-011, §Clarifications]
- [ ] CHK012 Is "no JSON change" (FR-004) consistent with every other requirement and success criterion, including SC-002? [Consistency, Spec §FR-004, §SC-002]
- [ ] CHK013 Is the parse error for a repeated read model or boundary consistent with the folder-model edge case and with what `docs/LANGUAGE.md` must now say about repeated blocks? [Consistency, Spec §FR-002, §FR-019, §Edge Cases]

## Measurability and scope

- [ ] CHK014 Can every success criterion be checked by a command or test, including byte budgets and the bench? [Measurability, Spec §SC-001 to §SC-004]
- [ ] CHK015 Are the out-of-scope items stated: archline unchanged, no editor completion for qualified names, no deprecation phase? [Scope, Spec §Assumptions, §FR-022]
