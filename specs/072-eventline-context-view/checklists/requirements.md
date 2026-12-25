# Requirements Quality Checklist: Draw a large eventline model one context at a time

**Purpose**: Check that the requirements of spec 072 are complete, clear, consistent and measurable before planning.
**Created**: 2026-12-25
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Does the spec state, for every diagram kind, what `--context` draws and what it leaves out (FR-003, FR-008)? (Reviewer: FR-003 says "exactly" but omits timer boxes, implied to-do read models under a profile and repeats, FR-008 leaves the system box and the "depends on" outside systems of a narrowed context diagram unstated, and "the contexts it shares an event with" also matches a third context that uses the same event with no arrow to X.)
- [x] CHK002 Does the spec say how each kind of element another context states is drawn: an event, a read model, a command and a named policy (FR-006)?
- [x] CHK003 Are the errors for an unknown context, a model without contexts and `--links` with `--context` given with their wording and exit code (FR-005, FR-010)?
- [ ] CHK004 Are the columns, order and formats of the `contexts` listing, including the row for statements outside any context, fully specified (FR-009)? (Reviewer: FR-009 does not say how one context written in several blocks or files becomes one row, whose role and description win, how `uses` and `usedBy` are encoded in a TOON row versus the Key Entity arrays, or whether `(outside any context)` appears in other rows' lists.)
- [ ] CHK005 Is the context `deps` prints defined for every entity kind, including events recorded nowhere and entities outside any context (FR-012)? (Reviewer: FR-012 ignores an event declared inside a context, which LANGUAGE.md says belongs to that context while nothing records it, leaves an undeclared worker run by policies in several contexts undefined, and "first" is ambiguous because emittedBy lists commands before policies rather than in written order.)

## Clarity

- [x] CHK006 Is "more than 60 names" defined by which names are counted and how duplicates count (FR-011)?
- [x] CHK007 Is it clear that the exact wording of the mark on another context's elements is left to the plan, and where it will be documented (FR-006, FR-015)?
- [ ] CHK008 Are `uses` and `usedBy` defined unambiguously in terms of recording and using events, and tied to the context map's arrows (FR-009)? (Reviewer: FR-009 gives the `(outside any context)` row ties but also requires every pair to be one the context map joins, and the context map has no node for it and drops context-less elements.)

## Consistency

- [x] CHK009 Do the acceptance scenarios, edge cases and functional requirements agree on what is drawn for an event recorded in several contexts?
- [x] CHK010 Is the rule that text, names and checks cover the whole model (FR-004) consistent with every user story and with the home view change (FR-011)?
- [x] CHK011 Are the recorded clarifications reflected in every requirement and edge case they affect, with no marker left?

## Measurability

- [ ] CHK012 Can SC-001's time and width limits be measured on the generated model with a stated method? (Reviewer: SC-001 names no reference machine, no harness or bench row, and no warm or cold measurement, and a 15 ms wall-clock limit is not a stable CI assertion.)
- [x] CHK013 Is "byte-identical to main" in SC-003 bounded to a stated set of models and diagram kinds?
- [ ] CHK014 Are the bench and bundle criteria (SC-004, SC-005) stated with baselines and limits? (Reviewer: SC-005 gives no baseline for site/diagrams.js, which is 4,884 bytes on main, and SC-004's 5% over three runs does not fit the bench, whose 50x cells run once and which PERFORMANCE-STANDARDS.md already calls too noisy, using a median of 50 alternating runs for its 5% gate.)

## Scope and constraints

- [x] CHK015 Are the boundaries of the feature stated: no editor or playground change, one context at a time, no zoom inside a context, no language change?
- [ ] CHK016 Does the spec keep the library pure and forbid mutating or re-deriving the given model (FR-002), with the reason recorded? (Reviewer: FR-002 states the rule, but the reason points to research notes that do not exist in the spec folder.)
