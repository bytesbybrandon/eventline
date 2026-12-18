# Feature Specification: eventline's eventmodeling and slicerm rule sets as extensions, and deprecation notes

**Feature Directory**: `specs/050-rulesets-as-extensions`

**Created**: 2026-12-17

**Status**: Draft

**Input**: User description: "Issue #161 (https://github.com/bytesbybrandon/eventline/issues/161): eventline's eventmodeling and slicerm rule sets as extensions, and deprecation notes. eventline registers its eventmodeling and slicerm rule sets and its four profiles through the kernel registry for the reserved `eventline` namespace; `check` no longer wires them by hand; findings stay identical to 1.23; the rule sets pass the conformance suite; a second `eventline` extension fails to load; a `deprecated-construct` rule reports `system { slo, region, data-classification }`, `@trigger(type=ui)` and `@trigger(route=...)` only once a published replacement is recorded, which none is in this issue."

## Reproduction on main (2026-12-17, eventline-axi 1.23.0, @productline/kernel 0.1.0)

- `check()` in `lib/rules/index.js` wires the rule sets by hand: `if (guidelines) found.push(...eventmodelingIssues(model))` and `if (profiles.names.includes('eventline:slicerm')) found.push(...slicermIssues(model))`; `hotspot-open`, an eventmodeling rule, is reported from the core pass `hotspotIssues(model, guidelines)`.
- The registry's host definition (`host()` in `lib/rules/extensions.js`) lists every catalogue rule with no `check`, so `runRules` runs no eventline rule.
- `lib/rules/profile.js` requires `needsImpliedReadModel` from `lib/diagram/board.js`.
- Running the kernel's conformance suite on a host definition whose rule sets carry `check` fails on every example in two places:
  - `Method Map.prototype.has called on incompatible receiver`: the suite's sandbox has its own `Map`, so the kernel's read-only view (`packages/kernel/lib/readonly.js`, `target instanceof Map`) does not recognise the model's maps;
  - `model.actorKind is not a function`: the suite clones the sample model, which drops `Model`'s methods, and `translation-no-dedupe` calls `model.actorKind`.
- `system { slo, region, data-classification }` and `@trigger(type=ui, ...)`, `@trigger(route=...)` parse silently; there is no `deprecated-construct` rule.
- `site/eventline.js` is 62,109 bytes gzip against the 64,000-byte budget.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - eventline's own rule sets run on the extension contract (Priority: P1)

A maintainer, or anyone writing an extension, reads eventline's host definition and sees the eventmodeling and slicerm rule sets written as rules with `check(view)`, in the same shape an extension's rules have, and sees them pass the same conformance suite.

**Why this priority**: it is the reason for the issue: the contract is proved on rules every user already relies on, and they become the reference for extension authors.

**Independent Test**: run the kernel's conformance suite on eventline's host definition with every example as the sample model; load a second definition in the `eventline` namespace.

**Acceptance Scenarios**:

1. **Given** eventline's host definition, **When** the conformance suite runs on it with `host: true` and each example as the sample model, **Then** it passes.
2. **Given** an extension definition with `namespace: 'eventline'`, **When** `check(model, { extensions: [it] })` runs, **Then** it throws the kernel's `Namespace eventline is defined twice`, and `validate --extension <it>` prints `error: Namespace eventline is defined twice` and exits 1.
3. **Given** `lib/rules/index.js`, **When** read, **Then** `check` names no rule set: it runs the host rules that have a check and that the resolved profiles turn on.

---

### User Story 2 - Everything checks as on 1.23 (Priority: P1)

Every existing caller, the playground and the CLI keep their findings: `check(model)`, `check(model, { profile })`, `check(model, { profiles, extensions })`, `--profile`, and every field of every finding.

**Why this priority**: the move must be invisible to anyone who relies on today's findings.

**Independent Test**: compare `check` for every example and guarantee model under each profile, with and without the example extension, with 1.23's output.

**Acceptance Scenarios**:

1. **Given** every example and guarantee model and each of `core`, `workshop`, `eventmodeling` and `slicerm`, **When** checked, **Then** the findings equal 1.23's field for field and in order, so no guarantee golden changes; the one deliberate exception is that open-hotspot findings follow the core findings (Q3), which no example or golden shows.
2. **Given** the same models and profiles with `extensions: [example]`, **When** checked, **Then** the eventline findings equal those without the extension, and the rule sets run once.
3. **Given** the playground's Language, Workshop, Event Modeling and Stricter buttons, **When** pressed, **Then** the findings and the board are as on 1.23.

