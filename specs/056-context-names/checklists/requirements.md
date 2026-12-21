# Requirements Checklist: context-scoped names

**Purpose**: Test whether the requirements for #51 are complete, clear and consistent before planning.
**Created**: 2026-12-20
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is every kind that becomes scoped, and every kind that stays model-wide, listed? [Completeness, Spec §FR-001]
- [x] CHK002 Is every reference position that accepts `Context.Name` listed, and is it stated that definitions stay bare? [Completeness, Spec §FR-003]
- [x] CHK003 Is every consumer that today matches names itself named, so that none keeps a global lookup (event index, rules, `deps`, board, system diagrams, flows, links, `needsImpliedReadModel`)? [Completeness, Spec §FR-009]
- [x] CHK004 Is every box id prefix built from an element name listed, including `actor:<command>`, the deployment ids and the flow highlight ids? [Completeness, Spec §FR-014]
- [ ] CHK005 Are the text and line of every new parse error and finding specified: repeated read model or boundary, repeated policy name per scope, ambiguous reference, unknown qualifier, cross-context hint? [Completeness, Spec §FR-002, §FR-010, §FR-012, §FR-013] (Reviewer: FR-010 names a policy referrer `Policy <Model.policyName>`, but `Model.policyName` already returns `policy Notify`, so the text reads "Policy policy Notify"; core findings use `policyWho` (`lib/rules/ids.js`), as FR-013's own example does, and the FR-002 folder example drops the "; a read model is defined once in its context" tail its "exactly these texts" requires (§FR-002, §FR-010).)
- [x] CHK006 Is the dot in box ids covered for each output that carries an id: Mermaid, DOT, derived link hrefs, SVG attributes, `@link(node=...)` and the playground `&n=`? [Completeness, Spec §Edge Cases, §FR-016]

## Clarity

- [x] CHK007 Is the resolution order unambiguous for a reference inside a context, at the top level and in a flow step, for zero, one and several matches? [Clarity, Spec §FR-005, §FR-006]
- [x] CHK008 Is it clear when a box name is bare and when it is qualified, including a name defined both at the top level and in a context? [Clarity, Spec §FR-014, §Edge Cases]
- [x] CHK009 Is it clear which named-policy clashes are per scope and which stay model-wide? [Clarity, Spec §FR-012]
- [ ] CHK010 Is it clear which readers and which read models the cross-context hint reports, and under which profiles? [Clarity, Spec §FR-013] (Reviewer: FR-013 now runs the hint under `workshop` too, while Clarification Q6 and User Story 3 scenario 2 still say `eventmodeling` and `slicerm` only, so the spec contradicts itself until the owner confirms workshop (§FR-013, §Clarifications).)

## Consistency

- [x] CHK011 Do the flow-step rules (FR-011, User Story 4) and the general resolution rules (FR-005, FR-006) describe one rule, with no special case for flows? [Consistency, Spec §FR-011, §Clarifications]
- [x] CHK012 Is "no JSON change" (FR-004) consistent with every other requirement and success criterion, including SC-002? [Consistency, Spec §FR-004, §SC-002]
- [ ] CHK013 Is the parse error for a repeated read model or boundary consistent with the folder-model edge case and with what `docs/LANGUAGE.md` must now say about repeated blocks? [Consistency, Spec §FR-002, §FR-019, §Edge Cases] (Reviewer: Repeated boundary declarations in one scope are a documented feature today: `boundary-arity` accepts a binding that matches "every declaration" of a boundary (`docs/LANGUAGE.md` line 423, catalogue `boundary-arity`, `test/boundary-arity.test.js` lines 45 and 48, `test/split-choice.test.js` line 133), and FR-002, FR-019 and FR-019a neither remove nor list it (§FR-002, §FR-019, §FR-019a).)

## Measurability and scope

- [x] CHK014 Can every success criterion be checked by a command or test, including byte budgets and the bench? [Measurability, Spec §SC-001 to §SC-004]
- [x] CHK015 Are the out-of-scope items stated: archline unchanged, no editor completion for qualified names, no deprecation phase? [Scope, Spec §Assumptions, §FR-022]

## Approval

The reviewer ticked 12 of 15 items at re-review.
The team lead approved the spec on 2026-12-20 once the remaining three were fixed, and those three stay unticked here because only the reviewer ticks items:

- CHK005: FR-010 and FR-013 name a policy with `policyWho`, and the FR-002 folder example carries the full text with its tail.
- CHK010: the workshop wording is consistent: `cross-context-read` is an `eventmodeling` rule, so `workshop` and `slicerm`, which include `eventmodeling`, report it too.
- CHK013: the boundary decision: a boundary is declared once per scope, multi-arity boundaries are removed, and FR-002, FR-019 and FR-019a, `docs/LANGUAGE.md` and the `boundary-arity` tests say so.
