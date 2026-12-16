# Feature Specification: Report duplicate defaults, non-final defaults, empty guards and repeated guards

**Feature Directory**: `specs/039-default-guard-validation`

**Created**: 2026-12-16

**Status**: Implemented

**Input**: User description: "Issue #65 (https://github.com/bytesbybrandon/eventline/issues/65): the checker only asks whether some default exists, so structurally contradictory branch lists pass. Report duplicate defaults, a default before another outcome, and empty guards. Report exact duplicate guards where they express competing outcomes, without attempting to solve arbitrary predicates. Add structural branch checks at the command and variant grouping boundary and give findings their branch lines. Preserve the documented repeated actor and name variant feature, deciding explicitly how defaults across variants are handled. Keep these checks separate from the always edge of #57."

## Reproduction on main (2026-12-16, eventline-axi 1.19.0)

Every case in the issue still reproduces.

- `user -> choose(id) --[default]--> [choice-made { id }] --[default]--> [other-made { id }] --[later]--> [later-made { id }]`: `validate -f json` exits 0 with only `command-inputs`, `unknown-actor` and `boundaries` (all info).
  The parser keeps three branches: two with `default: true` and one guarded `later`.
  Mermaid draws all three events from `choose`, with `later-made` marked `if later` and neither default distinguished.
- `user -> choose(id) --[]--> [choice-made { id }]`: the parser keeps a branch with guard `""` and `default: false`.
  `validate` reports `missing-default` (warn) because no default exists, and nothing about the empty guard.
- `--[ ]-->` (blank guard) followed by `--[default]-->` reports nothing; the blank guard squashes to `""`.
- `--[small]--> [choice-made] --[small]--> [other-made] --[default]--> [later-made]`: no finding about the repeated `small`.
- On a policy, `--[]-->` is kept as `guard: ""` and reported as `policy-guard` ("has an unguarded rule", info), the same as a rule with no guard.

No example or fixture in the repository (`examples/`, `site/examples/`, `test/fixtures/`) has a duplicate default, a non-final default, an empty guard or a repeated guard inside one command block.
Repeated blocks of one command that each end in their own `--[default]-->` are common in tests, such as `test/board-crossings.test.js` (`issue-62`, `issue-62-callers`, and two `user -> choose(id)` blocks each with a default).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Be told when a command has two defaults (Priority: P1)

A modeler writes `--[default]-->` twice in one command block and runs `validate`.
A finding names the second default at its line.

**Why this priority**: only the first default can ever run, so the second branch's events are drawn but never recorded, which breaks "a diagram draws only what the model states".

**Independent Test**: Validate the issue's reproduction model and check for one duplicate-default finding at the second default.

**Acceptance Scenarios**:

1. **Given** a command block with two `--[default]-->` branches, **When** `validate` runs, **Then** one finding names the command and points at the second default's line.
2. **Given** three defaults in one block, **When** `validate` runs, **Then** each default after the first gets its own finding.
3. **Given** a command written in two blocks that each have one default, **When** `validate` runs, **Then** no finding, because each block is checked on its own.

---

### User Story 2 - Be told when a default is not the last branch (Priority: P1)

A modeler writes a guarded branch or a refusal after `--[default]-->` and runs `validate`.
A finding names each branch that follows the default.

**Why this priority**: the language says default is the final happy path; a branch after it is unreachable, yet the diagram draws it as a real outcome.

**Independent Test**: Validate the reproduction model and check for one finding at the `later` branch.

**Acceptance Scenarios**:

1. **Given** `--[default]--> [a] --[later]--> [b]`, **When** `validate` runs, **Then** one finding names the `later` branch at its line.
2. **Given** `--[default]--> [a] --[bad]--> reject BAD`, **When** `validate` runs, **Then** the refusing branch after the default gets the same finding.
3. **Given** `--[default]--> [a] --[always]--> [b]`, **When** `validate` runs, **Then** no finding, because `always` is not a branch (docs/LANGUAGE.md "Always").
4. **Given** the issue's model (default, default, later), **When** `validate` runs, **Then** the second default gets only `duplicate-default` and the `later` branch gets only `default-not-last`, so no branch is reported twice.
5. **Given** `--[default]--> [a-made] --[]--> [b-made]`, **When** `validate` runs, **Then** the empty-guard branch gets only `default-not-last`, not `empty-guard`.
6. **Given** `--[small]--> [a-made] --[default]--> [b-made] --[small]--> [c-made]`, **When** `validate` runs, **Then** the second `small` gets only `default-not-last`, not `duplicate-guard`.

---

### User Story 3 - Be told when a guard is empty (Priority: P1)

A modeler writes `--[]-->` or `--[ ]-->` on a command and runs `validate`.
A finding says the guard is empty and suggests a condition or `default`.

**Why this priority**: an empty guard reads as neither a condition nor the default, so a reader cannot tell when the branch runs.