---

### User Story 3 - Hear about a construct's move once its replacement is published (Priority: P2)

A modeller who writes `system { slo: ... }` or `@trigger(route=...)` sees an info note under the eventmodeling guidelines once the construct's replacement is published, naming the replacement; until then nothing changes.

**Why this priority**: users hear about each move long before 2.0 removes the old form, and never before there is somewhere to move to.

**Independent Test**: check models that use each of the five constructs with the list as shipped, and with a replacement recorded for one.

**Acceptance Scenarios**:

1. **Given** models using each of the five constructs and the list as shipped (no replacements), **When** checked under each profile, **Then** no `deprecated-construct` finding is reported.
2. **Given** a test that records `arch` as the replacement of `system { slo: ... }`, **When** a model with `slo` is checked under `eventmodeling`, **Then** one `deprecated-construct` info finding says `system slo moves to arch; see the migration notes. It is removed in 2.0`, with `subject` the system block; **When** checked under `core`, **Then** none.
3. **Given** the same, **When** checked under `workshop` and `slicerm`, **Then** the finding is reported, at info.
4. **Given** a model using any of the five constructs, **When** parsed and drawn, **Then** the parse output, every diagram and every other finding are as on 1.23.

---

### User Story 4 - Read which constructs are moving (Priority: P3)

A reader of the rules reference finds `deprecated-construct` and learns that it reports only constructs with a published replacement; a reader of the language reference learns which constructs are planned to move.

**Why this priority**: the docs must say what the rule does before any note is switched on.

**Independent Test**: regenerate `docs/RULES.md` and read `docs/LANGUAGE.md`.

**Acceptance Scenarios**:

1. **Given** `node scripts/build-rules-doc.js`, **When** run, **Then** `docs/RULES.md` lists `deprecated-construct` and says it reports only constructs with a published replacement.
2. **Given** `docs/LANGUAGE.md`, **When** read at the system block and `@trigger`, **Then** it says `slo`, `region`, `data-classification`, `@trigger(type=ui)` and `@trigger(route=...)` are planned to move to extensions and keep working until 2.0.

---

### Edge Cases

- A command or read model with two `@trigger(type=ui)` annotations: one `deprecated-construct` finding for that construct on it, not one per trigger.
- One trigger written `@trigger(type=ui, route="POST /x")`: one finding for each construct whose replacement is recorded.
- A system block with `slo` and `region`: one finding for each construct whose replacement is recorded, each at the system block's line.
- A model with no system block: nothing for the three system constructs.
- `@accept(rule="deprecated-construct", reason="...")` on a command: accepts the finding as any eventmodeling rule's; on the system block there is nothing to carry `@accept`, as today for findings on it.
- An extension profile that includes `eventline:eventmodeling`: the rule sets run under it, as under eventline's own profiles.
- `check(model, { profile: 'core', extensions: [example] })`: `runRules` calls neither rule set's check, since no eventmodeling or slicerm rule is on (FR-006a).
- An extension rule whose own rule is off but whose check reports an active rule of its namespace: the check is skipped, so that finding is not reported; this changes 0.1.0's behaviour, which ran every check (FR-006a).
- An extension rule that throws: one `rule-failed`, as today; eventline's set checks are not affected.

## Clarifications

### Session 2026-12-17

Measured on throwaway prototypes in this copy (bundle is `zlib.gzipSync` of `site/eventline.js`; timing is the mean of 30 `check` calls on the 50x bench model, 132 kB):

| Design | Bundle gzip | `check` core / eventmodeling / slicerm at 50x |
|---|---|---|
| main | 62,109 | 2.8 / 4.7 / 4.4 ms |
| host rules with `check`, run by eventline's own loop on the pure path | 62,345, and 62,520 with `deprecated-construct` | 2.5 / 4.6 / 4.0 ms |
| the same, run by the kernel's `runRules` on the pure path | 63,389 | 35.1 / 29.5 / 33.3 ms |
| the kernel's registry in the bundle | 66,969 before the move | not measured |

