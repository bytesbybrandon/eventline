# Requirements Quality Checklist: Draw a large eventline model one context at a time

**Purpose**: Check that the requirements of spec 072 are complete, clear, consistent and measurable before planning.
**Created**: 2026-12-25
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Does the spec state, for every diagram kind, what `--context` draws and what it leaves out (FR-003, FR-008)?
- [ ] CHK002 Does the spec say how each kind of element another context states is drawn: an event, a read model, a command and a named policy (FR-006)?
- [ ] CHK003 Are the errors for an unknown context, a model without contexts and `--links` with `--context` given with their wording and exit code (FR-005, FR-010)?
- [ ] CHK004 Are the columns, order and formats of the `contexts` listing, including the row for statements outside any context, fully specified (FR-009)?
- [ ] CHK005 Is the context `deps` prints defined for every entity kind, including events recorded nowhere and entities outside any context (FR-012)?

## Clarity

- [ ] CHK006 Is "more than 60 names" defined by which names are counted and how duplicates count (FR-011)?
- [ ] CHK007 Is it clear that the exact wording of the mark on another context's elements is left to the plan, and where it will be documented (FR-006, FR-015)?
- [ ] CHK008 Are `uses` and `usedBy` defined unambiguously in terms of recording and using events, and tied to the context map's arrows (FR-009)?

## Consistency

- [ ] CHK009 Do the acceptance scenarios, edge cases and functional requirements agree on what is drawn for an event recorded in several contexts?
- [ ] CHK010 Is the rule that text, names and checks cover the whole model (FR-004) consistent with every user story and with the home view change (FR-011)?
- [ ] CHK011 Are the recorded clarifications reflected in every requirement and edge case they affect, with no marker left?

## Measurability

- [ ] CHK012 Can SC-001's time and width limits be measured on the generated model with a stated method?
- [ ] CHK013 Is "byte-identical to main" in SC-003 bounded to a stated set of models and diagram kinds?
- [ ] CHK014 Are the bench and bundle criteria (SC-004, SC-005) stated with baselines and limits?

## Scope and constraints

- [ ] CHK015 Are the boundaries of the feature stated: no editor or playground change, one context at a time, no zoom inside a context, no language change?
- [ ] CHK016 Does the spec keep the library pure and forbid mutating or re-deriving the given model (FR-002), with the reason recorded?