**Independent Test**: Validate `user -> choose(id) --[]--> [choice-made { id }]`.

**Acceptance Scenarios**:

1. **Given** a command branch with an empty or blank guard, **When** the model is checked, **Then** `validate` reports one `empty-guard` finding at the branch line, and the model still parses.
2. **Given** `--[]-->` as the only branch, **When** `validate` runs, **Then** the empty-guard finding and today's `missing-default` both appear.
3. **Given** the event-triggered policy `policy P = x-done { id } --[]--> w -> two(id)`, **When** the model is checked, **Then** nothing changes: policy rules are out of scope and `policy-guard` keeps reporting the rule as unguarded.

---

### User Story 4 - Be told when the same guard is written twice (Priority: P2)

A modeler writes `--[small]-->` twice in one command block and runs `validate`.
A finding names the second branch with that guard.

**Why this priority**: the second branch can never run, but it is a narrower and less common mistake than the default cases.

**Independent Test**: Validate the `small`, `small`, `default` model.

**Acceptance Scenarios**:

1. **Given** two branches in one block whose guard text is identical after whitespace is collapsed, **When** `validate` runs, **Then** the later branch gets one finding at its line.
2. **Given** `--[x > 1]-->` and `--[x>1]-->`, **When** `validate` runs, **Then** no finding: guards are compared as text, never as predicates.
3. **Given** two identical guards that record the same events, **When** `validate` runs, **Then** the later branch is reported, because it can never run.

---

### Edge Cases

