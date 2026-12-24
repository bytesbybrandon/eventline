# Feature Specification: Re-adopt the Dyad engine at its latest commit

**Feature Directory**: `specs/009-dyad-engine`

**Created**: 2026-12-22

**Status**: Draft (owner delegated approval to an independent reviewer; verdicts in [review.md](./review.md))

**Input**: User description: "Issue #226 (https://github.com/bytesbybrandon/productline/issues/226): Re-adopt the Dyad engine at its latest commit."
Related issues: #227 (decision table), #228 (feature list and the known Dyad bug), #229 (save only source text), #230 (zones), #231 (sizing per operation), #233 (tracking), #234 (Dyad runs on archline's engine, right after this).
The Dyad workbench (`bytesbybrandon/archline-dyad`, local path `C:/Users/brand/dyad-apps/archline`) is frozen at commit `e073b39`, so that commit is the final target.
Its engine is `src/engine/`, its port guide is `ENGINE-CHANGES.md`, and its `.arch` reference is `docs/archline-extension.md`.
Dyad is canonical (owner, 2026-12-21) except where the owner decided otherwise (Clarifications).

archline adopted Dyad's engine once before, at `595118e` (spec 001, archline issue 3).
That engine and this one are both plain JavaScript ES modules; nothing is converted from TypeScript (the only TypeScript is the app's declarations in `src/types/archline-engine.d.ts`, which stay in Dyad).
Spec 001's precedent was: copy `src/engine/` over `src/` unchanged in its own commit, then fix and restructure in later commits, with the behavior recorded and every difference listed.
This feature follows that precedent, with one change: the behavior of Dyad at `e073b39` is recorded first, in its own pull request, so that every later step can be checked against it.

Since `595118e`, Dyad added 40 commits, 13 of them to `src/engine/`, bringing: the `arch.data`, `arch.ops` and `arch.flow` modules, the serverless topology and `run`, service-owned commands, the timeline of changes, references by `#id`, `@arch` annotations, `@productline/kernel` in place of its local kernel, eventline-axi 1.28, and the removal of Requirements.
Since `595118e`, archline added specs 002 to 007 (correctness findings, dependency direction, arrow standard, near-linear projection, typed errors, port contracts) and since then specs 008 (command slices, PR #255), #244, #245 and #252 have merged; #249, #251 and PR #256 are in flight.
The goal is one engine with everything Dyad does, built and checked the way archline builds and checks engines.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Everything the workbench engine does, in archline (Priority: P1)

An architect using archline's library or CLI can do everything Dyad's engine at `e073b39` does: every command in Appendix A and every export of Dyad's `src/engine/index.js`, plus `RULES`.

**Why this priority**: Until then there are two engines, and #234 cannot move the workbench onto archline's.

**Independent Test**: Run every scenario of Appendix C through archline's public entry and compare with the recording of Dyad at `e073b39`.

**Acceptance Scenarios**:

1. **Given** twitter-pure imported as microservices, **When** `C:` and `Q:` lines with loads, a `burst x10` on a `PA/EL` command and an `EC` query are written, **Then** each service is sized from the loads of its own commands, the bursting command gets a queue, and the strict query gets no cache, CDN or lagging replica, as Dyad draws them.
2. **Given** an imported model, **When** `store`, `primary` (with `relay: cdc` or `relay: polling`), `cache`, `cdn` and `tenancy` lines are written, **Then** the view shows the read stores, caches (`dc:<engine>`), CDN, tenant catalog and relay labels Dyad shows.
3. **Given** a model whose policies chain commands across services, **When** a `workflow` line makes it orchestrated and an `undo` line names a compensation, **Then** an orchestrator replaces the workers it takes over from, as in Dyad.
4. **Given** serverless topology, **When** a model is imported, **Then** each service is one function per command (`<service key>/fn/<command>`), and a `run` line makes a service run on containers.
5. **Given** a `.arch` line that names an element as `#id`, **When** eventline renames the element and the model is updated, **Then** the line still applies.
6. **Given** `@arch.cache(redis, ttl=5m)` on a read model and `@arch.shard(field)` on a boundary, **When** the model is imported, **Then** the cache and shard key are set, and a `.arch` line wins over the annotation; an `@arch` annotation archline cannot read fails the import with `arch-annotation-invalid` and `(line N)`.
7. **Given** any change to the model or the `.arch` text made through `createArchline`, **When** it is applied, **Then** the timeline gains one entry with the lines added and removed and what changed in the diagram, as in Dyad.

---

### User Story 2 - Dyad's behavior recorded before anything changes (Priority: P1)

A maintainer can see, as one recording, exactly what Dyad's engine at `e073b39` draws for every scenario, and every place where archline's engine differs from it and why.

**Why this priority**: Without the recording there is no proof that moving the engine into archline's structure changed nothing, and no way to check that each later change is one the owner asked for.

**Independent Test**: Run the scenario harness against Dyad's engine and against archline's, and compare.

**Acceptance Scenarios**:

1. **Given** the scenarios of Appendix C, on fixtures already written for eventline 1.28 in `test/fixtures-1.28/` (`@arch.shard`, `@arch.cache`, no `slo` or `region`), **When** they run against Dyad's `src/engine/` at `e073b39` with eventline-axi and `@productline/kernel` at the pins of FR-020, **Then** the recording is committed as `test/golden/dyad-e073b39.json`, with its commit, the eventline-axi and kernel versions and the command in the file's `meta` field.
2. **Given** the recording, **When** archline's engine has been adopted and restructured (phase 2 of the plan), **Then** archline's recording of the same scenarios is identical to the reference's `scenarios` field, byte for byte (its `meta` field holds the commit, versions and command).
3. **Given** the phases after that, **When** they change a recording, **Then** each changed node, edge, field or event maps to one item of Appendix B, and the pull request lists them; a difference no item explains fails review.
4. **Given** a scenario, **When** it is recorded twice, **Then** the recordings are identical.

---

### User Story 3 - The owner's decisions win where they differ from Dyad (Priority: P1)

An architect sees the diagram the owner decided on, not Dyad's, for the event bus, units, projection labels, arrows and event names.

**Why this priority**: These are owner decisions recorded in #227 and specs 002 and 004.

**Independent Test**: The scenarios of Appendix B, each with a test that fails on the adopted Dyad engine and passes after.

**Acceptance Scenarios**:

1. **Given** event-driven microservices or serverless, in either persistence, **When** drawn, **Then** there is one event bus; given request-response microservices or serverless, **Then** there is none and services call each other directly; given a monolith, **Then** there is a bus only when it is event-driven over a state store.
2. **Given** a `unit` of two services, **When** drawn, **Then** each service keeps its box and its store inside a unit group, as spec 002 decided; `scale`, `run` and `primary` lines naming the unit apply to each member, and a member's own line wins.
3. **Given** a read model in either persistence, **When** it is fed, **Then** its edge is labelled `project`.
4. **Given** a `dead-letter` or response-time change, **When** it is recorded, **Then** the event is `architecture-deadletter-set` or `architecture-responsetime-set`.
5. **Given** the known Dyad bug of #228 (`addGrouping` and `setScale` writing a line whose module is off in `uses`), **When** a count or unit is added to text whose `uses` line leaves out `deploy`, **Then** the edit also turns the module on and the document reopens; a regression test pins this (Dyad fixed it with `enable` in `arch/edit.js`, checked by its `availability.spec.ts`).

---

### User Story 4 - Names and ids stay stable (Priority: P2)

An architect whose model has an `Order` read model in two contexts sees two boxes, each fed by its own events, and renaming an element with an `@id` keeps its position.

**Why this priority**: ENGINE-CHANGES ("Same names in two contexts", "References by id") says both are agreed and are built with document version 7, which is this feature's format.

**Independent Test**: The tests listed under "Same names in two contexts" in ENGINE-CHANGES, plus a rename test.

**Acceptance Scenarios**:

1. **Given** `Order` in `Sales` and in `Billing`, **When** imported, **Then** there are two read models shown as `Sales.Order` and `Billing.Order`, each fed by its own events, and two `cancel` commands keep their own events and loads.
2. **Given** `Q: Order` and `Q: Sales.Order` with both defined, **When** the text is read, **Then** the first warns and lists both, and the second applies.
3. **Given** a model with one `Order`, **When** a second context adds another `Order`, **Then** the first keeps its node id and position.
4. **Given** an element with an eventline `@id`, **When** eventline renames it and the model is updated, **Then** its node id and position are kept.
5. **Given** a model without repeated names or ids, **When** imported, **Then** its labels are as in Dyad (only node ids change, per Appendix B).

---

### User Story 5 - Documents save only facts, and only format 7 opens (Priority: P1)

A person saves a design to storage, a file or a share link, and it reopens as it was; the saved text holds only facts, including only the eventline source text, not its translation.

**Why this priority**: Constitution principle II, #229, and archline being unreleased (no upgrades).

**Independent Test**: Save and reopen every recorded scenario's document; open documents of other versions.

**Acceptance Scenarios**:

1. **Given** any document, **When** it is encoded, **Then** the JSON has exactly `version` (7), `arch`, `source` (`{ kind, name, text }` or `null`), `positions` and `history`, and no translated draft or field derived from the text.
2. **Given** an encoded document, **When** it is decoded with the eventline parser injected, **Then** the model is translated again from `source.text` and the recording of the reopened document equals the original's.
3. **Given** a share link that holds only the model text, as Dyad's app makes them, **When** it is opened, **Then** it opens (this replaces Dyad's app-side `retranslate`).
4. **Given** a document of any version but 7, including Dyad's version 4 and archline's version 6, **When** it is opened, **Then** it is refused with `document-version-unsupported`, and nothing is upgraded.
5. **Given** a document whose source text no longer parses, or whose `.arch` text has an error, **When** it is opened, **Then** it is refused with `document-invalid` and the parser's line and message.
6. **Given** a document with a source and no parser injected, **When** it is opened, **Then** the result is a `ServiceError` (`service: 'eventline-parser'`, `operation: 'load'`, `retryable: false`).

---

### User Story 6 - Built and checked the archline way (Priority: P1)

A maintainer finds the adopted engine in archline's layers, sliced per command, indexed for near-linear projection, typed in its errors, and under the complexity ceiling.

**Why this priority**: Constitution principles I, III and IV, specs 003 to 008 and the CI gates already in place.

**Independent Test**: `node --test`, the measure gate of #245 and `node scripts/bench.js`.

**Acceptance Scenarios**:

1. **Given** `src/`, **When** the dependency test runs, **Then** every file is in a known layer, `src/domain/` imports only the domain and `@productline/kernel`, `src/domain/arch/` holds the `.arch` language, draft keys come only from `src/domain/keys.js`, and there is no import cycle.
2. **Given** `src/domain/commands/`, **When** read, **Then** each of the 26 commands of Appendix A has one slice and one scenario file named after it, as spec 008 set out, and `decide` is a `Map` dispatcher.
3. **Given** `src/domain/`, **When** the graph-mutation test runs, **Then** only `graph.js` changes `g.nodes`, `g.edges` and `g.groups` (spec 005, extended to groups because Dyad's `addZones` pushes to them, and with `expandFunctions` in `domain/compute.js`, which assigns `g.nodes` and `g.edges`, moved onto a `graph.js` helper).
4. **Given** the measure gate, **When** it runs, **Then** no function is above the hard ceiling of 30 for cyclomatic complexity or CRAP.
5. **Given** the bench, **When** it runs with the edit loop of FR-016, **Then** the targets of SC-006 hold.

---

### User Story 7 - The site and the CLI run the new engine (Priority: P2)

A person can use the static site and the CLI on the re-adopted engine.

**Why this priority**: They are archline's only entry points until the UI of #232.

**Independent Test**: The CLI tests, and a browser smoke check of the site.

**Acceptance Scenarios**:

1. **Given** the site, **When** opened in a browser with no build server, **Then** `@productline/kernel` resolves to a vendored bundle built the way `products/eventline/scripts/build-site.js` builds its bundles, and importing an example, editing the `.arch` text, saving, sharing and reopening work.
2. **Given** the CLI, **When** `baseline`, `import-eventline`, `edit-arch` and `view` run, **Then** they print format 7 documents and views; `apply` is gone with Requirements.
3. **Given** the site's requirement panel, **When** this feature ends, **Then** it is gone, and the `.arch` text is how choices are made.

---

### Edge Cases

- A model with no contexts, boundaries or declared services: one Core Service in split topologies, as in Dyad.
- A grouping with fewer than two members left in the model does nothing and warns, and applies again when a later model brings them back.
- `ImportDraft` removes the lines about the last model's services, read models and operations and the `target`, `zones` and `default` lines, and starts a new history.
- `decide`, `evolve` and `replay` on their own add no timeline entry; only `createArchline` does.
- The timeline keeps its last 100 entries; a share link may leave it out.
- A `uses` line that turns off a module whose statements are present: the statements are errors, as in Dyad.
- An eventline element id shared by two elements (an eventline error) stays as written and warns `unknown-reference`.
- A name defined both outside any context and inside one: the plain name means the one outside.
- eventline-axi 1.28 no longer parses `slo` or `region` in the `system` block, and drops `@partition` and `@cache`: fixtures and bundled examples are rewritten (`@arch.shard`, `@arch.cache`), as ENGINE-CHANGES step 4 says.

## Requirements *(mandatory)*

### Functional Requirements

**Recording first**

- **FR-001**: Before any engine code changes, a scenario harness for Appendix C, on fixtures written for eventline 1.28 in `test/fixtures-1.28/`, MUST be added beside today's (which keeps running on archline's engine until phase 2), and MUST record Dyad's engine at `e073b39` as `test/golden/dyad-e073b39.json`; the file MUST name the commit, the eventline-axi and kernel versions and the command that made it.
- **FR-002**: Tests reproducing every engine expectation of Appendix D MUST be added in the same pull request, marked `todo` with the phase that turns them on, and each MUST pass against Dyad's engine when run by the recording script; a test that builds in an Appendix B item (such as B1 to B3 and B7, or the format 7 refusals) is written to Dyad's behavior and changed in its item's phase.
- **FR-003**: After the adoption phase, archline's recording of Appendix C MUST equal the `scenarios` field of the Dyad recording byte for byte; after that, recordings MAY change only by the items of Appendix B, and each pull request MUST list every change with its item.

**Adoption**

- **FR-004**: Dyad's `src/engine/` at `e073b39` MUST be copied unchanged in one commit, then moved into archline's layout in later commits of the same pull request: `arch/` into `src/domain/arch/`, `elementKey` into `src/domain/keys.js` (no `.arch` module imports an adapter), and the import of `@productline/kernel` kept in the domain.
- **FR-005**: Every archline-only part MUST be kept or re-applied: the layer rules and dependency test (spec 003, with `@productline/kernel` allowed in the domain), `keys.js`, the node and edge index and graph-mutation rule (spec 005), typed errors and CLI exit codes (spec 006), the document store port and contract suites (spec 007), the own-key lookups of #241, and the command slices of spec 008.
- **FR-006**: `domain/requirements.js`, `RecordRequirement`, `recordRequirement`, `REQUIREMENTS`, `requirementNames`, the `requirement-*` codes and the document's `requirements` MUST be removed, as Dyad removed them; the `.arch` lines in ENGINE-CHANGES "Requirements are removed" replace them, and an ADR MUST record it.
- **FR-007**: `src/index.js` MUST export every name Dyad's `src/engine/index.js` exports, plus `RULES`, `encodeDocument`, the document store adapters and the error constructors archline exports today.
- **FR-008**: Each of the 26 commands of Appendix A MUST decide in its own slice under `src/domain/commands/` with its scenario file under `test/commands/`, following spec 008; each command's event, its no-op case where it has one, and each failure code MUST have a Given/When/Then test that compares the whole result.

**Owner decisions over Dyad** (each a test that fails on the adopted engine first)

- **FR-009**: The event bus MUST follow the middle ground: event-driven split topologies (microservices and serverless) always have one bus, for both persistences; request-response split topologies have none, and services call each other directly; a monolith has one only when event-driven over a state store.
- **FR-010**: A state store MUST publish to the bus through its outbox relay only where a bus exists; an event store MUST publish to it directly (spec 002 Conventions); with no bus there MUST be no relay.
- **FR-011**: A `unit` MUST keep each member's box and store and only group deployment (spec 002 FR-011); `scale`, `run` and `primary` lines and `SetPrimary` naming a unit MUST apply to each member store or service, a member's own line winning; `UngroupServices` MUST remove the unit's `primary`, `scale` and `run` lines.
- **FR-012**: A read model's feed MUST be labelled `project` in both persistences.
- **FR-013**: The arrow standard (spec 004, Dyad `18ff650`) MUST hold, and writes MUST keep archline's persistence labels (`append` for event-sourced, `write` for state) as spec 004's edge cases say.
- **FR-014**: The Conventions of spec 002 that still apply (owners of commands, policies and read models; the core service; where projections read; cross-service reads; one box per actor, worker and policy; no `invoke` edges; automations) MUST hold, with the triage of Appendix E deciding which do.
- **FR-015**: Event names MUST be one concept per segment: `architecture-deadletter-set` and `architecture-responsetime-set` replace Dyad's `dead-letter-set` and `response-time-set`; the `.arch` keyword `dead-letter`, rule ids and failure codes stay as Dyad writes them.

**Performance and quality**

- **FR-016**: The bench and the array-work test MUST use an edit loop that exists after Requirements are removed: `setOperation` of a load on one command through `createArchline` (so the timeline entry's two projections are counted), then `project`; the bench documents MUST be built by one shared function, as spec 005 requires.
- **FR-017**: Every function MUST be under the hard ceiling of 30 for cyclomatic complexity and CRAP measured by the gate of #245, and every P0 function the adoption brings MUST carry a budget block.

**Identity and format**

- **FR-018**: Read models and commands of different contexts MUST stay apart, as ENGINE-CHANGES "Same names in two contexts" proposes: the shown name is `Order` while one place defines it and `Sales.Order` once two do; the id always includes the context; `.arch` accepts both forms and warns, listing the candidates, when a plain name fits several; a policy's command and a boundary's shard key are looked up in its own context first.
- **FR-019**: Draft keys MUST be made only by `src/domain/keys.js`: `el:<role>:#<id>` when the eventline element has an `@id`, else the context-qualified name for read models and commands and the name for the rest.
- **FR-020**: `eventline-axi` and `@productline/kernel` MUST be pinned exactly at their latest npm releases when coding starts (1.28.1 and 0.1.2 on 2026-12-23; re-checked with `npm view` at the start of phase 1); eventline-axi 1.28.1 itself pins kernel 0.1.2, so one copy is installed.
  In this monorepo both names are npm workspaces (`products/eventline`, `packages/kernel`), and an exact version pin, or an `npm:` alias of the same name, installs a link to the source on `main`.
  archline therefore depends on both by their registry tarball URLs (`https://registry.npmjs.org/eventline-axi/-/eventline-axi-1.28.1.tgz` and `https://registry.npmjs.org/@productline/kernel/-/kernel-0.1.2.tgz`), which npm installs into `products/archline/node_modules/` with their registry integrity, so Node tests run on the published releases and eventline or kernel changes on `main` never reach archline's tests.
  A test MUST check archline's own drift only: each dependency is the pinned tarball URL, its lockfile entry has that version, URL and a `sha512` integrity, and the installed copy is archline's own (not a link) with the pinned version.
  The vendored eventline bundle MUST be the release bundle at tag `eventline-axi@1.28.1`, since the npm package does not ship the site; the vendored kernel bundle MUST be built from archline's installed registry copy; both are checked by SHA-256.
- **FR-021**: The saved document MUST be format 7 with exactly the fields of User Story 5; `decodeDocument` MUST take the eventline parser as an injected option, re-translate `source.text`, reject every other version, and stay the only way documents, files and share links are read (constitution IV).
- **FR-022**: The timeline (`history`) MUST be saved as a fact, entries `{ id, at, name, summary, lines, changes }` as Dyad writes them, with at most 100 kept; constitution principle II MUST be amended to list it.

**Entry points, packaging and records**

- **FR-023**: The site MUST load `@productline/kernel` from a vendored bundle built by an archline `scripts/build-site.js` that follows eventline's bundler (a module table and a require shim, following relative requires and kernel subpaths), without minifying, so it needs no dev dependency, with a test that a fresh build from archline's installed registry copy of the kernel equals the committed bundle; the vendored eventline bundle MUST be the 1.28.1 release's (`products/eventline/site/eventline.js` at that tag), with the parity test of spec 001 reading the committed bundle and that tag's SHA-256.
- **FR-024**: `package.json` MUST be shaped like `products/eventline/package.json` (name, version, description, keywords, license, author, homepage, repository, bugs, files, bin, exports, scripts, exact dependencies) and stay `private: true`; `LICENSE` stays MIT for the engine, `site/LICENSE` MUST be AGPL-3.0-only (copied from `products/eventline/site/app/LICENSE`), and the README MUST state the exception as eventline's does.
- **FR-025**: ADRs MUST record: the kernel in the domain (superseding ADR-0010), Requirements removed, `arch.data`, `arch.ops`, `arch.flow`, the serverless topology and `run`, the timeline saved as facts, and format 7 with source-only saving and id keys (superseding the format part of ADR-0008); ADR-0009 MUST be updated for the bus middle ground and units; each gets its number at merge (placeholders `ADR-00XX`).
- **FR-026**: The constitution MUST be amended in the phase that needs it: principle II (facts: the `.arch` text, the imported eventline model, positions, the timeline; the wording holds both before phase 4, when the model is saved as its draft, and after, when it is saved as its source text), principle III (the domain may import `@productline/kernel`), principle VI (components trace to the model or a `.arch` statement), and Additional Constraints (`eventline-axi` and `@productline/kernel` are the runtime dependencies).
- **FR-027**: `docs/archline-extension.md` MUST be copied from Dyad as archline's `.arch` reference, with these parts marked planned: `arch.geo`, `scale ... auto` and `to-zero`, `@arch.*` annotations other than `@arch.cache` and `@arch.shard`, `extension arch` blocks in the eventline file, the `arch:*` profiles, and the rules `slo-unreachable` and `unit-mixed-profile` (ENGINE-CHANGES "Not included", less node keys by id, which phase 4 builds), and `docs/design/EVENT-MODEL.md`, `docs/guardrails/ARCHITECTURE.md`, `docs/architecture/README.md`, `README.md`, `PERFORMANCE-STANDARDS.md` and `docs/project/ENGINE-PORT-PLAN.md` MUST match the code when the feature ends.

### Key Entities

- **Reference recording**: `test/golden/dyad-e073b39.json`, Dyad's behavior on Appendix C; read only after phase 0.
- **Saved document (format 7)**: `{ version: 7, arch, source, positions, history }`; everything else is derived on load.
- **Timeline entry**: `{ id, at, name, summary, lines: { added, removed }, changes }`, written by `createArchline` after each event that changes the model or the text.
- **Draft key**: the node id of a model element, from `keys.js` only.
- **Intended difference**: an Appendix B item; the only allowed reason for a recording to differ from the reference.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every row of Appendix D marked "engine" has an archline `node --test` test that passes at the end of the feature; every row marked "UI" names #232 or #234; ENGINE-CHANGES "Suggested new tests" each map to a test.
- **SC-002**: At the end of phase 2, archline's recording of Appendix C equals the `scenarios` field of `test/golden/dyad-e073b39.json` byte for byte, both recorded on `test/fixtures/` with the published eventline and kernel releases FR-020 pins.
- **SC-003**: At the end of the feature, every difference between archline's recording and the reference maps to an Appendix B item, as listed in the phase pull requests; no recording changes outside them.
- **SC-004**: The dependency test, the graph-mutation test and the measure gate pass; no function is above 30 for cyclomatic complexity or CRAP.
- **SC-005**: Every command of Appendix A has a slice, a scenario file, a test for its event, its no-op case where it has one, and each failure code.
- **SC-006**: With the bench method of #252 and the target of PR #256 (owner, 2026-12-22), the 10x edit loop stays under 50 ms and the 50x under 250 ms in both topologies, the 50x over 10x median ratio of project and of the edit loop stays at most 1.1 times the model's own growth (5.5 today), and the array-work test's growth stays at most 6 times.
- **SC-007**: Every scenario's document round-trips through `encodeDocument` and `decodeDocument` to the same recording; versions 4 and 6 are refused; a text-only share link opens; the JSON holds only format 7 fields.
- **SC-008**: `package.json` pins eventline-axi and `@productline/kernel` exactly; the vendored eventline and kernel bundles pass their parity tests.
- **SC-009**: `npm test` in `products/archline`, the root tests and the required disclosure check pass on every pull request of the plan.

## Assumptions

- Dyad has no unit tests for `src/engine/`: its `archline/test/` folder tests an older copy of archline in `archline/src/` (eventline-axi ^1.8.1).
  "Dyad's own engine tests" are therefore its Playwright specs in `e2e-tests/` (29 spec files, 61 tests) and the tests ENGINE-CHANGES suggests; Appendix D maps them.
- #229 is not done in Dyad's engine (its `decodeShare` rejects text-only links; `retranslate` lives in the app's `src/lib/archline.ts`), so this feature builds it (FR-021).
- #230 is not done in Dyad: `addZones` in `domain/entry.js` adds zone groups with no members and copies stores and read models; #230 stays open.
- #231 is half done in Dyad: `applyOps` in `domain/ops.js` sizes each service from the loads of its own commands, which this feature brings; the replica convention is not unified (`scaleApi` draws separate entry replicas without loads and `×n` with them), so #231 stays open for that.
- Dyad's `MAX_INSTANCES` (1000) and serverless topology replace archline's (20, two topologies), since Dyad is canonical.
- The UI features of #228 (traffic animation, gestures, landing page and docs site) are for #232.
- Out of scope, as in Dyad: `arch.geo`, `scale ... auto` and `to-zero`, `@arch.*` annotations other than `@arch.cache` and `@arch.shard`, `extension arch` blocks in the eventline file, the `arch:*` profiles, and the rules `slo-unreachable` and `unit-mixed-profile` (ENGINE-CHANGES "Not included", less node keys by id, which phase 4 builds).
- The work in flight (#249, #251, PR #256; #237, #244, #245 and #252 have merged) lands before phase 2 starts; the plan says how each is carried.

## Clarifications

### Owner decisions (2026-12-17 to 2026-12-22, given with the task)

- Bus: the middle ground of FR-009.
- `project` is the projection label everywhere (FR-012).
- A unit keeps each service's store (FR-011).
- Dyad's arrow standard applies (spec 004).
- Facts-only saved document as format 7, no upgrades or migrations.
- Layer rules and the dependency test, with `@productline/kernel` allowed in the domain; `keys.js`.
- Specs 002, 005, 006 and 007 fixes and conventions stay.
- Event names are one concept per segment.
- Exact pins at the latest releases; the site bundles the kernel the way eventline's site build does.
- Requirements are removed as Dyad did, recorded in an ADR.
- Package fields and LICENSE shaped like `products/eventline`.

### Decisions made in this spec (reversible; the owner may undo any)

- Serverless counts as a split topology for the bus rule (Dyad's `isMicro` is "not monolith").
- An event store publishes to the bus directly, a state store through its relay (spec 002), against Dyad's "every store gets a relay".
- `primary`, `scale` and `run` naming a unit apply to each member.
- Same names in two contexts and keys by `@id` are built now, as ENGINE-CHANGES says to build them with version 7.
- The timeline is saved as a fact (FR-022).
- The CLI's `apply` becomes `edit-arch --state <doc.json> --arch <file.arch>`, which runs `EditArch`.
- `package.json` stays `private: true` until the owner decides to publish archline.
- The site's kernel bundle is not minified, unlike eventline's terser step, so archline needs no dev dependency; minifying can be added if bundle size matters.
- The kernel stays local in phase 1 and moves to the package with Dyad's code in phase 2, since the package's API differs from `src/kernel/`.
- Phase 4 changes `draft` to `source` without leaving version 7, since no release falls between phases 2 and 4.
- Exact version pins resolve to workspace links in this monorepo, so archline depends on the registry tarballs and Node tests run on the published releases (FR-020).
- The `.arch` keyword `dead-letter` and Dyad's failure codes keep their spelling; only event names are renamed.
- Request-response split topologies keep Dyad's drawing: the recording service calls the worker, a read model projects from the store that records its events, and spec 002's no-cross-store check applies only where a bus exists (plan.md open question 1, decided by the coordinator on 2026-12-23 and reversible; the owner is told).

### Open questions for the owner

See plan.md, "Open questions".

## Appendix A: Commands and events

Events are `architecture-<suffix>`; codes are as in ENGINE-CHANGES "Commands and events", except the two renamed suffixes.
\* means no event when nothing would change.

| Command | Event suffix | Failure codes |
|---|---|---|
| ImportDraft | `draft-imported` | none (the adapter refuses bad text) |
| UpdateModel \* | `model-updated` | `model-missing` (the no-op is archline's, B11; Dyad always records) |
| ChangeStyle \* | `style-changed` | `mode-unknown` |
| ChangePersistence \* | `persistence-changed` | `persistence-unknown` |
| ChangeTopology \* | `topology-changed` | `topology-unknown` |
| GroupServices | `services-grouped` | `share-unknown`, `grouping-label-invalid`, `grouping-label-taken`, `grouping-too-small`, `service-unknown`, `service-already-grouped` |
| UngroupServices | `services-ungrouped` | `grouping-unknown` |
| ScaleService \* | `service-scaled` | `service-unknown`, `instances-invalid` |
| ResetServiceScale \* | `service-scale-reset` | none |
| SetRuntime \* | `runtime-set` | `run-target-unknown`, `runtime-unknown` |
| SetStore | `store-set` | `store-label-invalid`, `store-unknown`, `store-label-taken`, `store-empty`, `read-model-unknown`, `read-model-placed`, settings codes |
| RemoveStore | `store-removed` | `store-unknown` |
| SetPrimary | `primary-set` | `store-unknown`, `relay-unknown`, settings codes |
| SetCache | `cache-set` | `read-model-unknown`, `cache-unknown`, `ttl-invalid` |
| SetCdn | `cdn-set` | `read-model-unknown`, `ttl-invalid` |
| SetTenancy | `tenancy-set` | `tenancy-unknown`, `tenant-field-invalid` |
| SetDefaultLoad | `default-load-set` | `load-invalid` |
| SetTarget \* | `target-set` | `target-invalid` |
| SetZones \* | `zones-set` | `zones-invalid` |
| SetResponseTime \* | `responsetime-set` (Dyad: `response-time-set`) | `response-time-invalid` |
| SetOperation | `operation-set` | `operation-unknown`, `load-invalid`, `consistency-unknown` |
| SetFailure | `failure-set` | `operation-unknown`, `fallback-unknown`, `timeout-invalid`, `limit-invalid`, `degrades-empty` |
| SetDeadLetter | `deadletter-set` (Dyad: `dead-letter-set`) | `attempts-invalid` |
| SetWorkflow | `workflow-set` | `workflow-unknown`, `workflow-style-unknown` |
| SetUndo | `undo-set` | `operation-unknown`, `undo-itself` |
| EditArch \* | `text-edited` | `arch-invalid` (with `diagnostics`) |

Settings codes: `store-kind-unknown`, `shard-invalid`, `replicas-invalid`.
An unknown command type is `command-unknown` (the dispatcher's).
The codes were read from Dyad's `domain/decider.js` at `e073b39`; phase 0 checks each with a test against it, and where this table differs, Dyad's code wins except for the renamed events and B11.

## Appendix B: Intended differences from the Dyad recording

Each item has a test that fails on the adopted engine, and is the only reason a recording may differ from `dyad-e073b39.json`.

| Item | Phase | What differs | Source |
|---|---|---|---|
| B1 | 3 | Event bus per FR-009: added in event-driven event-sourced split topologies (Dyad's `usesBus` in `domain/graph.js` draws one only for event-driven over state, and never in request-response) | owner, #227 |
| B2 | 3 | Event stores publish to the bus B1 adds directly, with no relay (Dyad's `addOutboxRelay` already draws no relay without a bus) | spec 002 |
| B3 | 3 | Units keep each member's box and store (no `og:<id>` service or `og:<id>/store`); unit lines apply per member | owner, spec 002 FR-011 |
| B4 | 3 | `read` into a read model becomes `project` | owner, #227 |
| B5 | 3 | Write edges labelled `append` when event-sourced where Dyad writes `write` | spec 004 edge cases |
| B6 | 3 | Each spec 002 finding that Appendix E marks "carry" and Dyad does not already satisfy | spec 002 |
| B7 | 3 | Event names `architecture-deadletter-set` and `architecture-responsetime-set` in timeline entries | owner |
| B8 | 4 | Read models and commands of two contexts kept apart: new nodes, labels `Sales.Order`, edges split; read model keys qualified with their context; the draft lists `name` and `context` for read models and commands | ENGINE-CHANGES |
| B9 | 4 | Node ids from `keys.js` (`#id` or context-qualified), so ids and the position keys change; read models only, since services, workers and actors keep name keys that `.arch` lines use (coordinator, 2026-12-23, reversible; the owner is told) | ENGINE-CHANGES |
| B10 | 4 | Codec output only, no recording change (recordings hold no `version` and read the source from the state): saved documents hold `source` instead of `draft` | owner, #229 |
| B11 | 3 | An `UpdateModel` whose source name and text equal the current ones records nothing | spec 001 (T008) |
| B12 | 3 | Without a bus, a read model's event that nothing in the model records feeds it from no store (Dyad feeds it from every service's store, which grows with the square of the model and draws data flow that does not exist), and the `event-unrecorded` warning names the event and the read model; such an event also triggers its worker from no service and is listed on no store (Dyad: from and on every service's), and the warning names the worker; an event only a policy records is recorded by the policy's owner, and one only a policy without an owner records is recorded by nothing, so without a bus it is drawn nowhere and the `event-unrecorded` warning names it (#226) | coordinator, 2026-12-23, reversible; the owner is told |
| B13 | 3 | Spec 002 N3: the gateway routes to the Core Service only the commands outside every service (Dyad: `route` whenever it exists), and the Core Service writes its store only when it records something | coordinator, 2026-12-23, reversible; the owner is told |
| B14 | 3 | Without a bus, a read model whose model lists no events projects from no store, and the `read-model-unfed` warning names it (no recording change: no scenario has such a read model) | coordinator, 2026-12-23, reversible; the owner is told |
| B15 | 4 | Draft facts (spec 002 T002): the draft keeps policies, command reads and each read model's events instead of the edges drawn from them, which the domain derives; only the draft in the recordings changes | coordinator, 2026-12-23, reversible; the owner is told |
| B16 | 3 | In an imported event-driven state-stored split design, a store that no command or policy writes gets no outbox relay (Dyad: every state store gets one, so in twitter-pure the Core Database, which only takes the worker's call and is never written, relays events that do not exist); the baseline keeps its relay, since it has no model to say what writes (#273) | owner, #273 |

## Appendix C: Scenarios

The harness keeps the names of today's scenarios where they still apply, deletes `req.*`, and adds at least:

1. `baseline` in each of the 12 combinations of mode, persistence and topology.
2. Each bundled example (`twitter-pure`, `payment-webhook`, `rate-limiter`) and test fixture (`contexts`, `service-worker`, `keywords`) in microservices for eda/event-sourced, eda/state and request-response/state, and in monolith for eda/event-sourced.
3. `twitter-pure` serverless, and serverless with a `run` line putting one service on containers.
4. `twitter-pure` with TweetFeed and UserTimeline grouped by `group` and by `unit`, and the unit with `scale` and `primary` lines.
5. Loads: `default (800 rps)`; `C:` and `Q:` lines with loads; `burst x10` on a `PA/EL` command; an `EC` query; a stream with a fan-out.
6. TweetFeed fixed at 2 with `default (2k rps)` (stays `×2`), then reset (follows its load).
7. `target 99.99%`, `target 99.999%`, `zones 3`, on the baseline and on twitter-pure, with a `primary` line that has replicas.
8. Data: `store` placing read models; `primary` with `relay: polling` and `relay: cdc`; `cache` with each engine; `cdn` with `hit`; `tenancy` shared, per-tenant and hybrid.
9. Flow: a choreographed and an orchestrated workflow; `undo` with a compensation and with `none`; `dead-letter after 3`; failure handling with breaker, timeout and a limit.
10. `@arch.cache` and `@arch.shard` in the model, with and without `.arch` lines that win.
11. `#id` references in each statement kind, and a model update that renames an element with an id.
12. A model update to a model without a grouped service, and back.
13. `.arch` edits through `EditArch`, including one whose `uses` line leaves out `deploy` before a `ScaleService` (the #228 bug).
14. `Order` in two contexts, and two `cancel` commands (recorded on Dyad too, so B8 is visible).
15. Every command of Appendix A once, so each timeline entry is recorded.

Each recording holds the document facts, the view (nodes with role, kind, label, instances, ceiling, load and detail; edges with label, pull, calls and guards; groups), the metrics and the timeline without generated `id` and `at`.

## Appendix D: Dyad's tests reproduced

| Dyad test | Archline test | Kind |
|---|---|---|
| `arch-text`: the text and the style toggles edit each other; units and fixed counts written as text shape the microservices | `test/commands/edit-arch.test.js`, `change-style.test.js`, golden | engine |
| `arch-text`: Statements flyout, drawer width | none | UI, #232 |
| `availability` (all three) | `test/commands/set-target.test.js`, `set-zones.test.js`, `scale-service.test.js`, golden | engine |
| `cdn` | `set-cdn.test.js`, golden | engine |
| `data-stores` (all three) | `set-store.test.js`, `set-cache.test.js`, `test/adapters.test.js` | engine |
| `edge-direction` | `test/arrows.test.js` | engine |
| `failure-handling` | `set-failure.test.js`, golden | engine |
| `id-references` | `test/arch.test.js`, `update-model.test.js` | engine |
| `import-and-trace` (all three) | `import-draft.test.js`, `update-model.test.js`, `test/adapters.test.js` | engine (trace highlight is UI) |
| `microservices` (all three) | golden, `test/findings.test.js` | engine, with B1 and B2 |
| `operation-load` (all three) | `set-operation.test.js`, `test/adapters.test.js`, golden | engine |
| `outbox-relay` | `set-primary.test.js` | engine |
| `read-latency` (both) | golden | engine |
| `save-and-share`: autosave and share link | `test/codec.test.js`, `test/document-store.test.js` | engine |
| `save-and-share`: older version turned down; design saved with requirements still opens | `test/codec.test.js` | engine, changed: format 7 refuses both (owner, greenfield) |
| `serverless` | `set-runtime.test.js`, golden | engine |
| `service-groupings` | `group-services.test.js`, `ungroup-services.test.js` | engine, with B3 |
| `service-scaling` | `scale-service.test.js` | engine |
| `style-after-import`, `style-and-reset` | `change-style.test.js`, `change-topology.test.js` | engine (undo is UI, #232) |
| `tenancy` | `set-tenancy.test.js` | engine |
| `timeline` | `test/features.test.js` (history) | engine (following undo is UI, #232) |
| `workflows` | `set-workflow.test.js`, `set-undo.test.js` | engine (highlight is UI) |
| `site`: every warning in each file can be settled; changing the file settles its warnings | none (its files are the landing page's example systems in Dyad's UI code, not engine input) | UI, #232 |
| `site`: landing page, docs sheets, widths, example picker, old `/app` link | none | UI, #232 |
| `error-screen` (both) | none (`ServiceError` from storage is covered by spec 007's contracts) | UI, #232 |
| `accessibility`, `minimap`, `mouse-pan`, `touch-gestures`, `traffic-animation` | none | UI, #232 |
| `source-rules` | `test/dependencies.test.js` | engine (archline's own layer rules replace Dyad's lint rule) |

## Appendix E: Triage of spec 002's findings

- Moot, because Requirements are removed and `.arch` lines replace them: F1 (health nines), F8 (autoscaling), Q1 (load balancer when scaled, which Dyad's `scaleApi` does), Q2 and Q3 (slow-reads cache and replica), Q10 (burst queue per store).
- Carry: F2 to F7 and Q4 to Q8, Q12 to Q14 (translation, owners, automations, `from [...]` reads, data ownership, the baseline's write arrows and `API Server` label).
  Phase 2 runs `test/findings.test.js` against the adopted engine; each carried finding Dyad already satisfies stays a passing test, and each it does not becomes a B6 item fixed in phase 3.
