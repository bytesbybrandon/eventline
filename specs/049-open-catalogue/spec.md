# Feature Specification: Open rule catalogue with tiers and namespaces, and composable profiles

**Feature Directory**: `specs/049-open-catalogue`

**Created**: 2026-12-17

**Status**: Implemented

**Input**: User description: "Issue #160 (https://github.com/bytesbybrandon/eventline/issues/160): Open rule catalogue with tiers and namespaces, and composable profiles. Every catalogue entry gains `namespace` and `tier`; every finding gains `namespace`, `tier` and `source`; `@accept` takes `rule`, `eventline.rule` and `ns.rule`; a check runs under an ordered list of profiles written `namespace:name`, composed with `includes`, `severity` and `demote`; eventline's four profiles are written in that shape with today's behaviour; `--profile` is repeatable; the board draws the implied read model when the resolved list includes `eventline:eventmodeling`; `RULES`, `eventline-axi rules` and the rules reference show namespaces and tiers and a loaded extension's rules."

## Reproduction on main (2026-12-17, eventline-axi 1.22.0)

- `check(model, { profile: 'eventline:slicerm' })` throws `Unknown profile "eventline:slicerm". Choose one of: core, workshop, eventmodeling, slicerm`; `check` takes no `profiles`.
- `@accept(rule="eventline.no-events", reason="x")` is `accept-invalid`: `An @accept on "place" needs rule="..." naming a rule in the catalogue, and "eventline.no-events" is not one`; `@accept(rule="arch.x", ...)` is `accept-invalid` the same way.
- `check(model, { extensions: [example], profile: 'eventmodeling' })` on a model with a command and no owner reports no `unowned-command`: extension rules do not run.
- eventline's findings have no `namespace`, `tier` or `source`; a finding with no line has `line: ""` (`boundaries`). Kernel and extension findings (#157 to #159) have `namespace` and `tier` and no `category`, `profile`, `slice` or `docs`, and `accepted()` and the workshop step do not apply to them.
- `slicerm` raises a rule's severity through a per-rule `slicerm` field in `lib/rules/catalogue.js`; `enrich()` in `lib/rules/index.js` applies it, and the workshop step in `check()` sets every non-core finding to info.
- The registry host in `lib/rules/extensions.js` gives eventmodeling and slicerm rules `tier: 'extension'`, and its four profiles carry no `severity` and no `demote`.
- `buildBoard()` in `lib/diagram/board.js` takes one `profile`, checks it against the same four names, and draws the implied to-do read model for every profile but `core`.
- `site/eventline.js` is 60,547 bytes gzip against the 64,000-byte budget; `test/site.test.js` asserts the bundle holds none of the kernel's registry, overlay or profile code.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Mix eventline's guidelines with a team's own (Priority: P1)

A team checks its model with eventmodeling's guidelines and its own extension's stricter profile on top: `check(model, { profiles: ['eventline:eventmodeling', 'example:strict'], extensions: [example] })`, or `validate shop/ --profile eventmodeling --profile example:strict --extension @productline/kernel/example`.
Later entries win, so the extension's severity map applies after eventline's.

**Why this priority**: it is the reason for the issue; today the only route to a different mix is editing eventline.

**Independent Test**: check a model under profile lists built from eventline's four profiles and the kernel's example extension, and compare rule sets and severities.

**Acceptance Scenarios**:

1. **Given** the example extension, **When** checked with `profiles: ['eventline:eventmodeling', 'example:strict']`, **Then** `many-events` and `unowned-command` report at `warn`, every other eventmodeling rule at its catalogue severity, and the extension's `unowned-command` findings carry `namespace: 'example'`, `tier: 'extension'` and un-prefixed `rule`.
2. **Given** `profiles: ['example:strict', 'eventline:workshop']`, **When** checked, **Then** the workshop's `demote` applies after the extension's map, so `many-events` reports at `info`.
3. **Given** `profile` and `profiles` both passed, **When** checked, **Then** `check` throws `Pass profile or profiles, not both`.
4. **Given** `profiles: ['arch:desgin']` with the profile not loaded, **When** checked, **Then** `check` throws `Unknown profile "arch:desgin". Loaded profiles: eventline:core, eventline:workshop, eventline:eventmodeling, eventline:slicerm, ...` listing every loaded profile.
5. **Given** a loaded extension rule with no `profile`, **When** checked under any list, **Then** it runs; **Given** one whose `profile` is `design`, **Then** it runs only when the resolved list includes `<ns>:design`.

