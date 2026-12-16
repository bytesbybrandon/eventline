# Data Model: repeated-command-actors

No parsed-model entities change.
The board's internal command group, built by `commandGroups`, is keyed by command name instead of by actor and name, and gains `callers: [{ actor, id, label, triggers, paramLists, ranges }]`, one per distinct actor (compared without case) in source order.
The group's `actor`, `params`, `triggers` and `ranges` keep their meaning: the first declaration's actor and parameters, and every declaration's triggers and ranges.
Board nodes gain actor boxes with ids `actor:<name>@<slug>` for second and later callers, in the actor lane and the command's column.
A finding gains a new rule id, `command-signature-mismatch`, with severity `warn`, profile `core`, category `structure`, and the differing declaration's line.
