# Feature Specification: Kernel package

**Feature Directory**: `specs/045-kernel-package`

**Created**: 2026-12-16

**Status**: Implemented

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

An extension author (archline first) writes `defineExtension({ namespace, version, requires, annotations, block, sidecar, rules, profiles })` with nothing but `@productline/kernel` and gets an immediate, worded error for any part of the definition that is malformed or reaches outside its namespace.

eventline's own rule sets do not use `defineExtension`: they go in through the registry's host definition (FR-007a, #161).

**Why this priority**: #157 to #161 all build on this shape; it is the contract.

**Independent Test**: Require the package in a bare sandbox and define the example extension and a set of malformed definitions.

**Acceptance Scenarios**:

1. **Given** the definition in the issue's "Defining an extension" example with namespace `arch`, **When** `defineExtension()` runs, **Then** it returns the definition, frozen, with every part present.
2. **Given** a namespace that is not in the id form (`Arch`, `1arch`, a 65-character name) or is `eventline` or `kernel`, **When** `defineExtension()` runs, **Then** it throws a message naming the namespace and the id form, or saying the namespace is reserved.
3. **Given** a version that is not `major.minor.patch` with an optional pre-release (`1.23.0-rc.0`), or a `requires` range the package cannot read, **When** `defineExtension()` runs, **Then** it throws a message naming the value.
4. **Given** an annotation with no `parse`, an annotation with an `on` kind that is not one of the nine element kinds, a rule with `tier: 'invariant'`, or a rule without `id`, `severity`, `check` or a known `tier`, **When** `defineExtension()` runs, **Then** it throws a message naming the part.
5. **Given** the package loaded in the sandbox of `test/purity.test.js`, **Then** it loads with no Node module and no `process`, and its exports match a normal `require`.

---

### User Story 2 - Load a set of extensions in a safe order, or be told why not (Priority: P1)

A host (eventline in #157 to #161) passes a list of extension definitions to `createRegistry()` and gets them in an order where each comes after what it requires, or one error that lists every problem with the set.

**Why this priority**: every later issue loads extensions through the registry, and the issue lists four load-time errors with exact messages.

**Independent Test**: Build registries from small definition sets and compare the order or the error messages.

**Acceptance Scenarios**:

1. **Given** `front` requiring `arch` and `arch` requiring nothing, passed as `[front, arch]`, **When** `createRegistry()` runs, **Then** the load order is `arch`, `front`.
2. **Given** `front` requiring `arch` and `arch` requiring `front`, **Then** loading fails with `Extensions front and arch require each other`; a cycle of three or more fails with `Extensions a, b and c require each other: a requires b, b requires c, c requires a`, starting from the member listed first and following `requires`.
3. **Given** `front` requiring `arch ^1` with no `arch` loaded, **Then** loading fails with `Extension front requires arch ^1, and arch is not loaded`; with `arch` 2.0.0 loaded, `Extension front requires arch ^1, and arch 2.0.0 is loaded`.
4. **Given** two definitions with namespace `arch`, **Then** loading fails with `Namespace arch is defined twice`.
5. **Given** `arch` defining a profile named `front:design`, or a profile whose `severity` or `includes` names a namespace `arch` neither owns nor requires, **Then** loading fails with `Extension arch defines a profile for front`, or `Profile arch:design sets front.x, and arch does not require front`.
6. **Given** a host rule `eventline.x` of the `invariant` tier (only the host may declare one) and an `arch` profile requiring `eventline` whose `severity` map names `eventline.x`, **Then** loading fails with `Profile arch:design cannot change invariant eventline.x`.
6a. **Given** a profile whose `includes` names a profile that is not loaded, or whose `severity` names a rule that does not exist, **Then** loading fails with `Profile arch:design includes eventline:nope, which is not loaded` or `Profile arch:design sets eventline.nope, which is not a rule`.
7. **Given** `requires: { eventline: '^1.23' }` and a host that tells the registry it supplies `eventline` 1.23.0, **Then** the requirement is met; given 1.22.0, it fails with the out-of-range message.
8. **Given** several problems in one set, **Then** one `KernelError` reports all of them in its `findings`, each with namespace `kernel`, tier `invariant`, severity `error` and the rule id FR-012a gives it.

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
5a. **Given** a command `postTweet` outside any context (line 5) and one in `Social` (line 30), **Then** the message is `postTweet names two commands, on line 5 and in Social (line 30); use an id`.
5b. **Given** a command `Order` (line 3) and a read model `Order` in `Sales` (line 9) and an unrestricted reference, **Then** the message is `Order names two elements, a command on line 3 and a read model in Sales (line 9); use an id`.
5c. **Given** three matches, **Then** the count is a word (`three`) and the list reads `a, b and c`.
6. **Given** a reference restricted to some kinds (an annotation declared `on: ['command', 'view']`), **Then** only elements of those kinds match.
7. **Given** any broken or ambiguous reference, **Then** the finding has tier `invariant` and severity `error`.

---

### User Story 4 - Build an overlay and let rules read only what they may (Priority: P1)

A host runs an extension's annotation, block and sidecar parsers over sample text, merges the results into one overlay for the namespace, and runs the extension's rules on a view that holds the model, the namespace's own overlay and the overlays of the namespaces it requires.

**Why this priority**: the overlay is how an extension's facts sit beside the model without changing it, and scoped reads keep extensions stackable.

**Independent Test**: Run the example extension's parsers and rules through the kernel and inspect the overlay, the findings and the view.

**Acceptance Scenarios**:

1. **Given** facts from several carriers for one namespace, **When** `buildOverlay` merges them, **Then** the overlay has the issue's shape: `{ namespace, elements: { <key>: { <name>: value } }, statements: [{ ..., source }] }`, and the sources of element facts come back beside it in `sources`, not inside it.
1a. **Given** one fact (`owner` on `command:#post-tweet`) written inline at `shop.dsl:4` and in a sidecar at `shop.example:2`, **Then** the merge reports `fact-twice`: `owner on command:#post-tweet is written twice, at shop.dsl:4 and shop.example:2`.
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
3. **Given** a profile with `demote: 'info'`, **Then** every rule its includes turn on reports at `info`, and always-on rules (FR-014) keep their severity; the profile's own `severity` map applies after its `demote`.
3a. **Given** a list that does not name `eventline:core`, **Then** always-on rules, eventline's core rules among them, still run.
4. **Given** a bare profile name such as `eventmodeling`, **Then** it means `eventline:eventmodeling`; an unknown profile is an error listing the loaded profiles.
5. **Given** `@accept` rule text `many-events`, `eventline.many-events` and `arch.x`, **Then** they resolve to `{ namespace: 'eventline', rule: 'many-events' }` twice and `{ namespace: 'arch', rule: 'x' }`.
6. **Given** a finding of tier `invariant`, **Then** `canAccept` returns false; for `core` and `extension`, true.

---

### User Story 6 - Prove an extension follows the contract (Priority: P2)

An extension's own test (or eventline's, for its host definition in #161) calls the conformance suite with the extension's module file and sample inputs, and the suite fails with a worded reason when the extension reaches outside its namespace, reads an overlay it does not require, gives different results for the same input, gives different overlays for the same facts in different carriers, or touches the file system, the network or the process.

**Why this priority**: the issue asks for the suite to run in CI against the example extension, and #161 runs it against eventline's own rule sets.

**Independent Test**: Run the suite on the example extension (passes) and on deliberately broken copies (each fails with its reason).

**Acceptance Scenarios**:

1. **Given** the example extension and its samples, **When** the suite runs, **Then** every check passes, and it runs in CI through the root `npm test`.
1a. **Given** a copy whose rule returns a finding with `namespace: 'front'`, or whose block parser returns a statement `kind` written `front.unit`, **Then** the namespacing check fails naming `front`.
2. **Given** a copy whose rule reads an overlay it does not require, **Then** the isolation check fails naming the namespace.
3. **Given** a copy whose parser returns a different value on a second run (for example from a counter or `Math.random`), **Then** the determinism check fails.
4. **Given** a copy whose block parser drops a fact its annotation parser keeps, **Then** the carrier-equivalence check fails naming the fact.
5. **Given** a copy that requires `fs` or reads `process` at load time, or only inside a parser or a rule, **Then** the purity check fails naming the module or `process`, since parsers and rules run inside the sandbox too.

---

### User Story 7 - eventline uses the kernel's id form with no change for its users (Priority: P1)

eventline's parser reads `@id(...)` with the id form from `@productline/kernel`, every #154 test passes unchanged, and the browser bundle grows only by the id form.

**Why this priority**: it is the one place eventline reaches the kernel in this issue, and it proves the bundler and the dependency work.

**Independent Test**: Run the #154 tests, rebuild the site and measure the bundle.

**Acceptance Scenarios**:

1. **Given** every test in `products/eventline/test/stable-ids.test.js`, **When** run on the branch, **Then** each passes with no edit to the test file.
1a. **Given** `products/eventline/test/api.test.js`, **Then** its pure-entry test allows exactly one non-relative require, `@productline/kernel/id-form`, and still fails on any other.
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
- `requires` may name the host namespace; it is met by the host definition's version.
- A namespace required at two different ranges by two extensions: each range is checked on its own.
- Version ranges: `1.2.3` exact; `^1`, `^1.23`, `^1.23.0` and `~1.2`, `~1.2.3` follow npm's meaning, including `^0.x` staying within its minor; a pre-release version satisfies a range only when the range names the same `major.minor.patch` with a pre-release, as in npm.
- Element keys are not diagram box ids and never appear in diagram output.
- Two elements of one kind share a name and neither has an id (`postTweet` in `Billing` and in `Social`): a fact written directly on one of them (an inline annotation in #157) is reported as ambiguous in the reference form (`postTweet names two commands, in Billing (line 5) and Social (line 30); use an id`), so such an element needs an id before it holds facts; keys are never context-qualified.

## Clarifications

### Session 2026-12-16

- Q1: How does eventline reach the kernel, and how does eventline-axi release while the kernel is private? → A: `@productline/kernel` is a real runtime dependency of eventline-axi, required by package name; the site bundler resolves workspace packages; eventline-axi cannot publish until the kernel publishes (the owner created the `productline` npm organisation on 2026-12-16, and the first kernel publish happens at the 1.23 release); `publish.yml` refuses to publish eventline-axi when the kernel version it depends on is not on npm; the constitution's runtime-dependency line gets a PATCH amendment (1.0.1) in this PR. The 34 bytes gzip the id form adds to `site/eventline.js` are accepted.
- Q2: What may an extension require under the conformance purity check? → A: Strict: its files load in a bare sandbox where only relative files and `@productline/kernel` resolve; any other `require`, or any use of `process`, fails the check.
- Q3: What is the element key of two same-kind elements that share a name and have no id, when a fact is written directly on one of them? → A: The kernel reports it as ambiguous, with `use an id`; keys keep the issue's form.
- Q4: How do block and sidecar parsers state facts about an element, and what happens when one fact is written in two carriers? → A: An entry with `element` (a key from `ctx.ref`), `name` and `value` is an element fact; any other entry is a statement; the same fact in two carriers is an invariant error naming both sources.
- Q5: How does a profile choose which rules run? → A: Each rule may name the profile that turns it on, as today's catalogue does; a rule with no profile runs whenever its extension is loaded; a resolved profile list turns on the rules of every profile it includes.
- Q6: What does the registry's `host` option hold? → A: A host definition, validated like an extension but allowed the reserved name, carrying version, rule metadata (`id`, `tier`, `profile`, `severity`) and profiles; it is the only way into `eventline`, so a second `eventline` definition fails to load.
- Q: Other calls (exact name matching with suggestions within edit distance 2, one load error whose `findings` list every problem, `defineExtension` rejecting `eventline`, no new fields on eventline's findings until #160)? → A: Accepted as written.

## Requirements *(mandatory)*

### Functional Requirements

#### Package

- **FR-001**: `packages/kernel` MUST stay `@productline/kernel`, `private: true`, version 0.0.0 in this issue, with no `dependencies`, no `require` of a Node module or of eventline, and no use of `process`, from every module `index.js` reaches; `test/purity.test.js` MUST keep passing.
- **FR-002**: `index.js` MUST export exactly: `ids`, `defineExtension`, `createRegistry`, `runCarrier`, `buildOverlay`, `createView`, `runRules`, `TIERS`, `SEVERITIES`, `finding`, `acceptRule`, `canAccept`, `createSourceMap`, `resolveProfiles` and `KernelError`, with the signatures in FR-004 to FR-014.
- **FR-003**: The id form MUST be `^[a-z][a-z0-9-]{0,63}$`, in a module of its own that requires nothing and exports `{ ID, isId }`.
- **FR-003a**: The package's `exports` MUST add `./id-form` (the id form module), `./example` (the example extension) and `./conformance` (the suite), beside `.` and `./package.json`; its `files` MUST list every module it ships.

#### ids

- **FR-004**: `ids` MUST be `{ ID, isId, KINDS, elementKey, createIndex }`.
  `KINDS` is `command`, `view`, `policy`, `boundary`, `event`, `context`, `actor`, `service`, `worker`.
  `elementKey({ kind, name, id? })` gives `<kind>:#<id>` when the element has an id and `<kind>:<name>` otherwise; a policy with no name is given by the host with its trigger label as `name`, as `Model.policyLabel` writes it.
- **FR-005**: `createIndex(elements)` takes `[{ kind, name, id?, context?, line }]`, one entry per element, and returns `{ resolve(text, kinds?), keyOf(element) }`.
  `resolve` takes `#id` or a name, optionally restricted to a list of kinds, and returns `{ key }`, or `{ finding }` for a broken or ambiguous reference.
  `keyOf` returns `{ key }` for an element, or `{ finding }` when the element has no id and another element of its kind has its name (Q3).
  Messages:
  - broken: `<text> names no element`, plus `; did you mean <suggestion>?` when one is within edit distance 2;
  - ambiguous, one kind: `<text> names <count> <kind plural>, <items>; use an id`, where an item is `in <Context> (line <n>)` or, outside a context, `on line <n>`; when every match is in a context, `in` is written once: `in Billing (line 5) and Social (line 30)`;
  - ambiguous, several kinds: `<text> names <count> elements, <items>; use an id`, where an item starts with `a` or `an` and the kind word;
  - `<count>` is a word up to ten (`two`, `three`), then digits; `<items>` reads `a and b` or `a, b and c`; kind words are `command`, `read model`, `policy`, `boundary`, `event`, `context`, `actor`, `service`, `worker`.

#### Extensions and the registry

- **FR-006**: `defineExtension(def)` MUST validate and return a frozen definition; it throws a `KernelError` naming the part for anything malformed.
  - `namespace` (required): id form, not `eventline` or `kernel`.
  - `version` (required): `major.minor.patch` with an optional pre-release.
  - `requires` (optional): `{ <namespace>: <range> }`, ranges as in FR-008.
  - `annotations` (optional): `{ <name>: { on?, parse } }`; `name` follows eventline's name form `[A-Za-z_][\w-]*`; `parse(raw, ctx)` is required; `on` is a list of kinds from `KINDS` and, when absent, allows every kind.
  - `block`, `sidecar` (optional): `{ parse(text, ctx) }`; a sidecar takes no suffix, since it is always `.<namespace>`.
  - `rules` (optional): a list of `{ id, tier, severity, category, title, why, fix, check, profile? }`; `id` in the id form and unique in the definition; `tier` is `core` or `extension`; `severity` is `error`, `warn` or `info`; `check(view)` is a function; `profile` names one of the definition's own profiles by its bare name, or `core`.
  - `profiles` (optional): `{ <name>: { includes?, severity?, demote? } }`; `name` in the id form; `includes` a list of `namespace:name`; `severity` a map from `namespace.rule` to `error`, `warn` or `info`; `demote` only `info`.
- **FR-007**: `createRegistry(extensions, { host })` MUST check the whole set and return `{ host, extensions, get(namespace), readable(namespace), rules(), profiles() }`, where `extensions` is the definitions in topological order over `requires` (ties keep the given order), `readable` lists a namespace and everything it requires directly or through its requirements, `rules()` lists every rule as `{ namespace, ...rule }`, host rules first, and `profiles()` maps every `namespace:name` to its definition.
  Otherwise it MUST throw one `KernelError` whose `findings` list every problem, with the rule ids and messages in FR-012a.
- **FR-007a**: `host` (optional) MUST be validated like an extension definition with these differences: its `namespace` may be `eventline` (any id form but `kernel`); its rules may have tier `invariant`, and their `check` is optional, because the host runs most of its rules itself; `profile` on a host rule names a host profile or `core`.
  It is the only way to supply a reserved namespace, so an extension claiming the host's namespace fails as `namespace-twice`.
  A requirement on the host's namespace is checked against `host.version`; eventline passes the version in `products/eventline/package.json`.
  Profile checks and bare profile names resolve against the host.
- **FR-008**: Version checks MUST support exact versions and `^` and `~` ranges with one to three numeric parts, implemented in the package, with npm's meaning, including `^0.x` staying within its minor and a pre-release satisfying a range only when the range names the same `major.minor.patch` with a pre-release.

#### Carriers, overlays and views

- **FR-009**: `runCarrier(registry, namespace, carrier, input, { model, index, file, line })` MUST run one parser of one loaded extension and return `{ entries, findings }`; for a namespace that is not loaded it throws a `KernelError` naming the namespace.
  - `carrier` is `annotation`, `block` or `sidecar`; for `annotation`, `input` is `{ name, raw, element, kind }`, and the parser's return value becomes the entry `{ element, name, value }`; an undeclared name gives `annotation-unknown` (`@<ns>.<name> is not an annotation of <ns>`, plus `; did you mean @<ns>.<x>?` within edit distance 2) and a kind outside `on` gives `annotation-kind` (`@<ns>.<name> goes on <kinds>, not on <kind>`), each kind written with FR-005's kind words and `a` or `an`, and the allowed kinds joined with `or`: `@example.owner goes on a command or a read model, not on a boundary`.
  - For `block` and `sidecar`, `input` is the text and the parser returns a list; an entry with `element` (a key from `ctx.ref`), `name` and `value` is an element fact, and any other entry is a statement, a plain object whose `kind`, when written, is a bare name.
  - `ctx` is `{ model, ref(text, kinds?), report(fields), file, line }`: `model` is read only; `ref(text, kinds?, line?)` returns the key, or `null` after reporting the broken or ambiguous reference at `line` within the text (the text's first line when not given); `report` adds a finding in the extension's namespace with tier `invariant`, severity `error` and rule `parse`.
  - An entry may carry `line` and `endLine`, counted from 1 within the parsed text; `runCarrier` replaces them with `source: { file, line, endLine }` in the file's own numbering, and an entry with no `line` gets the text's first line.
- **FR-009a**: `buildOverlay(namespace, entries)` MUST merge entries from every carrier, in the order given (inline, then blocks, then sidecars), into `{ overlay, sources, findings }`.
  `overlay` is plain data `{ namespace, elements: { <key>: { <name>: value } }, statements }`, never a change to the model; statements keep their `source`.
  `sources` is `{ <key>: { <name>: source } }`, the source of each element fact, kept outside the overlay.
  The same fact (element key and name) written twice, in one carrier or two, gives `fact-twice` and keeps the first.
- **FR-010**: `createView(registry, namespace, { model, overlays })` MUST return `{ namespace, model, overlay(ns) }`, with the model and every overlay read only; `overlay(ns)` returns the overlay of a namespace in `registry.readable(namespace)`, or an empty overlay when none was built, and throws a `KernelError` naming both namespaces for any other.
- **FR-010a**: `runRules(registry, { model, overlays, profiles? })` MUST run every rule that has a `check`, host rules included, each on its own namespace's view, and return findings completed with `rule`, `namespace`, `tier`, `severity` and `category`.
  A rule returns a list of `{ message, rule?, line?, endLine?, subject?, source? }`.
  A returned `rule` names another rule of the same namespace, whose tier, severity, category and profile then apply, so one check pass can report several rules (as eventline's `eventmodelingIssues` does today, for #161); a `rule` that is not a rule of that namespace, or a `namespace` other than the rule's own, throws a `KernelError`.
  `profiles` (optional) is a `resolveProfiles` result: when given, findings of inactive rules are dropped and each finding's severity is `profiles.severity(namespace, rule)`; without it, every rule runs at its default severity.
  `resolveProfiles` stays the only place profiles are composed.
  Passing `profiles` drops the findings of inactive rules, but their checks still run; real savings on the edit path come from grouping checks by profile in #161.

#### Diagnostics

- **FR-011**: `TIERS` MUST be `invariant`, `core`, `extension`; `SEVERITIES` `error`, `warn`, `info`.
- **FR-012**: `finding(fields)` MUST return a finding with `severity`, `rule`, `namespace`, `tier` and `message`, and `line`, `endLine`, `subject` and `source: { file, line, endLine }` when given, and throw a `KernelError` for a missing required field or an unknown tier or severity.
  `acceptRule(text)` MUST return `{ namespace, rule }` for `rule`, `eventline.rule` and `ns.rule` (a bare rule means `eventline`), and `null` for any other form.
  `canAccept(finding)` MUST return false for tier `invariant` and true otherwise.
  `KernelError` MUST be an `Error` with a `findings` list; its message is the findings' messages, one per line.
- **FR-012a**: The kernel's own findings MUST have namespace `kernel`, tier `invariant` and severity `error`, with these rule ids and messages:

  | Rule | Message |
  |---|---|
  | `extension-cycle` | `Extensions front and arch require each other`; three or more as in User Story 2 |
  | `requirement-missing` | `Extension front requires arch ^1, and arch is not loaded` |
  | `requirement-range` | `Extension front requires arch ^1, and arch 2.0.0 is loaded` |
  | `namespace-twice` | `Namespace arch is defined twice` |
  | `outside-namespace` | `Extension arch defines a profile for front`, and the same form for a rule (`a rule for front`) |
  | `profile-outside` | `Profile arch:design sets front.x, and arch does not require front`, and `includes front:y` in the same form |
  | `profile-invariant` | `Profile arch:design cannot change invariant eventline.x` |
  | `profile-unknown` | `Profile arch:design includes eventline:nope, which is not loaded`; from `resolveProfiles`, `Unknown profile "arch:desgin". Loaded profiles: <list>` |
  | `profile-rule-unknown` | `Profile arch:design sets eventline.nope, which is not a rule` |
  | `reference-broken` | FR-005 |
  | `reference-ambiguous` | FR-005 |
  | `annotation-unknown` | FR-009 |
  | `annotation-kind` | FR-009 |
  | `fact-twice` | `owner on command:#post-tweet is written twice, at shop.dsl:4 and shop.example:2` |
  | `definition-invalid` | from `defineExtension` and host validation, naming the malformed part |
  | `finding-shape` | from `finding`, naming the missing field or the unknown tier or severity |
  | `namespace-unknown` | `Extension arch is not loaded`, from `runCarrier` |
  | `carrier-unsupported` | `Extension bare has no sidecar parser`, or a parser that does not return a list |
  | `overlay-denied` | `Extension arch cannot read the overlay of front; it does not require front` |
  | `rule-outside` | `Rule arch.a reported a finding for front`, or `reported zz, which is not a rule of arch` |

  An extension parser's own reports use rule `parse` in the extension's namespace (FR-009).
- **FR-013**: `createSourceMap()` MUST return `{ add(origin, { line, count, file, fileLine }), locate(origin, line, endLine?) }`.
  `add` records that `count` lines of `origin` (the joined model text, or a sidecar file's name) starting at `line` came from `file` starting at `fileLine`; `locate` returns `{ file, line, endLine }` in the file's own numbering, with `endLine` equal to `line` when not given, or `null` for a line no range covers.

#### Profiles

- **FR-014**: `resolveProfiles(registry, names)` MUST take `namespace:name` entries, or bare names meaning `eventline:name`, and return `{ names, active(namespace, rule), severity(namespace, rule) }`, or throw a `KernelError` with `profile-unknown`.
  - `names` is the apply order: for each listed profile, its `includes` first (depth first, in written order), then itself; a profile already applied is not applied again.
  - Always-on rules are a rule with no `profile` and a rule with `profile: 'core'`, in any namespace; they run whatever the list, so eventline's core rules run with or without `eventline:core`.
  - Any other rule is active when its profile is in `names`.
  - Includes are transitive: a profile included by an included profile is applied too, before the profile that includes it.
  - Severity starts at the rule's default; then, for each profile in `names`, `demote: 'info'` sets `info` on the rules made active by that profile's `includes`, transitively, except always-on rules, and then the profile's `severity` map applies; later entries win.

#### Conformance and the example

- **FR-015**: `require('@productline/kernel/conformance')` MUST export `conformance({ file, host?, requires?, samples })`, which loads the extension (or, with `host: true`, the host definition) exported by `file`, with `host` otherwise the module file of the host definition the extension requires, runs the five checks, and throws an `AssertionError` naming the check and the offending part on the first failure.
  - `requires` lists module files of the extensions the one under test requires; `samples` is `{ model, elements, inline, block, sidecar, overlays }`, where `inline` is a list of `{ element, kind, name, raw, line }`, `block` and `sidecar` are texts stating the same element facts as `inline`, and `overlays` holds the overlays of required namespaces.
  - Namespacing: every finding and entry the extension produces is in its own namespace, and no statement `kind` names another namespace.
  - Isolation: its rules read only `registry.readable(namespace)`; an attempt to read another overlay fails the check even if the rule catches the error.
  - Determinism: each carrier and the rules, run twice on fresh copies of the samples, give deep-equal results.
  - Carrier equivalence: the `elements` of the overlays built from `inline`, from `block` and from `sidecar` alone are deep-equal, and the `statements` from `block` and from `sidecar` are deep-equal once `source` is removed.
  - Purity: the extension's files load in a bare `vm` sandbox where only relative files and `@productline/kernel` resolve, and its parsers and rules run from that sandboxed copy; any other `require`, or any use of `process`, fails naming the module or `process`.
  The suite lives outside `index.js`, because it uses Node's `vm` and `assert`; the pure entry and the browser never load it.
- **FR-016**: `require('@productline/kernel/example')` MUST give a definition with namespace `example`, version `1.0.0` and `requires: { eventline: '^1.22' }`, so it loads against eventline 1.22.0 throughout development and against 1.23.0; under FR-008, `^1.22` rejects a pre-release host such as `1.23.0-rc.0`, so the example is used only with release hosts:
  - annotation `owner` on `command` and `view`: `@example.owner(team-a)` gives `{ team: 'team-a' }`, and a raw value that is not in the id form is reported;
  - block and sidecar syntax, one statement per line, `//` comments and blank lines skipped: `owner <reference> <team>` gives the element fact `owner` with `{ team }`, and `note <text>` gives the statement `{ kind: 'note', text }`;
  - rule `unowned-command` (tier `extension`, severity `info`, category `ownership`, no profile): a command in `model.commands` with no `owner` fact;
  - profile `strict`: `{ includes: ['eventline:eventmodeling'], severity: { 'example.unowned-command': 'warn', 'eventline.many-events': 'warn' } }`.
  The package's own tests MUST run the suite against it with a fixed host definition at version `1.22.0`, so the kernel's tests read nothing from eventline.

#### eventline

- **FR-017**: eventline's parser MUST read the id form with `require('@productline/kernel/id-form')` and keep its own messages; nothing else in eventline uses the kernel in this issue.
  `products/eventline/test/api.test.js` MUST allow exactly that one non-relative require from the pure entry and still fail on any other.
- **FR-018**: `products/eventline/scripts/build-site.js` MUST resolve `@productline/kernel/<subpath>` through the kernel's `exports` map in the workspace and bundle the modules `lib/index.js` reaches, and only those.
  `site/eventline.js` MUST contain no registry, overlay, profile, diagnostics, example or conformance code, and MUST stay within 60,000 bytes gzip.
  Measured on a prototype: the id form as its own module adds 34 bytes gzip (58,773 to 58,807), leaving about 1,193 bytes for #157 to #161; the owner accepted it.
- **FR-019**: `products/eventline/package.json` MUST list `@productline/kernel` as a runtime dependency at the kernel's exact version (0.0.0 in this issue).
  `.github/workflows/publish.yml` MUST refuse to publish `eventline-axi` when the kernel version it depends on is not on npm.
  The kernel's `package.json` MUST set `publishConfig.access` to `public`, since a scoped package publishes as restricted by default.
  `specs/constitution.md`'s Additional Constraints MUST name `@productline/kernel` beside `commander` as a PATCH amendment (1.0.1), with the motivation in the PR.
- **FR-020**: CONTRIBUTING.md MUST give the release order: the 1.23 release PR removes `private: true` from the kernel and sets its version to 0.1.0 and eventline's dependency to match; the owner publishes `@productline/kernel@0.1.0` once by hand with two-factor authentication (the `productline` npm organisation exists since 2026-12-16); `eventline-axi` publishes after it; right after that first publish, the owner adds `bytesbybrandon/eventline` with workflow `publish.yml` as a trusted publisher for `@productline/kernel` on npmjs.com, or tag-driven kernel releases fail at OIDC; later kernel releases use the per-package tag `@productline/kernel@<version>`.
- **FR-021**: The disclosure check MUST keep scanning `packages/kernel` as a package.
- **FR-022**: `products/eventline/docs/ARCHITECTURE.md` MUST describe the package, its parts and the contract (namespace, element kinds, element key, reference, overlay, view, tiers), and the package MUST have a README for its npm page; no new file goes in `docs/`, so the docs site page map is unchanged.
  Docs use one sentence per line and no em dashes.
- **FR-023**: `parse -f json`, findings, diagrams and the guarantee goldens MUST be unchanged for every model; the PR carries `node scripts/bench.js` before and after because `lib/parser.js` changes.

### Key Entities

- **Extension definition**: FR-006, frozen.
- **Host definition**: FR-007a; the only source of a reserved namespace.
- **Registry**: FR-007.
- **Element**: `{ kind, name, id?, context?, line }`, given by the host; its key is `<kind>:#<id>` or `<kind>:<name>`.
- **Entry**: an element fact `{ element, name, value, source }` or a statement `{ ..., source }`.
- **Overlay**: `{ namespace, elements, statements }`, plain data beside the model; fact sources sit beside it.
- **View**: `{ namespace, model, overlay(ns) }`.
- **Finding**: `{ severity, rule, namespace, tier, message, line?, endLine?, subject?, source? }`.
- **Profile**: `{ includes?, severity?, demote? }`, owned by a namespace and named `namespace:name`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Each load-time error, reference case, carrier case and profile rule in FR-005 to FR-014 has its own test in `packages/kernel/test/`.
- **SC-002**: The conformance suite passes on the example extension and fails, with the named reason, on one broken copy per check, in CI through the root `npm test`.
- **SC-003**: Every #154 test passes unchanged; `parse -f json`, `validate` under every profile and the board for every file in `examples/` are identical to main; no guarantee golden changes.
- **SC-004**: `npm test` passes; `site/eventline.js` is at most 60,000 bytes gzip and its size before and after is in the PR.
- **SC-005**: The release steps of FR-020 are documented; they are carried out at the 1.23 release, not in this PR, and are not checked by a test.

## Assumptions

- eventline's side of the contract (turning its model into the element list, loading extensions in `check`, carriers, `--extension`) is #157 to #160; this issue gives the kernel functions they call and tests them with hand-written element lists.
- The kernel's `elementKey` and reference resolution take the element list the host builds; merging of several blocks into one element (a command written twice in one context) is the host's job, as `lib/rules/ids.js` does it today.
- `eventline` and `kernel` are reserved in `defineExtension`; only the registry's `host` option can supply `eventline` (FR-007a), and `kernel` names the kernel's own findings.
- The finding fields the kernel adds (`namespace`, `tier`, `source`) are not added to eventline's findings here; #160 does that.
- The release note names the new package and says eventline behaves as before; the version is set at merge.

## Overlap with other open work

- #157 to #160 call `ref`, the overlay merge, the view, the finding shape, the source map and profile resolution; their signatures here are the ones those issues use.
- #161 runs the conformance suite on eventline's own rule sets and decides whether any registry code enters the browser bundle.
