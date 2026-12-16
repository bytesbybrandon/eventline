# Data Model: inline-await

No parsed-model entities change.
The rule reads `view.update` and `view.awaits`, which the parser already sets from `@update(...)` and `@awaits(...)`.
A finding gains a new rule id, `inline-await`, with severity `warn`, profile `core`, category `references`, and the read model's line.
