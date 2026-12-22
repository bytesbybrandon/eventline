# Data Model: loose ends on the board

No model, JSON or CLI shape changes.

- **Live event**: an event name in the set `liveEvents(model)` returns: recorded by a command (`Model.recordedEvents`), recorded by a policy rule, or the trigger event of a policy.
- **Loose end**: a board id `unusedIds` returns: `view:<box>` for a read model box no read, `@trigger` or live source keeps, and `pol:<worker>` for a declared worker no policy runs.
- **Board option**: `showUnused` (unchanged name); `false` removes the loose ends through `pruneBoard`, `true` and the default draw everything.
- **Playground**: checkbox `#pg-show-unused` labelled "Show loose ends", remembered under `eventline.showUnused` (unchanged).
