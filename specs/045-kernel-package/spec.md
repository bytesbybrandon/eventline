# Feature Specification: Kernel package

**Feature Directory**: `specs/045-kernel-package`

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "Issue #156 (https://github.com/bytesbybrandon/eventline/issues/156): Kernel package: ids, extension registry, overlays, diagnostics, profiles and a conformance suite. Fill the pure, dependency-free package `@productline/kernel` at `packages/kernel` with the contract later issues build on: the id form, element keys and reference resolution; `defineExtension()` and `createRegistry()` with load-order sorting, version ranges and load-time errors; the overlay shape, merging and scoped reads; the finding shape, tiers, `@accept` handling and a source map; profile composition and severity resolution; a conformance suite and an example extension. eventline's parser uses the package's id form, the site bundler resolves the package, and the browser bundle gains no registry or loading code."

## Reproduction on main (2026-12-16, eventline-axi 1.22.0, commit 81b7ba6)

- `packages/kernel` exists as `@productline/kernel` 0.0.0, `private: true`, with an empty `index.js` (`module.exports = {}`) and `test/purity.test.js`, which loads `index.js` and its relative requires in a bare `vm` context and fails on any other `require` or on `process`.
- The id form is a private constant in `products/eventline/lib/parser.js` (`const ID = /^[a-z][a-z0-9-]{0,63}$/`), used only by `idFrom()`.
- `products/eventline/package.json` has `commander` as its only runtime dependency, and `specs/constitution.md` says the same under Additional Constraints.
- `products/eventline/scripts/build-site.js` rewrites only `require('./...')` and `require('../...')`; `require('@productline/kernel')` from `lib/` would stay a bare `require` in `site/eventline.js` and fail in the browser.
- `site/eventline.js` is 58,773 bytes gzip, 1,227 bytes under the 60,000-byte budget in `test/site.test.js`.
- `.github/workflows/ci.yml` already lists `packages/kernel` among the packages the disclosure check scans, and `.github/workflows/publish.yml` already splits a scoped tag such as `@productline/kernel@0.1.0` on its last `@`.
- The root `npm test` runs `npm test --workspaces --if-present`, so `packages/kernel`'s tests already run in CI.
- Findings carry `subject.kind` values `command`, `view`, `policy`, `boundary`, `context` and `actor`; `lib/rules/ids.js` (#154) also gives ids to `event`, `service` and `worker`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Write an extension against a published contract (Priority: P1)

An extension author (archline first, then eventline's own rule sets in #161) writes `defineExtension({ namespace, version, requires, annotations, block, sidecar, rules, profiles })` with nothing but `@productline/kernel` and gets an immediate, worded error for any part of the definition that is malformed or reaches outside its namespace.

**Why this priority**: #157 to #161 all build on this shape; it is the contract.

**Independent Test**: Require the package in a bare sandbox and define the example extension and a set of malformed definitions.

**Acceptance Scenarios**:

1. **Given** the definition in the issue's "Defining an extension" example with namespace `arch`, **When** `defineExtension()` runs, **Then** it returns the definition, frozen, with every part present.
2. **Given** a namespace that is not in the id form (`Arch`, `1arch`, a 65-character name) or is `eventline`, **When** `defineExtension()` runs, **Then** it throws a message naming the namespace and the id form, or saying `eventline` is reserved.
3. **Given** a version that is not `major.minor.patch` with an optional pre-release (`1.23.0-rc.0`), or a `requires` range the package cannot read, **When** `defineExtension()` runs, **Then** it throws a message naming the value.
4. **Given** an annotation with an `on` kind that is not one of the nine element kinds, or a rule without `id`, `severity`, `check` or a known `tier`, **When** `defineExtension()` runs, **Then** it throws a message naming the part.
5. **Given** the package loaded in the sandbox of `test/purity.test.js`, **Then** it loads with no Node module and no `process`, and its exports match a normal `require`.

---

### User Story 2 - Load a set of extensions in a safe order, or be told why not (Priority: P1)

A host (eventline in #157 to #161) passes a list of extension definitions to `createRegistry()` and gets them in an order where each comes after what it requires, or one error that lists every problem with the set.

**Why this priority**: every later issue loads extensions through the registry, and the issue lists four load-time errors with exact messages.

**Independent Test**: Build registries from small definition sets and compare the order or the error messages.

**Acceptance Scenarios**:

1. **Given** `front` requiring `arch` and `arch` requiring nothing, passed as `[front, arch]`, **When** `createRegistry()` runs, **Then** the load order is `arch`, `front`.
2. **Given** `front` requiring `arch` and `arch` requiring `front`, **Then** loading fails with `Extensions front and arch require each other`; a longer cycle names every member in cycle order.
3. **Given** `front` requiring `arch ^1` with no `arch` loaded, **Then** loading fails with `Extension front requires arch ^1, and arch is not loaded`; with `arch` 2.0.0 loaded, `Extension front requires arch ^1, and arch 2.0.0 is loaded`.
4. **Given** two definitions with namespace `arch`, **Then** loading fails with `Namespace arch is defined twice`.
5. **Given** `arch` defining a profile named `front:design`, or a profile whose `severity` or `includes` names a namespace `arch` neither owns nor requires, **Then** loading fails with `Extension arch defines a profile for front`, or `Profile arch:design sets front.x, and arch does not require front`.
6. **Given** a profile whose `severity` map names a rule of the `invariant` tier, **Then** loading fails with `Profile arch:design cannot change invariant arch.x`.
7. **Given** `requires: { eventline: '^1.23' }` and a host that tells the registry it supplies `eventline` 1.23.0, **Then** the requirement is met; given 1.22.0, it fails with the out-of-range message.
8. **Given** several problems in one set, **Then** one error reports all of them, each as a finding of tier `invariant` and severity `error`.

---

### User Story 3 - Name an element from extension text and get a key or a clear reason (Priority: P1)

An extension parser calls `ctx.ref('#post-tweet')` or `ctx.ref('postTweet')` and gets the element key, or a broken or ambiguous reference reported with a suggestion, never a silent drop or a guess.

**Why this priority**: overlays are keyed by element, so every carrier in #157 to #159 resolves references this way.

**Independent Test**: Build an element index from a hand-written element list and resolve good, broken and ambiguous references.

**Acceptance Scenarios**:

1. **Given** a command `postTweet` with id `post-tweet`, **Then** its element key is `command:#post-tweet`; **given** a command `postTweet` with no id, **Then** its key is `command:postTweet`.
2. **Given** that element, **When** `#post-tweet` or `postTweet` is resolved, **Then** both give `command:#post-tweet`.
3. **Given** `#post-twet`, **Then** the reference is reported as `#post-twet names no element; did you mean #post-tweet?`; with nothing close, the message ends after `names no element`.
4. **Given** commands `postTweet` in `Billing` (line 5) and in `Social` (line 30), **When** `postTweet` is resolved, **Then** it is reported as `postTweet names two commands, in Billing (line 5) and Social (line 30); use an id`.
5. **Given** two unnamed policies on the same trigger, **When** that trigger label is resolved, **Then** it is reported as ambiguous in the same form.
6. **Given** a reference restricted to some kinds (an annotation declared `on: ['command', 'view']`), **Then** only elements of those kinds match.
7. **Given** any broken or ambiguous reference, **Then** the finding has tier `invariant` and severity `error`.

---

### User Story 4 - Build an overlay and let rules read only what they may (Priority: P1)

A host runs an extension's annotation, block and sidecar parsers over sample text, merges the results into one overlay for the namespace, and runs the extension's rules on a view that holds the model, the namespace's own overlay and the overlays of the namespaces it requires.

**Why this priority**: the overlay is how an extension's facts sit beside the model without changing it, and scoped reads keep extensions stackable.

**Independent Test**: Run the example extension's parsers and rules through the kernel and inspect the overlay, the findings and the view.

**Acceptance Scenarios**:

1. **Given** facts from several carriers for one namespace, **When** they are merged, **Then** the overlay has the issue's shape: `{ namespace, elements: { <key>: { <name>: value } }, statements: [{ ..., source }] }`.
2. **Given** a rule of `front`, which requires `arch`, **When** it reads the `arch` overlay through its view, **Then** it gets it; **When** it reads `back`, which `front` does not require, **Then** it gets an error naming both namespaces.
3. **Given** a rule of `arch`, **When** it tries to read `front`'s overlay, **Then** it gets the same error, so `arch` can never read an extension that builds on it.
4. **Given** the view, **Then** the model and every overlay in it are read only.
5. **Given** the model a carrier parser receives through `ctx`, **Then** it is read only, and `ctx` gives `ref(text)`, `report(finding)` and the source position of the text being parsed.

---

### User Story 5 - Resolve profiles and accepts the same way everywhere (Priority: P2)

A host resolves a list of profiles such as `['eventline:eventmodeling', 'example:strict']` against a registry and gets each rule's severity, and resolves `@accept(rule="arch.x")` to a namespace and rule, without writing its own composition logic.

**Why this priority**: #160 and #161 build composable profiles and namespaced `@accept` on these functions; #156 only provides them.

**Independent Test**: Resolve profile lists from the example extension and hand-written profiles and compare severities.

**Acceptance Scenarios**:

1. **Given** a profile with `includes`, **When** resolved, **Then** included profiles apply first, in written order, and later entries win.
2. **Given** a list of profiles, **When** resolved, **Then** they apply in list order and later entries win.
3. **Given** a profile with `demote: 'info'`, **Then** every rule its includes bring in reports at `info`, and rules of the `core` profile keep their severity.
4. **Given** a bare profile name such as `eventmodeling`, **Then** it means `eventline:eventmodeling`; an unknown profile is an error listing the loaded profiles.
5. **Given** `@accept` rule text `many-events`, `eventline.many-events` and `arch.x`, **Then** they resolve to `{ namespace: 'eventline', rule: 'many-events' }` twice and `{ namespace: 'arch', rule: 'x' }`.
6. **Given** a finding of tier `invariant`, **Then** the kernel says it cannot be accepted.

---

### User Story 6 - Prove an extension follows the contract (Priority: P2)

An extension's own test calls the conformance suite with the extension and sample inputs, and the suite fails with a worded reason when the extension reaches outside its namespace, reads an overlay it does not require, gives different results for the same input, gives different overlays for the same facts in different carriers, or touches the file system, the network or the process.

**Why this priority**: the issue asks for the suite to run in CI against the example extension, and #161 runs it against eventline's own rule sets.

**Independent Test**: Run the suite on the example extension (passes) and on deliberately broken copies (each fails with its reason).

**Acceptance Scenarios**:

1. **Given** the example extension and its samples, **When** the suite runs, **Then** every check passes, and it runs in CI through the root `npm test`.
2. **Given** a copy whose rule reads an overlay it does not require, **Then** the isolation check fails naming the namespace.
3. **Given** a copy whose parser returns a different value on a second run (for example from a counter or `Math.random`), **Then** the determinism check fails.
4. **Given** a copy whose block parser drops a fact its annotation parser keeps, **Then** the carrier-equivalence check fails naming the fact.
5. **Given** a copy that requires `fs` or reads `process`, **Then** the purity check fails naming the module or `process`.

---

### User Story 7 - eventline uses the kernel's id form with no change for its users (Priority: P1)

eventline's parser reads `@id(...)` with the id form from `@productline/kernel`, every #154 test passes unchanged, and the browser bundle grows only by the id form.

**Why this priority**: it is the one place eventline reaches the kernel in this issue, and it proves the bundler and the dependency work.

**Independent Test**: Run the #154 tests, rebuild the site and measure the bundle.

**Acceptance Scenarios**:

1. **Given** every test in `products/eventline/test/stable-ids.test.js`, **When** run on the branch, **Then** each passes with no edit to the test file.
2. **Given** `node scripts/build-site.js`, **Then** `site/eventline.js` contains the id form and no registry, overlay, profile, diagnostics or conformance code, and its gzip size is reported in the PR.
3. **Given** `parse -f json`, `validate` under every profile and every diagram for every file in `examples/`, **Then** output is identical to main, and no guarantee golden changes.

### Edge Cases

- An id is exactly 64 characters: valid; 65: invalid, as on 1.22.0.
- An element with an id is still reachable by name, and its key is always the `#id` form.
- Two elements share an id (eventline reports `duplicate-id` for that): `#id` is reported as ambiguous in the same form as a name.
- A name matches elements of two kinds (a command and a read model both called `Order`) and the reference is not restricted by kind: reported as ambiguous.
- Name matching is exact; `posttweet` does not match `postTweet`, and the suggestion offers `postTweet`.
- A suggestion is the closest id or name of an allowed kind within edit distance 2; ties go to the first in written order; none is offered when nothing is that close.
- An extension with no `requires` loads first among its peers in the order given.
- A namespace required at two different ranges by two extensions: each range is checked on its own.
- Version ranges: `1.2.3` exact; `^1`, `^1.23`, `^1.23.0` and `~1.2`, `~1.2.3` follow npm's meaning, including `^0.x` staying within its minor; a pre-release version satisfies a range only when the range names the same `major.minor.patch` with a pre-release, as in npm.
- Element keys are not diagram box ids and never appear in diagram output.
- Two elements of one kind share a name and neither has an id (`postTweet` in `Billing` and in `Social`): a fact written directly on one of them (an inline annotation in #157) is reported as ambiguous in the reference form (`postTweet names two commands, in Billing (line 5) and Social (line 30); use an id`), so such an element needs an id before it holds facts; keys are never context-qualified.

## Clarifications

### Session 2026-12-16

- Q1: How does eventline reach the kernel, and how does eventline-axi release while the kernel is private? → A: `@productline/kernel` is a real runtime dependency of eventline-axi, required by package name; the site bundler resolves workspace packages; eventline-axi cannot publish until the kernel publishes, which waits on the owner creating the `productline` npm organisation; `publish.yml` refuses to publish eventline-axi when the kernel version it depends on is not on npm; the constitution's runtime-dependency line gets a PATCH amendment (1.0.1) in this PR. The 34 bytes gzip the id form adds to `site/eventline.js` are accepted.
- Q2: What may an extension require under the conformance purity check? → A: Strict: its files load in a bare sandbox where only relative files and `@productline/kernel` resolve; any other `require`, or any use of `process`, fails the check.
- Q3: What is the element key of two same-kind elements that share a name and have no id, when a fact is written directly on one of them? → A: The kernel reports it as ambiguous, with `use an id`; keys keep the issue's form.
- Q4: How do block and sidecar parsers state facts about an element, and what happens when one fact is written in two carriers? → A: An entry with `element` (a key from `ctx.ref`), `name` and `value` is an element fact; any other entry is a statement; the same fact in two carriers is an invariant error naming both sources.
- Q5: How does a profile choose which rules run? → A: Each rule may name the profile that turns it on, as today's catalogue does; a rule with no profile runs whenever its extension is loaded; a resolved profile list turns on the rules of every profile it includes.
- Q6: What does the registry's `host` option hold? → A: A host definition, validated like an extension but allowed the reserved name, carrying version, rule metadata (`id`, `tier`, `profile`, `severity`) and profiles; it is the only way into `eventline`, so a second `eventline` definition fails to load.
- Q: Other calls (exact name matching with suggestions within edit distance 2, one load error whose `findings` list every problem, `defineExtension` rejecting `eventline`, no new fields on eventline's findings until #160)? → A: Accepted as written.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `packages/kernel` MUST stay `@productline/kernel`, `private: true`, version 0.0.0, with no `dependencies`, no `require` of a Node module or of eventline, and no use of `process`, from every module `index.js` reaches; `test/purity.test.js` MUST keep passing.
- **FR-002**: The package MUST export, from `index.js`, the parts in the issue's table: `ids` (the id form, `isId`, the nine element kinds, `elementKey`, and an element index with reference resolution), `defineExtension`, `createRegistry`, the overlay helpers (merge and scoped read), the finding shape and tiers with `@accept` rule resolution and a source map, and profile resolution.
- **FR-003**: The id form MUST be `^[a-z][a-z0-9-]{0,63}$`, in a module of its own that requires nothing, so the parser can reach it without pulling in the rest of the package.
- **FR-003a**: The package's `exports` MUST add a subpath for the id form module, for the example extension and for the conformance suite, beside `.` and `./package.json`, and its `files` MUST list every module it ships.
- **FR-004**: The element kinds MUST be `command`, `view`, `policy`, `boundary`, `event`, `context`, `actor`, `service` and `worker`.
  An element key MUST be `<kind>:#<id>` when the element has an id and `<kind>:<name>` otherwise; a policy with no name uses its trigger label, as `Model.policyLabel` writes it.
- **FR-005**: Reference resolution MUST take a list of elements `{ kind, name, id?, context?, line }`, one entry per element, and resolve `#id` or a name, optionally restricted to some kinds, to one element key, or report a broken or ambiguous reference with the messages in User Story 3 and the issue's Checks table.
- **FR-006**: `defineExtension(def)` MUST validate and return a frozen definition with `namespace`, `version`, `requires`, `annotations`, `block`, `sidecar`, `rules` and `profiles`; every part but `namespace` and `version` is optional.
  A namespace MUST follow the id form and MUST NOT be `eventline`; a sidecar takes no suffix, since it is always `.<namespace>`; rule ids are plain names in the id form; a rule MUST have `id`, `tier` (`core` or `extension`, never `invariant`), `severity` (`error`, `warn` or `info`), `category`, `title`, `why`, `fix` and `check`.
- **FR-007**: `createRegistry(extensions, { host })` MUST check the whole set, where `host` describes the reserved namespace the host supplies, and either return the registry with extensions in topological order over `requires` (ties keep the given order) or throw one error whose findings list every problem: dependency cycle, missing or out-of-range requirement, namespace defined twice (also when it collides with the host's namespace), definition outside its namespace, a profile setting a rule outside its own and required namespaces, and a profile setting an invariant.
  Each message MUST be worded as in the issue's Checks table and #160's.
- **FR-008**: Version checks MUST support exact versions, `^` and `~` ranges with one to three numeric parts, implemented in the package, with npm's meaning for `^0.x` and pre-releases.
- **FR-009**: The overlay MUST be plain data `{ namespace, elements, statements }`, never a change to the model.
  Merging MUST combine facts from inline annotations, blocks and sidecars for one namespace into one overlay, keyed by element key, with statements in carrier order and each statement's `source` kept.
  An annotation parser's return value is the fact for that annotation's name on its element.
  A block or sidecar parser returns a list; an entry with `element` (a key from `ctx.ref`), `name` and `value` is an element fact, and any other entry is a statement.
  The same fact (namespace, element key, name) written in two carriers, or twice in one, MUST be an invariant error naming both sources: `<name> on <element key> is written twice, at <file>:<line> and <file>:<line>`.
- **FR-010**: A rule MUST run on a view holding the model (read only), its own overlay and the overlays of the namespaces it requires, directly or through their requirements; reading any other namespace's overlay MUST throw an error naming the reader and the namespace.
- **FR-011**: A carrier parser's `ctx` MUST give the parsed model (read only), `ref(text, kinds?)`, `report(finding)` and the source position (`file`, `line`) of the text it parses; a reference error reported through `ref` MUST be an invariant finding at that position.
- **FR-012**: A finding MUST have `severity`, `rule`, `namespace`, `tier` and `message`, and MAY have `line`, `endLine`, `subject` and `source: { file, line, endLine }`; tiers are `invariant`, `core` and `extension`.
  The kernel MUST resolve `@accept` rule text (`rule`, `eventline.rule`, `ns.rule`) to `{ namespace, rule }`, and MUST say that an `invariant` finding cannot be accepted.
- **FR-013**: The source map MUST record, for each carrier, ranges of lines and the file and first line they came from, and MUST map a line or a line range of a carrier back to `{ file, line, endLine }` in that file's own numbering.
- **FR-014**: Profile resolution MUST take a registry and a list of profile names (`namespace:name`, or a bare name meaning `eventline:name`) and give each rule's severity, applying `includes` first and the list in order with later entries winning, `severity` maps, and `demote: 'info'` as in User Story 5; an unknown profile MUST be an error listing the loaded profiles.
  A rule MAY name the profile that turns it on (`profile: 'strict'`, in its own namespace); a rule with no profile runs whenever its extension is loaded; a resolved list turns on the rules of every profile it names or includes.
- **FR-015**: The conformance suite MUST check namespacing, isolation, determinism, carrier equivalence and purity for an extension and sample inputs, and fail with a message naming the check and the offending part.
  The suite lives at its own subpath, outside `index.js`, because it uses Node's `vm` and `assert`; the pure entry and the browser never load it.
  The purity check MUST load the extension's files in a bare sandbox where only relative files and `@productline/kernel` resolve; any other `require`, or any use of `process`, fails with the module or `process` named.
- **FR-016**: The package MUST ship an example extension in namespace `example`, with at least one annotation, a block parser, a sidecar parser, one rule and one profile `example:strict` that sets a severity for a rule eventline ships, so #157 to #160 can load it.
  The suite MUST run against it in the package's own tests.
- **FR-007a**: `host` MUST be a host definition validated like an extension definition but allowed the reserved namespace `eventline`, carrying `version`, rule metadata (`id`, `tier`, `profile`, `severity`, with no `check` required) and `profiles`; it is the only way to supply `eventline`, so an extension in the list claiming `eventline` fails to load as a namespace defined twice.
  Profile checks (rules exist, invariants untouched) and bare profile names resolve against it.
- **FR-017**: eventline's parser MUST read the id form from the kernel's id module and keep its own messages; nothing else in eventline uses the kernel in this issue.
  eventline requires it by package name (FR-019).
- **FR-018**: `products/eventline/scripts/build-site.js` MUST bundle the kernel modules `lib/index.js` reaches, and only those; it resolves `require('@productline/kernel/...')` to the workspace package.
  `site/eventline.js` MUST contain no registry, overlay, profile, diagnostics, example or conformance code, and MUST stay within 60,000 bytes gzip.
  Measured on a prototype: the id form as its own module adds 34 bytes gzip (58,773 to 58,807), leaving about 1,193 bytes for #157 to #161.
- **FR-019**: `products/eventline/package.json` MUST list `@productline/kernel` as a runtime dependency at the kernel's version, and eventline MUST require it by package name.
  `.github/workflows/publish.yml` MUST refuse to publish `eventline-axi` when the kernel version it depends on is not on npm, so no release installs a missing package.
  The kernel's `package.json` MUST set `publishConfig.access` to `public`, since a scoped package publishes as restricted by default; `private: true` stays.
  `specs/constitution.md`'s Additional Constraints MUST name `@productline/kernel` beside `commander` as a PATCH amendment (1.0.1), with the motivation in the PR.
- **FR-020**: CONTRIBUTING.md MUST say that `@productline/kernel` publishes before `eventline-axi`, that the `productline` npm organisation exists (created by the owner on 2026-12-16), and that the first kernel publish, at the 1.23 release, may be manual with two-factor authentication.
- **FR-021**: The disclosure check MUST keep scanning `packages/kernel` as a package; the kernel's `files` MUST list every module the package ships.
- **FR-022**: `products/eventline/docs/ARCHITECTURE.md` MUST describe the package, its parts and the contract (namespace, element kinds, element key, reference, overlay, view, tiers), and the package MUST have a README for its npm page; no new file goes in `docs/`, so the docs site page map is unchanged.
  Docs use one sentence per line and no em dashes.
- **FR-023**: `parse -f json`, findings, diagrams and the guarantee goldens MUST be unchanged for every model; eventline's parser change is not a P0 behaviour change, and the PR still carries `node scripts/bench.js` before and after because `lib/parser.js` changes.

### Key Entities

- **Extension definition**: `{ namespace, version, requires, annotations, block, sidecar, rules, profiles }`, frozen.
- **Registry**: the loaded extensions in load order, their rules and profiles, and the provided host namespaces.
- **Element**: `{ kind, name, id?, context?, line }`, given by the host; its key is `<kind>:#<id>` or `<kind>:<name>`.
- **Overlay**: `{ namespace, elements, statements }`, plain data beside the model.
- **View**: what a rule receives: the model and the overlays it may read.
- **Finding**: `{ severity, rule, namespace, tier, message, line?, endLine?, subject?, source? }`.
- **Profile**: `{ includes, severity, demote }`, owned by a namespace and named `namespace:name`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Each acceptance criterion of #156 has at least one test; each load-time error and each reference case in the issue has its own test.
- **SC-002**: The conformance suite passes on the example extension and fails, with the named reason, on one broken copy per check, in CI.
- **SC-003**: Every #154 test passes unchanged; `parse -f json`, `validate` under every profile and the board for every file in `examples/` are identical to main; no guarantee golden changes.
- **SC-004**: `npm test` passes; `site/eventline.js` is at most 60,000 bytes gzip and its size before and after is in the PR.

## Assumptions

- eventline's side of the contract (turning its model into the element list, loading extensions in `check`, carriers, `--extension`) is #157 to #160; this issue gives the kernel functions they call and tests them with hand-written element lists.
- The kernel's `elementKey` and reference resolution take the element list the host builds; merging of several blocks into one element (a command written twice in one context) is the host's job, as `lib/rules/ids.js` does it today.
- `eventline` is reserved in `defineExtension`; only the registry's `host` option can supply it (FR-007a).
- The finding fields the kernel adds (`namespace`, `tier`, `source`) are not added to eventline's findings here; #160 does that.
- The release note names the new package and says eventline behaves as before; the version is set at merge.

## Overlap with other open work

- #157 to #160 call `ref`, the overlay merge, the view, the finding shape, the source map and profile resolution; their signatures here are the ones those issues use.
- #161 runs the conformance suite on eventline's own rule sets and decides whether any registry code enters the browser bundle.
