# Research: rule sets as extensions, and deprecation notes

## R1: Who runs the rule sets

- Decision: without extensions, eventline's own loop (`runSets` in `lib/rules/host.js`) runs the active set checks on the plain model; with extensions, the kernel's `runRules` runs them through the registry (Q1).
- Rationale: these numbers were measured on prototypes in this copy.
  - The own loop took the bundle to 62,345 bytes gzip, and to 62,520 with `deprecated-construct`.
  - `check` at 50x took 2.5, 4.6 and 4.0 ms under core, eventmodeling and slicerm, against main's 2.8, 4.7 and 4.4 ms.
  - With extensions, the sets really pass through the registry, as the first acceptance criterion asks.
- Alternatives considered:
  - `runRules` on the pure path: 63,389 bytes, and 35.1, 29.5 and 33.3 ms at 50x; it also brings in the overlay code `test/site.test.js` bans.
  - The registry in the bundle: 66,969 bytes before the move, over the 64,000-byte budget.
  - Giving the registry the host without checks: the sets would never run through the registry outside the conformance test.

## R2: Conformance on eventline's host

- Decision: fix the kernel's read-only view to recognise `Map` and `Set` by their tag, and make `translation-no-dedupe` call `actorKind` through `Model.prototype` on the plain model.
- Rationale: on the prototype the suite failed for two reasons, and fixing both made all seven examples pass.
  - The sandbox's own `Map` makes `target instanceof Map` false.
  - The suite's `structuredClone` of the sample drops `Model`'s methods.
- Alternatives considered:
  - Cloning the samples inside the sandbox realm: a larger change, and it would leave the view broken for any other cross-realm host.
  - Passing the model unclone: the determinism check relies on a fresh copy for each run.

## R3: The skip and `profile-outside`

- Decision: `runRules` with `profiles` skips a rule that is off before calling its `check`. A check that reports a rule of another profile gives `rule-failed` with cause `profile-outside`.
- Rationale: the owner's addition removes the cost of sets that are off on `--extension` runs. The team lead's decision makes the only way a skip could lose findings, a cross-profile report, loud instead of silent. No rule today reports across profiles: the kernel example's only rule reports itself, and eventline's sets report only their own profile's rules.
- Alternatives considered: running a check when any rule it may report is on. That needs every check to declare what it reports, and nothing declares it today.

## R4: Where `needsImpliedReadModel` lives

- Decision: a static `Model.needsImpliedReadModel(model, pol)`, re-exported by the board (Q2).
- Rationale: both the rule and the board already require `lib/model.js`. The rule module stops loading the board, which keeps the diagram code out of the conformance sandbox's load.
- Alternatives considered:
  - A new one-function module: one more file for no gain.
  - Passing the answer in the view: a kernel contract change.

## R5: `hotspot-open` in the set

- Decision: split `hotspotOpen(model)` from `hotspotIssues`, and make it the first part of the eventmodeling set's check (Q3).
- Rationale: every eventmodeling rule goes through the set. The only change is the order of open-hotspot findings, which the owner accepted.
- Alternatives considered: leaving `hotspot-open` in the core pass, which leaves one eventmodeling rule wired by hand.

## R6: The system subject

- Decision: `deprecated-construct` carries `subject: { kind: 'system', name, line, endLine: line }`, and `enrich` keeps a carried subject.
- Rationale: `statements()` has no system entry. Adding one would give `event-naming`'s finding on the system line a subject, which changes 1.23 output.
- Alternatives considered: a system entry in `statements()`, which changes existing findings.

## R7: The version in the conformance fixture

- Decision: `test/fixtures/eventline-host.js` spreads `HOST` and adds a version literal.
- Rationale: the conformance sandbox loads every relative require as JavaScript, so `package.json` cannot be read there. The version matters only for `requires`, and the eventline host requires nothing.
- Alternatives considered: teaching the sandbox to load JSON, a kernel change with no other user.

## R8: A test-only throwing set check

- Decision: replace one `DEPRECATED` entry's `uses` with a function that throws, give it a replacement, and restore both in a `finally`.
- Rationale: the deprecations seam already exists for FR-016. It is reached by the eventmodeling set on both paths, so one throw tests both.
- Alternatives considered: a stub module swapped through `require.cache`. That is more machinery, and it is fragile with the registry's frozen definition.

## R9: Version

- Decision: no version is bumped. The release that ships this bumps `@productline/kernel` to 0.1.1 with a note naming the skip and `profile-outside`, and moves eventline-axi's exact pin to it.
- Rationale: the brief forbids version bumps in lane PRs.
