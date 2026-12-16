# Research: repeated-command-actors

## R1: Where the collapse happens

- Decision: fix it in `commandGroups`, `placeCommands` and `hangEvents` in `lib/diagram/board.js`.
- Rationale: `commandGroups` keys groups by lowercased actor and name, so the reproduction makes two groups, but `placeCommands` names their boxes `actor:<name>` and `cmd:<name>`, and `g.put` returns the box that already exists, so the second group lands on the first group's boxes and its actor and parameters are lost. Grouping by name makes one group, and the callers list keeps every actor.
- Alternatives considered: keep two groups and give each its own ids. Rejected by the owner's answer to Q1 (one shared command).

## R2: Callers

- Decision: a caller is a distinct actor of a command name, compared without case, in source order of its first declaration. Its label is the declared actor's name when the actor is declared, else the actor as first written, as today. Its ranges are the start lines of its own declarations.
- Rationale: matches FR-001 and today's board, which already compares actors without case (`h.actors`, the group key).

## R3: Actor box ids

- Decision: the first caller keeps `actor:<name>`. Each later caller gets `actor:<name>@<slug>`, where `slug` is the function in `lib/diagram/links.js`; if that id is already taken, the next free `-2`, `-3`, ... on the caller's own slug, in source order (FR-006).
- Rationale: models without repeats keep their ids, and the suffix rule makes ids unique for any set of actor names.
- Note: `slug` is a one-line function in `links.js`, which requires `board.js`, so the board keeps its own copy of the one line to avoid a circular require.

## R4: Trigger arrow labels

- Decision: `triggerArrow` takes the caller's own triggers. A caller whose parameter lists all equal the box's (the first declaration's) keeps today's label. Otherwise the label is the trigger label, ` · `, then its lists in parentheses joined by ` | `, clipped at 32 characters (FR-004).
- Rationale: for a model without repeats the only caller holds every trigger, so its label is today's.

## R5: The new rule

- Decision: `signatureIssues(model)` in `lib/rules/core.js` keeps the first declaration of each name in a Map and reports `command-signature-mismatch` (warn, profile `core`, category `structure`) on each later declaration whose `paramDefs` differ (names, order, types, optional marks), with the message `Command "<actor> -> <name>(<params>)" on line <n> takes other parameters than "<actor> -> <name>(<params>)" on line <m>; give one command one parameter list`, on line n.
- Rationale: `core` runs under every rule set, as SC-003 asks; a later declaration that equals the first is silent, so a third declaration equal to the second but not the first is reported once against the first.
- Alternatives considered: category `references`. Rejected: nothing points at a missing name.

## R6: Effect on shipped content

- Decision: no guarantee golden changes. The scan of 2026-12-16 over every tracked model file, the `eventline` blocks in the docs and the inline models in the tests finds no command name repeated across actors or parameter lists. `docs/ACTORS.md` repeats `makeRequest` for `user` and `admin`, but in a `text` block, which no test or docs site page draws; its board would gain an `admin` box when drawn.
- Rationale: SC-002.

## R7: Rules that keep their identity

- Decision: `missing-default` and `scenario-then-mismatch` keep `actor>name`; `rejection-uncovered` and `slice-no-scenario` keep the name. Tests cover a shared command with bob missing a default and a scenario under alice expecting an event only bob records.
- Rationale: FR-005; the rules are not loosened.

## R8: Sequencing with #63

- Decision: build on #63's live branch now, rebase as it moves, and rebase onto main after it merges before opening the PR (owner decision, 2026-12-16). #63 changes `hangBranch` and maybe `hangEvents` and `addEdge`; this change touches `hangEvents` only to list caller boxes, so the rebase has one small text conflict.
- Rationale: FR-003 relies on #63's combined condition across every declaration that shares a command box.

## R9: Release

- Decision: a minor release: the board draws actors it dropped before, and a new warn rule appears. The version is set at merge; the PR body carries the release note.
