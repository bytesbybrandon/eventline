# Data Model: default-guard-validation

No parsed-model entities change.
The rules read the existing command block: `branches: [{ guard, default, emits, reject, line }]` in source order, where a default has `guard: null` and an empty guard is `''`, and the `always` edge sits outside `branches`.
Findings gain four rule ids, all with severity `warn`, profile `core`, category `structure`, and the offending branch's `line`: `duplicate-default`, `default-not-last`, `empty-guard`, `duplicate-guard`.
Their messages are fixed by FR-007a of [spec.md](./spec.md), and each branch gets at most one of them (FR-000).
