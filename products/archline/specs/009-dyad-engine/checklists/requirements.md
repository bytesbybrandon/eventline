# Specification Quality Checklist: Re-adopt the Dyad engine at its latest commit

**Purpose**: Validate specification completeness and quality before implementation

**Created**: 2026-12-22

**Feature**: [spec.md](../spec.md)

## Content Quality

- [ ] CHK001 The spec states what changes for users of the library, CLI and site, and why, for each user story
- [ ] CHK002 Every owner decision given with the task appears in Clarifications and in an FR
- [ ] CHK003 Every decision the spec makes on its own is listed as reversible
- [ ] CHK004 Docs use one sentence per line and no em dashes

## Requirement Completeness

- [ ] CHK005 Every FR is testable, and each names its source (owner, Dyad, or an earlier spec)
- [ ] CHK006 Every claim about Dyad at `e073b39` (files, functions, codes, behavior) matches its code
- [ ] CHK007 Every claim about archline (files, specs, tests, in-flight work) matches `origin/main` and the open issues and pull requests
- [ ] CHK008 The pins match `npm view` on the date given
- [ ] CHK009 Appendix A matches Dyad's `domain/decider.js`, apart from the listed renames and B11
- [ ] CHK010 Appendix B lists every place the final engine differs from Dyad's drawing, each with its source and phase
- [ ] CHK011 Appendix D maps every Dyad e2e test to an archline test or to a UI issue with a reason
- [ ] CHK012 Appendix E sorts every spec 002 finding (F1 to F8, Q1 to Q14 except the deferred Q9 and Q11)
- [ ] CHK013 Whether #229, #230 and #231 are done in Dyad is stated and matches its code
- [ ] CHK014 Edge cases cover empty models, groupings that lose members, imports, ids, and eventline 1.28's removals

## Success Criteria

- [ ] CHK015 The success criteria include Dyad's engine tests and e2e expectations reproduced as archline tests (SC-001)
- [ ] CHK016 The success criteria allow recordings to change only where Appendix B lists the difference (SC-002, SC-003)
- [ ] CHK017 The performance criteria are measurable and match PERFORMANCE-STANDARDS.md and spec 005

## Plan Readiness

- [ ] CHK018 Each phase is one pull request, starts with failing tests, and the first phase records behavior before code changes
- [ ] CHK019 The plan says how #237, #244, #245, #249, #251, #252 and PR #256 are carried
- [ ] CHK020 Every phase keeps `node --test`, the measure gate and the disclosure check green
- [ ] CHK021 Constitution principles that change are amended in the phase that needs them, with the version bump
- [ ] CHK022 Open questions are only those that need the owner, each with a recommendation
- [ ] CHK023 tasks.md covers every FR and every phase step of plan.md

## Notes

- Items are checked by the independent reviewer; verdicts are in [review.md](../review.md).