---

### User Story 2 - Everything works as on 1.22 (Priority: P1)

Every existing caller, the playground and the CLI keep their output: `check(model)`, `check(model, { profile })`, `--profile <name>`, and every existing finding field.
The one deliberate exception is the unknown-profile message (FR-010), which `test/cli-commands.test.js` (the `diagram` and `diagrams` `-p nope` assertion) pins today and which changes on purpose.

**Why this priority**: the catalogue opens without breaking anyone who relies on today's findings.

**Independent Test**: for every example and test model, compare `check` under each old profile with `check` under the matching one-element list, and with main's output minus the three new fields.

**Acceptance Scenarios**:

1. **Given** each of `core`, `workshop`, `eventmodeling` and `slicerm`, **When** every example is checked with `{ profile: p }` and with `{ profiles: ['eventline:' + p] }`, **Then** the findings are identical.
2. **Given** every example and each profile, **When** checked, **Then** each finding equals main's finding plus `namespace: 'eventline'` and `tier: 'core'`; no guarantee golden changes except for those fields.
3. **Given** `validate` text output for a model with only eventline findings, **When** run, **Then** it is byte-identical to main.
4. **Given** the playground's Language, Workshop, Event Modeling and Stricter buttons, **When** pressed, **Then** the findings and the board are as on main.

---

### User Story 3 - Accept a finding by namespace (Priority: P1)

A modeller writes `@accept(rule="eventline.many-events", reason="...")` or `@accept(rule="example.unowned-command", reason="...")` and the finding is marked accepted, whether or not the extension is loaded in every run.

**Why this priority**: an extension's rule is useless if its findings cannot be accepted where the team decided to live with them.

**Independent Test**: check models with each `@accept` form, with and without the extension loaded.

**Acceptance Scenarios**:

1. **Given** `@accept(rule="many-events", ...)` and `@accept(rule="eventline.many-events", ...)`, **When** checked, **Then** both accept `many-events` alike.
2. **Given** `@accept(rule="example.unowned-command", reason="...")` on a command with no owner and the example extension loaded, **When** checked, **Then** the `unowned-command` finding there has `accepted: { reason }`.
3. **Given** the same `@accept` with the example extension not loaded, **When** checked, **Then** no `accept-invalid` is reported and `unchecked-namespace` counts it for `example`: `not checked: example (1 accept); load the example extension to check them`.
4. **Given** the example extension loaded and `@accept(rule="example.no-such-rule", ...)`, **When** checked, **Then** it is `accept-invalid`.
5. **Given** an `@accept` naming an invariant rule of a loaded extension, **When** checked, **Then** it is `accept-invalid`: `An @accept on <who> names <ns.rule>, which cannot be accepted`, where `<who>` is written as today's `accept-invalid` messages write it (`"place"` for a command).
6. **Given** an `@accept` of a loaded extension rule that reports nothing on that statement, **When** checked, **Then** `accept-unused` is reported as for an eventline rule, naming the rule as `ns.rule`.

---

### User Story 4 - See every rule with its namespace and tier (Priority: P2)

`eventline-axi rules` and `RULES` list eventline's rules with `namespace` and `tier`, and `eventline-axi rules --extension <module>` adds a loaded extension's rules.
The rules reference shows both columns.

**Why this priority**: an extension's author and its users need to see which rules exist and which can be tuned or accepted.

**Independent Test**: run `rules` with and without `--extension` in both formats, and regenerate `docs/RULES.md`.

**Acceptance Scenarios**:

1. **Given** no extension, **When** `eventline-axi rules` runs, **Then** every rule shows `namespace: eventline` and `tier: core`, and JSON output adds the two fields to each entry.
2. **Given** `--extension @productline/kernel/example`, **When** `rules` runs, **Then** `unowned-command` is listed with `namespace: example`, `tier: extension`, after eventline's rules.
3. **Given** `node scripts/build-rules-doc.js`, **When** run, **Then** `docs/RULES.md` shows a namespace and a tier for every rule.

---

### User Story 5 - Draw the board under a profile list (Priority: P2)

`render`, `diagram` and the board take `profiles` as `check` does, and draw the implied to-do read model when the resolved list includes `eventline:eventmodeling`, directly or through `includes`.

**Why this priority**: the board and the checks must agree on which guidelines are on.

