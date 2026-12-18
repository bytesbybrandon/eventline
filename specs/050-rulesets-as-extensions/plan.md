# Implementation Plan: eventline's eventmodeling and slicerm rule sets as extensions, and deprecation notes

**Branch**: `feat/rulesets-as-extensions-161` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Summary

A new pure module, `lib/rules/host.js`, holds eventline's host definition: every catalogue rule, the four profiles, and two rule-set checks.
The eventmodeling set's check is carried by `hotspot-open` and the slicerm set's by `rejection-uncovered`.
Without extensions, `check()` runs the active set checks in a short loop of its own on the plain model; this is the path the browser takes.
With extensions, the registry gets the same definition, and the kernel's `runRules` runs the sets once beside the extension rules.
On both paths the set findings go through `enrich` at the same place.
The kernel gains three things: a read-only view that recognises maps from another realm, a `runRules` that skips rules the profiles leave off, and a `profile-outside` cause for a check that reports a rule of another profile.
`needsImpliedReadModel` moves to `Model`, and the board re-exports it.
A pure `lib/rules/deprecations.js` holds the five deprecated constructs; the eventmodeling set reports them only when an entry names a replacement, and none does.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22.
**Primary Dependencies**: `@productline/kernel` (workspace: `runRules`, `createRegistry`, `resolveProfiles`, `conformance`); no new dependency.
**Storage**: none.
**Testing**: `node --test` through the root `npm test`; CLI tests spawn `bin/eventline-axi`; the guarantee goldens do not change.
**Target Platform**: Node library and CLI; `lib/index.js` and what it reaches, minus the stubbed `lib/rules/extensions.js`, is the browser bundle.
**Project Type**: npm workspace (`products/eventline`, `packages/kernel`).
**Performance Goals**: the P0 edit loop is unchanged: on the prototype, `check` at 50x took 2.5, 4.6 and 4.0 ms under core, eventmodeling and slicerm, against main's 2.8, 4.7 and 4.4 ms. With `--extension`, the skip avoids calling checks whose rules are off; the cost is measured before and after the skip.
**Constraints**:
- The pure entry stays pure.
- `site/eventline.js` stays within 64,000 bytes gzip; the prototype measured 62,520.
- The registry, carrier and overlay stay out of the bundle.
- Every finding keeps its fields; the one order change is Q3's.
- Docs use one sentence per line and no em dashes.
- No version is bumped.
- Changed P0 functions keep their budget blocks.
**Scale/Scope**:
- Kernel: `lib/readonly.js`, `lib/rules.js` and `README.md`, with three test files.
- eventline lib: `lib/model.js`, `lib/diagram/board.js`, and in `lib/rules/` the files `host.js` (new), `deprecations.js` (new), `catalogue.js`, `profile.js`, `profiles.js`, `extensions.js` and `index.js`.
- eventline docs: `docs/RULES.md` (generated), `docs/LANGUAGE.md` and `docs/ARCHITECTURE.md`.
- Tests: one new file, `test/rulesets.test.js`, one fixture, and an update to `test/open-catalogue.test.js`.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `host.js` and `deprecations.js` are pure; the conformance suite's purity check loads the host definition in its sandbox | pass |
| II. The model is the only source of truth | the rule and the board share one `needsImpliedReadModel`; `deprecated-construct` reads only the model | pass |
| III. One implementation | one definition of each rule set runs in the browser and the CLI; the loop that runs it without extensions is a second runner beside `runRules`, justified below and pinned equal by FR-004a's tests | pass with justification |
| IV. Performance | P0 functions changed (`check`, `enrich`, `hotspotIssues`); bench before and after; bundle measured; `--extension` timing before and after the skip | pass |
| V. Generated docs | `deprecated-construct` enters the catalogue; `docs/RULES.md` regenerated; no new file in `docs/` | pass |
| VI. Verified changes | `npm test`, `node scripts/build-site.js`, `node scripts/build-rules-doc.js`, bench | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/050-rulesets-as-extensions/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── kernel-runrules.md
│   └── deprecated-construct.md
├── checklists/requirements.md
└── tasks.md            (next step)
```

### Source Code (repository root)

```text
packages/kernel/
├── lib/readonly.js              Map and Set recognised across realms
├── lib/rules.js                 skip off rules; profile-outside
├── README.md                    a check reports only its own profile's rules
└── test/{readonly,rules,conformance}.test.js
products/eventline/
├── lib/model.js                 Model.needsImpliedReadModel (moved from the board)
├── lib/diagram/board.js         uses and re-exports it
├── lib/rules/catalogue.js       deprecated-construct entry
├── lib/rules/deprecations.js    new: DEPRECATED and deprecatedConstructs(model)
├── lib/rules/profile.js         hotspot-open split out; no board import; actorKind on a plain model
├── lib/rules/host.js            new: HOST definition, the two set checks, runSets()
├── lib/rules/profiles.js        fixed host from HOST
├── lib/rules/extensions.js      host() from HOST plus version; run() splits eventline set findings
├── lib/rules/index.js           check() with no named rule set; enrich keeps a carried subject
├── docs/{RULES,LANGUAGE,ARCHITECTURE}.md
├── test/fixtures/eventline-host.js   new: HOST plus a version, for conformance
├── test/rulesets.test.js        new
└── test/open-catalogue.test.js  RULES equals 1.22 plus deprecated-construct
```

**Structure Decision**: the host definition is a module of its own so that one definition is used in three places: the fixed host, the registry host and the conformance fixture. That module can be loaded in the conformance sandbox, which cannot read `package.json`, so the version is added outside it.

## Design

### Kernel

- `lib/readonly.js`: the `Map` and `Set` test in the `get` trap becomes `/^\[object (Map|Set)\]$/.test(Object.prototype.toString.call(target))`, so it no longer depends on the realm's constructors.
- `lib/rules.js`, `runRules`:
  - With `profiles`, a rule whose `profiles.active(namespace, id)` is false is skipped before its `check` is called.
  - In the loop over a check's findings, after the `rule-outside` test, a reported rule whose `profile || 'core'` differs from the check's rule's raises `KernelError([kernel('Rule <ns>.<rule> reported <ns>.<other>, which is in profile <q>, not <p>', 'profile-outside')])`. The existing catch turns that into `rule-failed` with cause `profile-outside` and drops the rule's other findings.
  - The comment is updated.
- `conformance.js` is unchanged: a `rule-failed` that is not `rule-outside` already fails `rules`.
- `README.md` gets one bullet: a check reports only rules of its own rule's profile, and is not called when the profiles leave that rule off.
- Tests:
  - `test/rules.test.js`: a spy check on an off rule is never called; a check on an active rule is called; a cross-profile report gives `rule-failed` with cause `profile-outside` and the verbatim message, and the next rule still runs; without `profiles` every check is called.
  - `test/readonly.test.js`: a `Map` and a `Set` made in a `vm` context are read through the view, and their mutators refused.
  - `test/conformance.test.js`: a fixture whose rule reports a rule of another profile fails `rules: Rule ... failed: ...`.

### `lib/model.js` and the board

- `Model.needsImpliedReadModel = (model, pol) => ...` is a static function with the board's body and budget block moved unchanged; it reads `model.views` only.
- `lib/diagram/board.js` uses `Model.needsImpliedReadModel` and keeps `needsImpliedReadModel` in its exports, so `test/diagram.test.js` is untouched.

### `lib/rules/deprecations.js` (new, pure)

- `DEPRECATED` is a mutable array of five `{ construct, replacement: null, uses }` entries in the issue's order. Each `uses(model)` returns the system block or the commands and read models that use the construct, each once; see [data-model.md](./data-model.md).
- `deprecatedConstructs(model)` loops over the entries that have a replacement and over their uses, giving `{ severity, rule: 'deprecated-construct', message, line, subject? }`. The `subject` is set only for the system block.

### `lib/rules/profile.js`

- `hotspotIssues(model)` loses its `open` parameter and reports `hotspot-invalid` only.
- A new `hotspotOpen(model)` walks the same carriers and reports `hotspot-open` for each valid open hotspot, with today's message and line.
- `translation-no-dedupe` calls `Model.prototype.actorKind.call(model, c.actor)`.
- The `require('../diagram/board')` goes; `automation-reads-event` uses `Model.needsImpliedReadModel`.

### `lib/rules/host.js` (new, pure)

- `CHECKS`:
  - `'hotspot-open': (view) => [...hotspotOpen(m), ...eventmodelingIssues(m), ...deprecatedConstructs(m)]`;
  - `'rejection-uncovered': (view) => slicermIssues(view.model)`.
- `HOST = { namespace: 'eventline', rules, profiles: PROFILE_DEFS }`, where `rules` is every catalogue entry as `{ id, severity, category, title, why, fix, profile, tier }`, plus `check` for the two ids in `CHECKS`.
- `runSets(model, profiles)` is the own loop, a P0 function with a budget block:
  - for each `HOST.rules` entry with a `check` and `profiles.active('eventline', id)`, it calls the check on `{ namespace: 'eventline', model, overlay }` in a `try`, where `overlay` returns the empty `eventline` overlay;
  - findings go to `found`;
  - a throw goes to `failed` as the kernel's `rule-failed` shape (`Rule eventline.<id> failed: <message>`, cause `thrown`);
  - it returns `{ found, failed }`.

### `lib/rules/profiles.js` and `lib/rules/extensions.js`

- The fixed host's `rules()` reads `HOST.rules`.
- `host()` returns `{ ...HOST, version }`.
- `run()` splits `runRules`' result three ways:
  - findings with `namespace === 'eventline'` go to `sets.found` as `{ severity, rule, message, line, subject? }`;
  - `rule-failed` findings go to `found`, as today;
  - the others go to `ruleFindings`.
  It returns `sets: { found: sets.found, failed: [] }`, because the kernel's `rule-failed` for an eventline set already lands in `found`.

### `lib/rules/index.js`

- `check()`:
  - `sets = ext ? ext.sets : runSets(model, profiles)`;
  - `found = [...coreIssues, ...scheduleIssues, ...scenarioStepIssues, ...hotspotIssues, ...acceptIssues, ...annotationIssues, ...sets.found]`;
  - every finding goes through `enrich`; extension rule findings follow, then `accepted()`;
  - `ext.findings` (with `rule-failed`) and `sets.failed` are appended after `accepted()` in the same place.
  - The `guidelines` variable and the two hand-written set lines go.
- `enrich()`:
  - `subject = found.subject || subjectAt(line, list)`;
  - `endLine` and `slice` follow today's expressions, with `slice` taken as `found.subject ? null : ...`;
  - the output `subject` keeps today's four keys.
- The module also exports `enrich` and `statements` for the equivalence tests; `lib/index.js` does not export them.

### Catalogue and docs

- `deprecated-construct` is placed after `view-many-sources`, the last eventmodeling rule:

  ```js
  R('deprecated-construct', 'eventmodeling', 'info', 'hints', 'A construct is moving to an extension', why, fix)
  ```

  Its why says the note appears only once a construct's replacement is published; its fix says to write the fact the way the named extension and the migration notes show.
- `node scripts/build-rules-doc.js` regenerates `docs/RULES.md`.
- `docs/LANGUAGE.md`, at the system block and at `@trigger`, says that the construct will move once its replacement is published and keeps working at least until 2.0.
- `docs/ARCHITECTURE.md` describes the host definition and its two set checks, and the own loop beside `runRules`.

## Bench and bundle

- Bench: `node scripts/bench.js` on main (`/tmp/claude-1002/s/330854478502/scratchpad/wt-161-main`) and on the branch, alternating in one window, three runs each. Any cell more than 5% apart gets the 50-repeat run.
- `--extension` timing: a scratch script times `check(model, { profiles, extensions: [example] })` at 50x under `core` and `eventmodeling`, with the skip on and with the skip off (one line reverted locally), alternating; the numbers go in the PR. The script is not committed.
- Bundle: measured after the move and after `deprecated-construct`, with before and after recorded in the PR.

## Test strategy

New `test/rulesets.test.js`:
- **User Story 1:**
  - conformance with `host: true` on `test/fixtures/eventline-host.js` for each example (FR-008);
  - a second `eventline` definition through `check` and `validate --extension` (FR-005);
  - `check`'s source names no set function (a read of `lib/rules/index.js`);
  - each set check reports only rules of its host rule's profile, run on every example (FR-002).
- **FR-004a, compared after `enrich` on both sides:** for every example under the four profiles and `example:strict`:
  - resolve the profiles once from the registry with `[example]`;
  - the own side is `runSets(model, profiles).found`;
  - the kernel side is `run(model, [example], names).sets.found`;
  - both sides are mapped with `enrich(f, statements(model), profiles)` and compared field for field and in order.
- **FR-004a, through `check()`:** for every example under the four profiles, `check(model, { profiles })` is compared with `check(model, { profiles, extensions: [example] })` with the `example` findings removed. The same comparison runs with a throwing set check, which covers the placement after `accepted()`.
- **Throwing set check:** the test sets `DEPRECATED[0].replacement = 'arch'` and `DEPRECATED[0].uses = () => { throw new Error('boom') }`, and restores both in a `finally`. On both paths, under `eventmodeling`, this gives one `Rule eventline.hotspot-open failed: boom` finding after every eventline finding, and no other eventmodeling finding; the core findings are unchanged.
- **Run counts (FR-004):** a counter is wrapped around `HOST`'s two checks and restored in a `finally`. It shows 0 calls under `core` on both paths, 1 eventmodeling call under `eventmodeling`, and 1 of each under `slicerm`.
- **Q3:** a model with open, invalid and accepted hotspots pins the new order.
- **`deprecated-construct`:**
  - none for any construct under any profile (FR-015);
  - with a replacement recorded for each entry in turn, the verbatim message, `line`, `subject`, `endLine` and `slice` under `eventmodeling`, `workshop` and `slicerm`, and none under `core` (FR-014, FR-016);
  - the edge cases (two triggers, both keys on one trigger, no system block, `slo` with `region`);
  - parse output and diagrams of a model with all five constructs equal main's, through the guarantee goldens (FR-017).

Updated:
- `test/open-catalogue.test.js`: `RULES` equals `rules-1.22.json` apart from `namespace` and `tier`, plus exactly the `deprecated-construct` entry (FR-011).
- `test/site.test.js` needs no change: the bans stay and the bundle stays within budget.
- Kernel tests as above.

## Complexity Tracking

| Violation | Why needed | Simpler alternative rejected because |
|---|---|---|
| eventline's own loop beside the kernel's `runRules` (Principle III) | the browser and the CLI without extensions run the sets without the registry or the read-only view (Q1) | `runRules` on the pure path costs about 1,000 bytes gzip and makes `check` about 10 times slower (35 ms against 2.8 ms at 50x), and it brings the overlay code the site test bans |
| A `profile-outside` cause in the kernel | the skip must never lose a finding silently (team lead, after review) | running every check and dropping findings pays for rule sets that are off on every `--extension` run |