- With the rule sets as host rules with `check`, the conformance suite passed on all seven examples once the two failures in the reproduction were fixed, and `check` gave the same findings as main for every example under every profile.
- Q1: How do the rule sets run? → A: Without extensions, including in the browser, eventline runs the host rules that have a `check` in its own loop on the plain model, as profiles resolve since #160, so the registry stays out of the bundle; with extensions, the registry gets the whole host definition with its checks and the kernel's `runRules` runs the sets once, and eventline gives their findings its own shape.
- Q2: How does `automation-reads-event` read the board's `needsImpliedReadModel` under the contract? → A: The helper moves next to the model as a pure function of the model and a policy; the board and the rule both call it, and `lib/diagram/board.js` keeps exporting it.
- Q3: Moving `hotspot-open` into the eventmodeling set reports open hotspots after the core findings that today follow them (`hotspot-invalid` on later statements, `accept-invalid`, `unknown-annotation`, `unchecked-namespace`); may the order change? → A: Yes, as a recorded, deliberate change: open-hotspot findings follow the core findings in `check()` and `validate` output; every field stays identical, and the playground sorts its findings.
- Owner addition: the kernel's `runRules` skips a rule that the given profiles do not turn on, without calling its `check`, so runs with extensions do not pay for rule sets that are off (FR-006a); the `check` time with the example extension at 50x is measured before and after the skip.
- Drafted calls, accepted by the owner:
  - the three messages the issue writes as "as above": `system region moves to <replacement>; see the migration notes. It is removed in 2.0`, `system data-classification moves to <replacement>; ...`, `@trigger(route) moves to <replacement>; ...`;
  - `deprecated-construct` has category `hints`;
  - the issue's 60,000-byte budget is 64,000, as the owner raised it in #157, and the playground has four profile buttons, not three, as specs/049 records;
  - the read-only view fix (FR-006) and the skip (FR-006a) are kernel changes, so the release that ships this bumps `@productline/kernel` to 0.1.1 and eventline-axi's exact pin with it; this PR bumps no version.

## Requirements *(mandatory)*

### Functional Requirements

#### The host definition

- **FR-001**: One pure module, `lib/rules/host.js`, MUST hold eventline's host definition without its version: namespace `eventline`, every catalogue rule with `tier: 'core'` (the rule sets' tier stays `core`), and the four profiles of `PROFILE_DEFS`; the fixed host in `lib/rules/profiles.js` and `host()` in `lib/rules/extensions.js` MUST be built from it, `host()` adding the version from `package.json`.
- **FR-002**: The eventmodeling set and the slicerm set MUST each be one `check(view)` on one of their rules, reading the model only through `view.model` and reporting the set's rule ids (a check may report several rules of its namespace); `hotspot-open` (Q3) and `deprecated-construct` belong to the eventmodeling set; core rules keep no `check` and stay built in.
- **FR-003**: `check` MUST NOT name a rule set: it runs the host rules that have a `check` and that the resolved profiles turn on, and gives their findings catalogue metadata, the resolved severity, `docs`, `subject`, `slice`, `namespace: 'eventline'` and `tier: 'core'` exactly as today's eventline findings (through `enrich`, not the extension finding shape); without extensions eventline's own loop runs them on the plain model, with no registry (Q1).
- **FR-004**: With `extensions`, the registry MUST get the host definition with the sets' checks, the kernel's `runRules` MUST run them, eventline's own loop MUST NOT, and the sets MUST run exactly once (Q1).
- **FR-005**: A second definition in the `eventline` namespace MUST fail to load with the kernel's `Namespace eventline is defined twice`, from `check`, `render` and the CLI alike (the CLI prints it after `error: ` and exits 1); only the host definition supplies `eventline`.

#### Conformance

- **FR-006**: The kernel's read-only view MUST treat a `Map` or `Set` from another realm as a `Map` or `Set`, so the conformance suite's sandbox can read the model's maps; a kernel test MUST cover a cross-realm `Map` and `Set`.
- **FR-006a**: With `profiles`, the kernel's `runRules` MUST skip a rule that the profiles do not turn on (`profiles.active(namespace, id)` is false) without calling its `check`; a check that reports other rules of its namespace runs only when its own rule is on, so a rule set's check sits on a rule of that set; without `profiles` every check runs, as today. Kernel tests MUST cover a skipped check (never called) and a check on an active rule; the README and `lib/rules.js` comment MUST say so. The `check` time with `extensions: [example]` at 50x under `core` and `eventmodeling` MUST be measured before and after the skip and recorded in the PR.
- **FR-007**: The rule sets MUST work on a model that is plain data: `translation-no-dedupe` MUST classify the actor without calling a method on the model.
- **FR-008**: A test MUST run `conformance({ file, host: true, samples })` on eventline's host definition (a test fixture that adds a version to `lib/rules/host.js`'s definition) with each example as the sample model, and it MUST pass.

#### The board helper