- Branches written on one line share that line, so every message names the branch's position in the block (`branch 2`) and its outcome, which tells findings on one line apart.
- The short form `-[default]->` and `-[]->` are the same as the long form.
- A default that refuses still counts as a default for these checks; `default-rejects` keeps reporting the refusal.
- Repeated blocks of one command and one command name written by several actors (#62, specs/034) are counted per block: each block is checked on its own, so each may end in its own default.
- The `always` edge is never counted as a branch, a default or a guard (#57).
- A guard with only a block comment inside, such as `--[ /* todo */ ]-->`, is empty: the parser already reads it as `""`.

## Clarifications

### Session 2026-12-16

- Q: Are these parse errors or validation rules? → A: All four are validation rules in the `core` profile; the model still parses and draws.
- Q: What are the rule names and severity? → A: Four separate `warn` rules: `duplicate-default`, `default-not-last`, `empty-guard`, `duplicate-guard`.
- Q: How are repeated blocks of one command and #62's shared commands counted? → A: Per declaration block (one entry of `model.commands`); each block may end in its own default.
- Q: Which duplicate guards are reported? → A: Every exact repeat in one block, whatever the branches record or refuse.
- Q: Are empty guards on policy rules in scope? → A: No; `policy-guard` keeps reporting them.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-000**: Each branch MUST get at most one of the four findings, chosen in this order: `duplicate-default`, then `default-not-last`, then `empty-guard`, then `duplicate-guard`.
  So any branch after the first default gets only `duplicate-default` (if it is a default) or `default-not-last` (otherwise), and the other two rules look only at branches before the first default, or in a block with no default.
- **FR-001**: `check` MUST report each default branch after the first in a command block, at that branch's line, naming the command, as rule `duplicate-default`.
- **FR-002**: `check` MUST report each non-default branch (guarded or refusing) that follows the first default in a command block, at that branch's line, naming the command and the branch's guard, as rule `default-not-last`.
  A default after the first default gets only FR-001's finding (FR-000).
- **FR-003**: A command branch whose guard is empty after whitespace is collapsed MUST be reported by `check` at the branch's line, as rule `empty-guard`; the parser keeps accepting it.
- **FR-004**: `check` MUST report each branch whose guard text, after whitespace is collapsed, equals an earlier branch's guard in the same command block, at the later branch's line, without interpreting the guard, as rule `duplicate-guard`, whatever either branch records or refuses.
  Empty guards are left to FR-003, and a repeat after the first default is left to FR-002 (FR-000).
- **FR-005**: These checks MUST check each command block (one entry of `model.commands`) on its own, so repeated blocks of one actor and name, and several callers of one name, each keep their own default and guards.
- **FR-006**: The `always` edge MUST NOT count as a branch, a default or a guard for FR-000 to FR-004.
- **FR-007**: The four rules all have severity `warn` and MUST be listed in `lib/rules/catalogue.js` in the `core` profile and category `structure`, after `default-rejects`, with `docs/RULES.md` regenerated by `node scripts/build-rules-doc.js`.
  The entries are:

  | Rule | Title | Why | Fix | Bad example | Good example |
  |---|---|---|---|---|---|
  | `duplicate-default` | A command has more than one default branch | Branches are tried in order and the first one that matches runs, so only the first default can ever run. | Keep one --[default]--> branch, or give the others a guard. | `user -> choose(id)\n  --[default]--> [choice-made { id }]\n  --[default]--> [other-made { id }]` | `user -> choose(id)\n  --[other]--> [other-made { id }]\n  --[default]--> [choice-made { id }]` |
  | `default-not-last` | A branch comes after the default branch | Branches are tried in order and the default always matches, so a branch after it can never run. | Move the --[default]--> branch to the end. | `user -> choose(id)\n  --[default]--> [choice-made { id }]\n  --[later]--> [later-made { id }]` | `user -> choose(id)\n  --[later]--> [later-made { id }]\n  --[default]--> [choice-made { id }]` |
  | `empty-guard` | A branch has an empty guard | An empty guard states no condition and is not the default, so a reader cannot tell when the branch runs. | Write the condition between the brackets, or write --[default]--> for the happy path. | `user -> choose(id)\n  --[]--> [choice-made { id }]\n  --[default]--> [other-made { id }]` | `user -> choose(id)\n  --[default]--> [choice-made { id }]` |
  | `duplicate-guard` | Two branches of one command have the same guard | Branches are tried in order, so the first branch with a guard always wins and the later one with the same guard can never run. | Merge the two branches, or write the condition each one needs. | `user -> choose(id)\n  --[small]--> [choice-made { id }]\n  --[small]--> [other-made { id }]\n  --[default]--> [later-made { id }]` | `user -> choose(id)\n  --[small]--> [choice-made { id }]\n  --[tiny]--> [other-made { id }]\n  --[default]--> [later-made { id }]` |

  `docs/LANGUAGE.md` MUST say, next to "Explicit Fallback", one sentence per line with no em dashes: branches are tried in order and the first whose guard matches runs; a command block has at most one `--[default]-->` and it is the last branch; a guard is never empty; and one block never repeats a guard.
- **FR-007a**: The messages MUST be exactly these, where `<cmd>` is `actor -> name`, `<n>` is the branch's 1-based position among the block's branches (the `always` edge not counted), `<guard>` is the guard text as kept by the parser, and `<outcome>` is `recording [e1, e2]` with the branch's event names in order, `recording nothing` for an empty event list, or `refusing with CODE`:
  - `duplicate-default`: `Command "<cmd>" has default <k> of its --[default]--> branches (branch <n>, <outcome>); only the first default can run. Remove it or give it a guard.`, where `<k>` counts the block's defaults from 1, so the first reported one is default 2.
  - `default-not-last`: `Command "<cmd>" has --[<guard>]--> (branch <n>, <outcome>) after its --[default]--> branch; branches are tried in order, so it can never run. Move the default to the end.`
  - `empty-guard`: `Command "<cmd>" has an empty guard --[]--> (branch <n>, <outcome>); write the condition, or --[default]--> for the happy path.`
  - `duplicate-guard`: `Command "<cmd>" repeats the guard --[<guard>]--> of branch <m> (branch <n>, <outcome>); the earlier branch always wins, so this one can never run. Merge them or change one condition.`, where `<m>` is the position of the first branch in the block with that guard.
- **FR-008**: Existing findings MUST NOT change: `missing-default`, `default-rejects` and `policy-guard` keep their behavior, and the board, Mermaid, DOT and SVG output are unchanged.
- **FR-009**: The checks MUST be linear in the number of branches, since `lib/rules/` is P0 (PERFORMANCE-STANDARDS.md), and the PR carries `node scripts/bench.js` tables from before and after.

### Key Entities

- **Command block**: one entry of `model.commands`, with `branches: [{ guard, default, emits, reject, line }]` in source order and an optional `always` edge outside `branches`.
- **Branch line**: `branch.line`, already set by the parser and already used by `default-rejects`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The issue's reproduction model gives exactly one duplicate-default finding and one non-final-default finding, at the second default and at the `later` branch.
- **SC-002**: `--[]-->` and `--[ ]--> ` on a command each give one `empty-guard` finding.
- **SC-003**: The `small`, `small`, `default` model gives exactly one repeated-guard finding, at the second `small`.
- **SC-004**: Every example and fixture in the repository validates with the same findings as on main, and the guarantee goldens do not change.
- **SC-005**: All existing tests pass; new tests in `test/rules.test.js` cover each user story's scenarios.

## Assumptions

- The checks are validation rules in `lib/rules/core.js`, next to `default-rejects` and `missing-default`.
- "Exact duplicate" means equal text after the parser's whitespace collapse, compared with case kept.
- Policy rules, `--[default]-->` inside policies and the order of policy rules are out of scope.
- The release note names the new rules; the version is set at merge.

## Overlap with other open work

- #64 (refusal guards on board exports) changes how the diagram shows `reject` branches; this feature changes no diagram output, so the overlap is limited to tests that build models with refusing branches.
- #67 (boundary binding labels) touches the board and boundary rules; overlap is limited to `lib/rules/catalogue.js` and the generated `docs/RULES.md` if #67 adds a rule, which is a text merge.
- #57 (always edge) has landed; FR-006 keeps these checks apart from it.
