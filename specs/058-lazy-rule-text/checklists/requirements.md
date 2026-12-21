# Requirements Quality Checklist: Strip rule explanations from the site bundle

**Purpose**: Check that the spec's requirements are complete, clear, consistent and testable before planning.
**Created**: 2026-12-21
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Does the spec name every catalogue field that leaves `site/eventline.js` and every field and export that stays, so a reviewer can tell from the text alone what the browser catalogue holds? [Completeness, FR-001, FR-002]
- [ ] CHK002 Does the spec name every surface that must stay byte for byte (`lib/index.js` `RULES`, `eventline-axi rules` in every format, `docs/RULES.md`) and every site file that must not change? [Completeness, FR-004, FR-005]
- [ ] CHK003 Are all the places that describe the browser bundle's contents or size named, so none is left stale (test, `PERFORMANCE-STANDARDS.md`, `docs/ARCHITECTURE.md`)? [Completeness, FR-007, FR-008]
- [ ] CHK004 Does the spec say what happens to a prose field added to a rule later, so the strip cannot silently drop a field the checks read? [Completeness, Edge Cases]

## Clarity

- [ ] CHK005 Is "at build time" clear enough that a reviewer can tell the rule text stays authored only in `lib/rules/catalogue.js`, with no second hand-kept copy? [Clarity, FR-001, FR-004]
- [ ] CHK006 Is "every field but `why`, `fix` and `example`" stated precisely for `window.eventline.RULES`, including the order of rules and the optional `slicerm` field? [Clarity, FR-002, Clarifications]
- [ ] CHK007 Are the size figures labelled as measured or estimated, with the method and its accuracy stated? [Clarity, Measurements, SC-001]

## Consistency

- [ ] CHK008 Is the narrowed scope (no in-page explanation, no new file) consistent across the Input note, Clarifications, user stories, requirements and success criteria, with no leftover loader or second budget? [Consistency]
- [ ] CHK009 Is the promise that the "why" link stays as it is (FR-005) consistent with User Story 1's findings list scenario? [Consistency, FR-005, User Story 1]
- [ ] CHK010 Is the "no P0 body changes" requirement consistent with the strip happening in the build script rather than in `lib/`? [Consistency, FR-001, FR-009]

## Testability and coverage

- [ ] CHK011 Can the freshness requirement be checked without a browser, and does it cover every kept field of all 93 rules and `check()` in every profile for every example? [Measurability, FR-003, FR-006, SC-002]
- [ ] CHK012 Is there a requirement that fails when any rule in the bundle still carries a stripped field, not only one that compares kept fields? [Coverage, FR-006]
- [ ] CHK013 Is SC-001's size target measurable with the test's own method and stated against a fixed baseline? [Measurability, SC-001]
- [ ] CHK014 Is the claim that browser `check()` reads no stripped field backed by a requirement and a test, not only by an edge-case note? [Coverage, FR-003, Edge Cases]
- [ ] CHK015 Is the interaction with lane #212's rebuild of `site/eventline.js` stated as an assumption with what to do on rebase? [Coverage, Assumptions]
