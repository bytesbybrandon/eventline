# Requirements Checklist: read-your-own-writes with positions

**Purpose**: Test whether the requirements for #88 are complete, clear and consistent before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Is the full syntax of `@position` and `@awaits(...)` specified, including where each may be written and the separator of `@awaits`? [Completeness, Spec §FR-001, §FR-005]
- [x] CHK002 Is every malformed form of `@position` and `@awaits` that is a parse error listed, including empty, keyed, quoted, repeated names and repeated annotations? [Completeness, Spec §FR-002, §FR-006]
- [ ] CHK003 Is it defined whether a position is returned for every outcome: a branch with an alternative, a branch with none, an `always`-only recording, a refusal and a failed write? [Completeness, Spec §FR-003, Edge Cases] (Reviewer: A non-refusing branch that records nothing, such as `--[x]--> []` with no `--[always]-->` edge, which the parser accepts, is not said to return or not return a position (§FR-003, Edge Cases).)
- [x] CHK004 Are the id, profile, severity, category, line, message content and repeat count of `unknown-await` and `unrelated-await` specified, including how they interact on one name? [Completeness, Spec §FR-008]
- [x] CHK005 Are the shapes and placements of `position` and `awaits` in the parsed model and `parse -f json` specified, and is it stated that `annotations` keeps no raw entry? [Completeness, Spec §FR-004, §FR-007]
- [x] CHK006 Are the documentation changes listed file by file, including how `@strong`, inline read models and position waits relate? [Completeness, Spec §FR-011]

## Clarity

- [ ] CHK007 Are the board note texts for a position with and without `@returns`, and for `@awaits`, given exactly, including clipping? [Clarity, Spec §FR-009, User Story 4] (Reviewer: The texts are exact, but the place of the `awaits` note among a read model's `from` and `read in` notes is not stated (§FR-009, User Story 4).)
- [x] CHK008 Is it clear when the `returns` and `awaits` columns appear in `commands` and `triggers`, where they sit, and what each kind of row shows? [Clarity, Spec §FR-010, User Story 4]
- [ ] CHK009 Is the new answer of `responseOf(cmd, branch)` for a command with `@position` stated for every kind of branch, without changing answers for commands without it? [Clarity, Spec §FR-014] (Reviewer: The answer for a non-refusing branch that records nothing, such as `--[x]--> []`, is not stated: `null` or `{ position: true }` (§FR-014).)
- [x] CHK010 Is it clear how a command name in `@awaits` resolves when several lines or several actors share that name? [Clarity, Edge Cases, Spec §FR-008]

## Consistency

- [x] CHK011 Is the position's meaning consistent with #87's rules for refusals, conflicts and `--[always]-->` events? [Consistency, Spec §FR-003, specs/021-command-returns §FR-003]
- [x] CHK012 Is the meaning of `@strong` stated consistently in the Clarifications, Edge Cases, Assumptions and FR-011, and does it agree with #86's `strong-async-read` having no exemption for waits? [Consistency]
- [ ] CHK013 Does the byte-for-byte output promise of FR-010 agree with every new column and note, including the `returns` column now appearing for `@position` alone? [Consistency, Spec §FR-009, §FR-010] (Reviewer: User Story 1 scenario 2, User Story 2 scenario 3 and User Story 4 scenario 6 promise every listing byte for byte, but FR-010 excepts the `rules` listing and `docs/RULES.md`, which gain the two rules.)

## Acceptance criteria and scope

- [x] CHK014 Can each User Story 3 mistake be checked as exactly one finding, with the model that produces it described well enough to write the test? [Measurability, Spec §SC-003]
- [x] CHK015 Are the out-of-scope items stated: the inline-await check, position encoding and passing, timeouts, several stores, and waits on `from [...]` reads? [Scope, Edge Cases, Assumptions]
- [x] CHK016 Is it stated what happens to models that already wrote `@position` or `@awaits` as free annotations, and where the release note says so? [Coverage, Spec §FR-015]
