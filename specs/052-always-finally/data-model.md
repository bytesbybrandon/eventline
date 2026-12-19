# Data Model: always works like finally

No parsed-model entities change.

- **Command block**: `{ branches, always, returns, position, line }`, as today.
- **alwaysRuns(cmd)**: true when `cmd.always` is set and some branch does not refuse or no branch is the default.
- **Model.recordedEvents(cmd)**: the events of non-refusing branches, plus the `always` events when `alwaysRuns(cmd)`.
- **Model.noMatchResponse(cmd)**: null unless the block has an `always` edge and no default; otherwise `Model.responseOf(cmd, { emits: [], reject: null })`, which is `{ alternative, emission, position? }`, `{ position: true }` or null.
- **Finding `always-repeated`**: `{ severity: 'warn', rule: 'always-repeated', message, line }`, where `line` is the branch's line.
