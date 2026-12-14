# Research: always edge

## R1: Where an always edge lives in the parsed model

- **Decision**: a new command field `always: { emits, line }`, `null` when absent.
- **Rationale**: FR-002 says `always` is not a branch for any purpose; keeping it out of `branches` makes every branch-counting rule correct with no change.
- **Alternatives considered**: a branch flagged `always: true`; rejected because every branch reader would need an exclusion, and a missed one silently miscounts.

## R2: How readers see always events

- **Decision**: `Model.recordings(cmd)` returns `cmd.branches`, plus one branch-shaped entry `{ guard: 'always', always: true, default: false, emits, reject: null, line }` when `cmd.always` is set.
  Readers of recorded events switch to it: `Model` emittedBy, `eventFields`, scenario emits, `knownPayload`, `unsourced-event-field`, the event contract, the `commands` and `deps` outputs, `eventsOf` in system diagrams, and the board.
- **Rationale**: one place decides what "recorded" means (constitution III), and the branch-shaped entry lets readers keep their loops.
- **Alternatives considered**: editing each reader to also read `cmd.always`; rejected as ten copies of the same rule.

## R3: Severity of "always events can never be recorded"

- **Decision**: reuse `no-events` (warn), with the message `Command "X" never records an event: every branch refuses, so its always events are never recorded`.
- **Rationale**: the case is exactly a command that never records; a new catalogue rule would duplicate it.
- **Alternatives considered**: a new error rule; rejected because the model is still valid, only pointless.

## R4: Detecting misuse

- **Decision**: in `parseCommand`, a guard equal to `always` takes the always path; a guard containing `always` as one comma-separated condition is a parse error; a second `always`, `reject` after `always`, or `[]` after `always` is a parse error on the edge's line; a command with `always` and no branch fails on the command's line.
  In `parsePolicy`, a guard equal to or containing `always` is a parse error on the rule's line.
- **Rationale**: matches FR-003 and the clarification; parse errors already carry lines.

## R5: Editors

- **Decision**: add `always` beside `default` in the playground `TOKEN` pattern (the modeling app loads the same file) and in the docs grammar `clause` rule.
- **Rationale**: FR-009; no third highlighter exists.

## R6: Goldens and release

- **Decision**: regenerate the guarantee goldens with `UPDATE_GOLDENS=1`, review that the only change is `"always": null` on commands, and bump `package.json` to 1.9.0.
  The PR description opens with the meaning change for a guard named `always`, as the release notes source.
- **Rationale**: the field is an additive contract change; the clarification fixed the version.
