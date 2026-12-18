# Research: open rule catalogue with tiers and namespaces, and composable profiles

## R1: Composition in the browser

Decision: resolve with the kernel's `resolveProfiles` from a new subpath `@productline/kernel/profiles`, against a fixed host built from the catalogue (Q1).
Rationale: one implementation of `includes`, `severity` and `demote`; `resolveProfiles` needs only `profiles()` and `rules()` from its registry argument, so the pure path never loads `createRegistry`.
Measured: a throwaway prototype with both new subpaths took `site/eventline.js` from 60,547 to 61,476 bytes gzip (+929), before removing the `slicerm` and workshop branches.
Alternatives: eventline's own composition for its four profiles (two implementations); bundling the registry (about 5,400 bytes).

## R2: Caching resolved profiles

Decision: cache the fixed-host result per list (`names.join('\u0000')`); no cache with extensions.
Rationale: `resolveProfiles` walks every rule (about 70) and builds two maps; the playground checks on every keystroke under the same list.
With extensions the registry is built per `check` call today, so caching adds nothing.

## R3: Severity from the resolved profiles

Decision: every eventline finding takes `resolved.severity('eventline', rule)`.
Evidence: every rule module builds findings with the catalogue severity (`issue()` in `lib/rules/profile.js`, `finding()` in `lib/rules/core.js` and `lib/rules/ids.js` with literal levels equal to the catalogue's); a scan of every literal `finding('<level>', '<rule>'` found none that differs, and every example under every profile gave catalogue severities (or `slicerm`'s raised ones).
The `@link` findings in `lib/diagram/links.js` use `warn`, the catalogue's level for their rules.
The equivalence test (SC-002) guards the rest.

## R4: Per-rule catching in `runRules`

Decision: catch per rule in the kernel and report `rule-failed` with `cause` (`thrown`, `rule-outside`, `finding-shape`); the rule's other findings are dropped.
Rationale: matches #158 and #159's per-carrier catching; `cause` lets conformance tell a namespacing failure from a crash without parsing text (team lead).
The kernel is `private` at 0.0.0, so the change breaks no published user.

## R5: Extension rule findings and `@accept`

Decision: extension rule findings join eventline's findings before `accepted()`; acceptance matches on `namespace` and `rule`.
Rationale: User Story 3 needs them accepted and reported as `accept-unused`; carrier and `rule-failed` findings are invariants and stay after `accepted()`.

## R6: The board with extension profiles

Decision: `buildBoard` resolves with the registry when `extensions` are given, through `registryFor()` in the stubbed `lib/rules/extensions.js` (Q4).
Rationale: `example:strict` includes `eventline:eventmodeling` only in its definition, which only the registry has.
In the browser `extensions` are never given, so the stub is never reached by the board.
