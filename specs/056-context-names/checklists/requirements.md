# Requirements Checklist: context-scoped names

**Purpose**: Test whether the requirements for #51 are complete, clear and consistent before planning.
**Created**: 2026-12-20
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is every kind that becomes scoped, and every kind that stays model-wide, listed? [Completeness, Spec §FR-001]
- [ ] CHK002 Is every reference position that accepts `Context.Name` listed, and is it stated that definitions stay bare? [Completeness, Spec §FR-003] (Reviewer: Named policies are scoped (FR-001) and a flow step or `deps` can name one, but FR-003 lists only read models, commands and boundaries as taking `Context.Name`, so a qualified named policy is unstated (§FR-003).)
- [ ] CHK003 Is every consumer that today matches names itself named, so that none keeps a global lookup (event index, rules, `deps`, board, system diagrams, flows, links, `needsImpliedReadModel`)? [Completeness, Spec §FR-009] (Reviewer: `Model.boundaryEvents` and `appendSelect` in `lib/model.js`, the `@append` name list in `lib/rules/core.js` and `boundaryIndex` in `lib/diagram/system.js` key boundaries by the reference text, and FR-009 does not name them while the Edge Cases say `@append` is unaffected (§FR-009, §Edge Cases).)
- [x] CHK004 Is every box id prefix built from an element name listed, including `actor:<command>`, the deployment ids and the flow highlight ids? [Completeness, Spec §FR-014]
- [ ] CHK005 Are the text and line of every new parse error and finding specified: repeated read model or boundary, repeated policy name per scope, ambiguous reference, unknown qualifier, cross-context hint? [Completeness, Spec §FR-002, §FR-010, §FR-012, §FR-013] (Reviewer: The unknown-qualifier finding has no message text, no new rule id is named, the line of the repeat error and of the FR-013 hint is not stated, and a repeat across two folder files would report joined-text line numbers, as `worker` repeats do today (§FR-002, §FR-007, §FR-010, §FR-013).)
- [x] CHK006 Is the dot in box ids covered for each output that carries an id: Mermaid, DOT, derived link hrefs, SVG attributes, `@link(node=...)` and the playground `&n=`? [Completeness, Spec §Edge Cases, §FR-016]

## Clarity

- [x] CHK007 Is the resolution order unambiguous for a reference inside a context, at the top level and in a flow step, for zero, one and several matches? [Clarity, Spec §FR-005, §FR-006]
- [x] CHK008 Is it clear when a box name is bare and when it is qualified, including a name defined both at the top level and in a context? [Clarity, Spec §FR-014, §Edge Cases]
- [x] CHK009 Is it clear which named-policy clashes are per scope and which stay model-wide? [Clarity, Spec §FR-012]
- [ ] CHK010 Is it clear which readers and which read models the cross-context hint reports, and under which profiles? [Clarity, Spec §FR-013] (Reviewer: The words are clear, but the `workshop` profile includes `eventline:eventmodeling` (`PROFILE_DEFS` in `lib/rules/catalogue.js`), so an eventmodeling rule also runs under workshop and "only" cannot hold without saying how (§FR-013).)

## Consistency

- [ ] CHK011 Do the flow-step rules (FR-011, User Story 4) and the general resolution rules (FR-005, FR-006) describe one rule, with no special case for flows? [Consistency, Spec §FR-011, §Clarifications] (Reviewer: The spec does not say whether an ambiguous flow step is reported by `flow-step` alone or also by the FR-010 rule, so flows may get two findings or a special case (§FR-010, §FR-011, User Story 4).)
- [ ] CHK012 Is "no JSON change" (FR-004) consistent with every other requirement and success criterion, including SC-002? [Consistency, Spec §FR-004, §SC-002] (Reviewer: Clarification Q3 makes a flow step named at the top level and in a context resolve to the top level, which sets its enumerable `kind` and `context` where main writes null, so the JSON does change for such a model, against FR-004 "for any model" (§FR-004, §Clarifications).)
- [ ] CHK013 Is the parse error for a repeated read model or boundary consistent with the folder-model edge case and with what `docs/LANGUAGE.md` must now say about repeated blocks? [Consistency, Spec §FR-002, §FR-019, §Edge Cases] (Reviewer: `docs/LANGUAGE.md` line 1075 says a read model or boundary written more than once in one scope is one element, and `test/stable-ids.test.js` relies on it, yet FR-019 names only paragraphs that say "unique across the model" (§FR-002, §FR-019).)

## Measurability and scope

- [x] CHK014 Can every success criterion be checked by a command or test, including byte budgets and the bench? [Measurability, Spec §SC-001 to §SC-004]
- [x] CHK015 Are the out-of-scope items stated: archline unchanged, no editor completion for qualified names, no deprecation phase? [Scope, Spec §Assumptions, §FR-022]
