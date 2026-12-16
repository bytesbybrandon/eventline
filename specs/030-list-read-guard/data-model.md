# Data Model: list-read-guard

No parsed-model entities change.
The rule reads `view.query.returns`, which the parser already sets from `@query(returns=...)`.
A finding gains a new rule id, `list-read-guard`, with severity `warn` in every rule set, category `references`, and the command's line.