- **FR-009**: `automation-reads-event` and the board MUST decide where an implied read model goes with one shared pure function of the model and a policy, kept next to the model (Q2); `lib/rules/profile.js` MUST NOT require `lib/diagram/board.js`, and `needsImpliedReadModel` MUST stay exported from `lib/diagram/board.js` for its existing callers.

#### Compatibility

- **FR-010**: For every example and guarantee model and each of the four profiles, `check` MUST equal 1.23 field for field, compared by the unchanged guarantee goldens, and with `extensions: [example]` its eventline findings MUST equal those without, compared by a test.
- **FR-011**: `validate` text and JSON output, every diagram, `RULES`, `rules` output and the playground MUST stay as on 1.23, apart from the new `deprecated-construct` catalogue entry, which `RULES`, `rules` and `docs/RULES.md` list.

#### Deprecated constructs

- **FR-012**: eventline MUST keep one list of deprecated constructs, in the issue's order, each with its replacement or none: `system slo`, `system region`, `system data-classification`, `@trigger(type=ui)`, `@trigger(route)`; in this issue every entry has no replacement.
- **FR-013**: The catalogue MUST hold `deprecated-construct`: namespace `eventline`, tier `core`, profile `eventmodeling`, severity `info`, category `hints`, with a title, why and fix that say it reports only constructs whose replacement is published.
- **FR-014**: `deprecated-construct` MUST report a construct only when its entry names a replacement: one finding per entry and system block or per entry and command or read model that uses it, with the message `<construct> moves to <replacement>; see the migration notes. It is removed in 2.0`, `line` the system block's or the statement's, and `subject` the system block (`{ kind: 'system', name, line, endLine: line }`, carried by the finding, since no statement holds the system block) or the command or read model.
- **FR-015**: With no replacement recorded, `deprecated-construct` MUST report nothing for any construct under any profile.
- **FR-016**: A test MUST record a replacement for one construct through the list (a module seam, not a public option) and see its finding under `eventmodeling`, `workshop` and `slicerm`, naming the replacement, and none under `core`; it MUST restore the list.
- **FR-017**: Every construct MUST keep parsing and keep every effect it has on 1.23 (`system.regions` in the deployment diagram, the derived diagram links and `split-guard`; `slo`, `region` and `data-classification` in the five diagram subtitles; `@trigger` in `command-trigger`, `trigger-name`, `trigger-type`, `trigger-route`, `route-duplicate`, the `triggers` command and the board's trigger labels); parse output MUST NOT change.

#### Docs, bundle and verification

- **FR-018**: `docs/RULES.md` MUST be regenerated with `node scripts/build-rules-doc.js`; `docs/LANGUAGE.md` MUST say which five constructs are planned to move and that each keeps working until 2.0; `docs/ARCHITECTURE.md` MUST describe the rule sets as host rules with `check`.
- **FR-019**: `site/eventline.js` MUST stay within 64,000 bytes gzip, its size before and after recorded in the PR; `test/site.test.js` MUST keep banning the kernel's registry, carrier and overlay messages (Q1).
- **FR-020**: The PR MUST carry `node scripts/bench.js` before and after, alternating main and branch in one window, since `check()` and `enrich()` are P0.

### Key Entities

- **Host definition**: `{ namespace: 'eventline', version, rules, profiles }`; every catalogue rule, the rule sets' rules carrying `check`.
- **Rule set check**: `check(view)` returning `[{ rule, message, line, subject? }]` for the rules of one set.
- **Deprecated construct**: `{ construct, replacement }`, with how to find its uses in a model; `replacement` is null until a later PR publishes one.
- **`deprecated-construct` finding**: an eventline finding with `subject` the system block or the command or read model.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Each acceptance scenario and edge case above has a test, and each message is asserted verbatim.
- **SC-002**: No guarantee golden changes.
- **SC-003**: The conformance suite passes on eventline's host definition for every example.
- **SC-004**: `site/eventline.js` stays within 64,000 bytes gzip.
- **SC-005**: `npm test` passes, and the bench tables before and after are in the PR, with no P0 function over its budget because of this change.

## Assumptions

- The rule sets' tier stays `core` for #160's table; no rule changes profile, severity or category.
- The kernel's registry already refuses a second `eventline` definition beside the host (`namespace-twice`), so FR-005 needs tests, not kernel code.
- The kernel changes are FR-006 and FR-006a; `createView`, `resolveProfiles` and `conformance` are used as they are.
- Writing migration notes, publishing the replacing extensions and switching on each note are later PRs; deprecating the free annotations #157 keeps known is a later issue.

## Overlap with other open work

- The later PRs that publish an operations, architecture or UI extension fill in one entry of the list and the migration notes.