**Independent Test**: render the board of a model with an event-started automation under several lists and compare the to-do read model's presence.

**Acceptance Scenarios**:

1. **Given** `profiles: ['eventline:core']`, **When** the board is drawn, **Then** no implied to-do read model is drawn.
2. **Given** `['eventline:workshop']`, `['eventline:slicerm']` or `['eventline:eventmodeling']`, **When** drawn, **Then** it is drawn, as for `profile` today.
3. **Given** `['example:strict']` with the example extension, **When** drawn, **Then** it is drawn, because `example:strict` includes `eventline:eventmodeling`.
4. **Given** `--profile eventmodeling --profile example:strict --extension @productline/kernel/example` on `diagram eventmodel`, **When** run, **Then** the SVG equals the one drawn with `--profile eventmodeling`.

---

### Edge Cases

- A profile list naming one profile twice, or naming a profile another entry includes: each profile applies once, at its first place in the resolved order, as `resolveProfiles` does.
- `profiles: []`: the same as `core`.
- A bare name in `profiles` or `--profile` means the `eventline` namespace, so `slicerm` and `eventline:slicerm` are the same.
- A profile of an extension that is not loaded: `Unknown profile`, listing the loaded profiles.
- A profile that sets an invariant, or a rule outside its namespace and the namespaces it requires: the kernel's load error, unchanged (`Profile arch:design cannot change invariant ...`, `Profile arch:design sets front.x, and arch does not require front`).
- `source`: a finding that has a carrier source (a sidecar finding, `fact-twice`) keeps it; in `validate` on a file or folder model every other finding gets `source` from its line, and `source: null` only when it has neither a line nor a carrier source; `check()` gives no `source` to any other finding (Clarifications, team lead).
- `@accept(rule="kernel.<x>", ...)`: `accept-invalid`, `An @accept on <who> names kernel.<x>, which cannot be accepted`, since every kernel finding is an invariant.
- `@accept` text that is not a rule in the id form (`rule="Arch.X"`, `rule="a.b.c"`): `accept-invalid` with today's message.
- An extension rule's `check` that throws, that reports a finding for another namespace or a rule not of its namespace (today's `rule-outside`), or that reports a finding of a bad shape (today's `finding-shape`): one `rule-failed` finding for that rule (FR-013a); every other rule still runs (Q6, team lead).
- A profile that sets an invariant or a rule outside its namespaces, or any other load error: the library throws the kernel's `KernelError`, and the CLI prints `error: <message>` on stderr and exits 1, as #159 does for registry errors.

## Clarifications

### Session 2026-12-17

Measured on a throwaway prototype (Q1): exposing the kernel's `lib/profiles.js` as `@productline/kernel/profiles` and resolving eventline's four profiles through it from `lib/rules/index.js` took `site/eventline.js` from 60,547 to 61,443 bytes gzip (+896), before removing the code it replaces, leaving 2,557 bytes under the 64,000-byte budget.

- Q1: How does the browser resolve profiles, since `test/site.test.js` bans the kernel's profile code from the bundle? → A: The kernel exposes `resolveProfiles` as the subpath `@productline/kernel/profiles`; the pure entry resolves eventline's profiles through it with the catalogue as a fixed host, and the bundle test allows that subpath; one implementation of composition.
- Q2: Are the kernel's own findings prefixed in `validate` text output? → A: Yes: every namespace but `eventline` prints as `<namespace>.<rule>`, so `kernel.annotation-unknown` and `example.unowned-command`.
- Q3: Which fields does a loaded extension rule's finding carry? → A: eventline's shape: `category` from the rule, `profile` as the rule declares it (bare, `core` when none), `subject`, `slice` and `endLine` as eventline computes them, and no `docs`; kernel and parse findings keep today's shape plus `source`.
- Q4: How does the board know that an extension profile includes `eventline:eventmodeling`? → A: `render` and the board take `extensions` beside `profiles`, resolved on the Node-only path as `check` does; `diagram --extension` passes them; the browser resolves eventline's profiles only.
- Q5: How does `unchecked-namespace` count an `@accept` of a namespace that is not loaded? → A: as `accept`: `not checked: arch (1 annotation, 1 accept); load the arch extension to check them`, or `(2 accepts)` alone.
- Q6 (owner change to a drafted call): An extension rule whose `check` throws does not make `check` throw; it is one error finding, rule `rule-failed`, namespace `kernel`, tier `invariant`, naming the rule and the error, and every other rule still runs, as #158 and #159 catch per carrier.
- Team lead, after the independent spec review: (a) the kernel's `runRules` catches per rule, so a throwing check, a `rule-outside` finding and a `finding-shape` finding each become one `rule-failed` finding and the other rules still run; (b) the kernel exposes `acceptRule` and `canAccept` as `@productline/kernel/diagnostics`, allowed on the pure path; (c) `RULES` entries and `rules --format json` keep `slicerm`, now derived from `eventline:slicerm`'s severity map and documented as deprecated in favour of the profile, so no public field is lost; (d) `source` stays where it is today: `validate` adds it to every finding, and `check()` gives it only to carrier findings (sidecar and `fact-twice`) that already carry it; a library user locates other findings with the source map `load()` returns, as `validate` does.
- Measured after (b): `@productline/kernel/profiles` and `@productline/kernel/diagnostics` together took the throwaway prototype's bundle from 60,547 to 61,476 bytes gzip (+929).
- The bundle budget is 64,000 bytes, as the owner raised it in #157, not the issue's 60,000; the playground has four profile buttons (Language, Workshop, Event Modeling, Stricter), not the issue's three, and all four behave as today.
- The other drafted calls are accepted: the issue's unknown-profile message everywhere, replacing "Choose one of"; `@accept(rule="kernel.<x>")` is `accept-invalid`; `rules --profile` keeps listing the rules a profile adds and takes `ns:name`.

## Requirements *(mandatory)*

### Functional Requirements

#### Catalogue

- **FR-001**: Every entry of `RULES` MUST carry `namespace: 'eventline'` and `tier: 'core'`; a test MUST fail if an entry lacks either.
- **FR-002**: Today's per-rule `slicerm` levels MUST become the `severity` map of `eventline:slicerm` (FR-007), the one place they are written; the `slicerm` field MUST stay on exactly the three entries that have it today (`event-contract-mismatch`, `slice-multiple-views`, `automation-reads-event`, each `warn`), at the same key position (after `fix`, before `example`), derived from that map, which keeps every one of the three, `event-contract-mismatch`'s `warn` (equal to its own severity) included; a test MUST assert that `RULES` and `rules --format json` equal main's output apart from the added `namespace` and `tier`; and `docs/RULES.md` (built by `scripts/build-rules-doc.js` from the profile) and `EVENTLINE-AXI.md` MUST call the field deprecated in favour of the profile; `RULES` keeps every field it has today.
- **FR-003**: The registry host in `lib/rules/extensions.js` MUST be built from the same catalogue entries, with `tier: 'core'` for every rule and eventline's four profiles as FR-007 writes them, so the kernel validates extension profiles against the real host.

#### Findings

- **FR-004**: Every finding `check` returns MUST carry `namespace` and `tier`; eventline's findings `namespace: 'eventline'`, `tier: 'core'`; kernel and extension findings keep their own.
- **FR-005**: `source` MUST stay where it is today: `validate` on a file or folder model gives every finding `source: { file, line, endLine }` in its file's own numbering, keeps a carrier finding's own `source` (sidecar, `fact-twice`), and gives `source: null` only to a finding with neither a line nor a carrier source; `check()` gives `source` only to those carrier findings. A library user locates other findings with the source map `load()` returns, as `validate` does. `validate`'s JSON output is unchanged apart from `namespace` and `tier`.
- **FR-006**: Every field eventline's findings have today MUST keep its value, including `profile` (`core`, `eventmodeling` or `slicerm`, un-prefixed) and `rule` (un-prefixed).
- **FR-006a**: A finding of a loaded extension's rule MUST carry `severity`, `rule`, `category` (the rule's), `profile` (the rule's own, bare, `core` when it has none), `message`, `line`, `endLine`, `subject`, `slice`, `namespace` and `tier`, and no `docs` (Q3); kernel and extension parse findings keep today's fields. Neither gets a `source` key from `check()`, except carrier findings that carry one today (FR-005); `validate` adds `source` to them as to every finding.

#### Profiles

- **FR-007**: eventline's profiles MUST be definitions in the kernel's shape, with today's behaviour:
  `eventline:core` `{}`; `eventline:eventmodeling` `{}`; `eventline:slicerm` `{ includes: ['eventline:eventmodeling'], severity: <today's slicerm levels as 'eventline.<rule>'> }`; `eventline:workshop` `{ includes: ['eventline:eventmodeling'], demote: 'info' }`.
  Which rules a profile turns on stays the rule's `profile` field, as the kernel reads it.
- **FR-008**: `check(model, { profiles })` MUST resolve the list with the kernel's `resolveProfiles`, in order, later entries winning; a bare name means `eventline:<name>`; `profile: p` MUST be the same as `profiles: [p]`; no `profile` and no `profiles` MUST be the same as `['eventline:core']`.
- **FR-009**: Passing both `profile` and `profiles` MUST throw `Pass profile or profiles, not both`.
- **FR-010**: An unknown profile MUST throw the kernel's `Unknown profile "<name as given>". Loaded profiles: <every loaded profile, namespace:name, eventline's first>`, from `check`, the board and the CLI alike (the CLI prints it after `error: ` and exits 1). This is the one deliberate change to User Story 2's compatibility: the assertion of the old text for `diagram` and `diagrams -p nope` in `test/cli-commands.test.js` changes on purpose.
- **FR-011**: The rules a resolved list turns on MUST run, and each finding's severity MUST be the resolved one, for eventline's and a loaded extension's rules alike; `accepted()` MUST mark findings after severities are resolved, and never change a severity.
- **FR-012**: The kernel MUST expose `resolveProfiles` as `@productline/kernel/profiles` and `acceptRule` and `canAccept` as `@productline/kernel/diagnostics` (its `exports` map and `packages/kernel/test/exports.test.js` updated, the purity test covering both); the pure entry MUST resolve eventline's profiles through it with the catalogue as a fixed host, without `createRegistry`; `test/api.test.js` MUST allow both subpaths from the pure entry, and `test/site.test.js` MUST allow the profile code while still banning the registry, carrier and overlay messages (Q1).

#### Extension rules

- **FR-013**: With `extensions`, `check` MUST run every loaded extension's rules through the kernel's `runRules` with the overlays `run()` builds and the resolved profiles; findings of rules the list does not turn on are dropped.
- **FR-013a**: The kernel's `runRules` MUST catch per rule: a rule whose `check` throws, reports a finding for another namespace or a rule not of its namespace (today's `rule-outside`), or reports a finding of a bad shape (today's `finding-shape`) MUST give one finding `{ severity: 'error', rule: 'rule-failed', namespace: 'kernel', tier: 'invariant', message: 'Rule <ns>.<rule> failed: <message>', line: null, endLine: null, subject: null, category: null, cause }`, where `cause` is `thrown`, `rule-outside` or `finding-shape` with no `source` key from `check()` (`validate` gives it `source: null`, as any finding with neither a line nor a carrier source), where `<message>` is the thrown error's or the kernel's `rule-outside` or `finding-shape` message, and drop that rule's other findings; every other rule MUST still run. Kernel tests MUST cover the three cases; `packages/kernel/test/rules.test.js` (the two `assert.throws` of `rule-outside` in "a check may report another rule of its namespace, but not one outside it") and the namespacing case of `packages/kernel/test/conformance.test.js` move from expecting a throw to expecting a `rule-failed` finding (Q6, team lead).
- **FR-013b**: The conformance suite (`packages/kernel/conformance.js`) MUST still fail an extension whose rule reports outside its namespace: a `rule-failed` finding whose `cause` is `rule-outside` MUST fail the `namespacing` check with the kernel's `rule-outside` message, so the expected message in `conformance.test.js` is unchanged, and any other `rule-failed` finding from the extension's rules on the samples MUST fail the suite naming the rule and its message.
- **FR-014**: `validate`'s text output MUST print an eventline finding's rule as today and any other namespace's as `<namespace>.<rule>`, `kernel` included (Q2).

#### `@accept`

- **FR-015**: `@accept`'s `rule` MUST be read with the kernel's `acceptRule`: `rule` and `eventline.rule` name eventline's rule, `ns.rule` names `ns`'s rule.
- **FR-016**: An `@accept` MUST be `accept-invalid` when its text is not a rule reference, when it names `eventline` or a loaded namespace and no rule of it (today's message, with the text as written: `An @accept on <who> needs rule="..." naming a rule in the catalogue, and "example.no-such-rule" is not one`), when it names an invariant or `kernel` (`An @accept on <who> names <ns.rule>, which cannot be accepted`), or when it has no reason; an `@accept` naming a namespace that is not loaded MUST NOT be `accept-invalid`, and MUST be counted by `unchecked-namespace` as `accept` (`1 accept`, `2 accepts`) after the annotation and block counts, at the earliest line of them (Q5).
- **FR-017**: An `@accept` of a loaded extension's rule MUST mark that rule's findings on that statement as accepted, and an unused one MUST be `accept-unused` naming the rule as `ns.rule`; `accept-unused` for eventline rules keeps today's message.

#### Board, render and the command line

- **FR-018**: `render` and the board MUST take `profiles` as `check` does, keep `profile`, and draw the implied to-do read model exactly when the resolved list includes `eventline:eventmodeling`; the board's cache key MUST be the resolved list, so `profile: 'slicerm'` and `profiles: ['eventline:slicerm']` share one layout; and they MUST take `extensions` beside `profiles`, resolved on the Node-only path; `diagram` and `diagrams` MUST pass their `--extension` list (Q4).
- **FR-019**: `--profile` MUST be repeatable on `validate`, `diagram` and `diagrams`, in the order written, a bare name meaning `eventline`; one `--profile` behaves as today.
- **FR-020**: `eventline-axi rules` MUST show `namespace` and `tier` for every rule, MUST take `--extension` and list each loaded extension's rules after eventline's, in load order, and `--profile` MUST keep filtering to the rules whose own `profile` is the one named (a bare name meaning `eventline`, `ns:name` an extension's).
- **FR-021**: The `RULES` export MUST list eventline's rules with `namespace` and `tier`; it is the catalogue and has no extension rules.

#### Docs, bundle and verification

- **FR-022**: `docs/RULES.md` MUST be regenerated with `node scripts/build-rules-doc.js` and show a namespace and a tier for every rule; `EVENTLINE-AXI.md` MUST document repeatable `--profile`, `ns:name` profiles, `rules --extension`, namespaced `@accept` and the three new finding fields; `docs/ARCHITECTURE.md` MUST describe profiles as kernel definitions.
- **FR-023**: `site/eventline.js` MUST stay within 64,000 bytes gzip, its size before and after recorded in the PR, and the playground's profile buttons MUST behave as today.
- **FR-024**: The PR MUST carry `node scripts/bench.js` before and after, alternating main and branch in one window, since `check()`, `enrich()`, `accepted()` and `buildBoard()` are P0.

### Key Entities

- **Catalogue entry**: one rule: `id`, `namespace`, `tier`, `profile`, `severity`, `category`, `title`, `why`, `fix`, optional `example`.
- **Profile definition**: `{ includes, severity, demote }`, owned by a namespace, named `namespace:name`.
- **Resolved profiles**: the kernel's `resolveProfiles` result: the ordered names, and per rule whether it is on and its severity.
- **Finding**: today's fields plus `namespace` and `tier`; `source` as today (FR-005).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Each acceptance scenario and edge case above has a test, and each new error message is asserted verbatim.
- **SC-002**: For every example and each of the four profiles, `check` with `profile` and with the one-element `profiles` list give identical findings, and both equal main's findings plus the new fields.
- **SC-003**: `validate` text output and every `diagram` output on every file in `examples/` is identical to main without `--extension`.
- **SC-004**: `site/eventline.js` stays within 64,000 bytes gzip.
- **SC-005**: `npm test` passes, and the bench tables before and after are in the PR, with no P0 function over its budget because of this change.

## Assumptions

- No rule changes severity, profile or tier; every `check` rule stays `core`; the invariant tier holds parse errors (eventline's `ParseError`, extension parse errors, the kernel's load and reference errors) and the kernel's `rule-failed`.
- eventline's `ParseError` stays a thrown error, not a finding, so it is not a catalogue entry.
- The kernel changes in two ways: two new subpaths (FR-012) and per-rule catching in `runRules` (FR-013a); `resolveProfiles`, `acceptRule` and `canAccept` are used as they are. The kernel is unpublished (`private`, 0.0.0), so the `runRules` change breaks no user.
- The issue's criterion that findings from a file or folder model have `source` is met by `validate` (FR-005), as the team lead decided.
- Moving the eventmodeling and slicerm rules into a registered extension is #161; namespaced `rule` values are 2.0.

## Overlap with other open work

- #161 registers eventline's eventmodeling and slicerm rule sets through `host.rules` with `check`; the four profile definitions written here move with them, and the bundle boundary chosen in FR-012 is the one #161 measures against.
