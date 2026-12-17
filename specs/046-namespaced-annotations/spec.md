# Feature Specification: Namespaced annotations and a warning for unknown annotations

**Feature Directory**: `specs/046-namespaced-annotations`

**Created**: 2026-12-16

**Status**: Implemented

**Input**: User description: "Issue #157 (https://github.com/bytesbybrandon/eventline/issues/157): Namespaced annotations `@ns.name(...)`, and a warning for unknown annotations. An annotation name may carry a namespace (`@arch.op(rps=2000)`); eventline keeps its raw text in a `namespaced` field, hands it to a loaded extension's value parser through `@productline/kernel`, notes namespaces that are not loaded with `unchecked-namespace`, and warns on an un-namespaced annotation it does not know with `unknown-annotation` and the nearest known name."

## Reproduction on main (2026-12-16, eventline-axi 1.22.0)

- `parseAnnotations()` in `products/eventline/lib/parser.js` keeps any `@name`, `@name(...)` or `@name<...>`; nothing checks the name, so `@slcie("Checkout")` on a command parses and validates clean.
- `@arch.op(rps=2000)` on a command is a parse error today: the annotation name stops at `.`, and the parser fails with `Command "go" needs at least one --[guard]--> [events] or --[guard]--> reject CODE branch ...`; on a fact it fails with `Unexpected text in fact, found ".y"`.
- Annotations on a fact (`on [x @fresh<1s>]`) are read for `@fresh`, `@eventual`, `@strong` and `@optional`, and any other name there is dropped; annotations on an emission (`[x { id } @y]`) are kept in `annotations` on the emission.
- `@productline/kernel` (#156, merged in #170) provides `runCarrier`, which already reports an undeclared annotation name (`@arch.sl0 is not an annotation of arch; did you mean @arch.slo?`) and a wrong element kind, `ids.createIndex` with `keyOf` for an element a fact is written on, and `createRegistry`.
- `site/eventline.js` is 58,807 bytes gzip, 1,193 bytes under the 60,000-byte budget; `test/site.test.js` asserts the bundle holds none of the kernel's registry and carrier messages (`is not an annotation of` among them).
- The shipped examples use `@bergcache`, `@cache`, `@cost`, `@ops` and `@time`, which nothing in the language reference lists as eventline annotations except as free annotations that nothing checks.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Be told about a mistyped annotation (Priority: P1)

A modeler writes `@slcie("Checkout")` on a command and runs `validate`.
eventline warns `@slcie is not an eventline annotation; did you mean @slice?`, and `validate` still exits 0 because the warning is not an error.

**Why this priority**: an unchecked typo is the most common silent mistake a model carries, and this is the one change every user sees.

**Independent Test**: validate a model with `@slcie("x")` on a command and a model that uses every known annotation.

**Acceptance Scenarios**:

1. **Given** `@slcie("x")` on a command, **When** the model is checked, **Then** one `unknown-annotation` warning names `@slcie` and suggests `@slice`, on the command's line.
2. **Given** `@plannd` on a read model, **When** checked, **Then** the warning is `@plannd is not an eventline annotation; did you mean @planned?`.
3. **Given** an unknown name with no known name within edit distance 2 (`@p99(100ms)`), **When** checked, **Then** the warning is `@p99 is not an eventline annotation; if a tool reads it, give it a namespace, as in @<tool>.p99` and names no known annotation.
4. **Given** any annotation on the known list, on any element, **When** checked, **Then** no `unknown-annotation` is reported.
5. **Given** every file in `examples/` and every eventline snippet the docs site checks, **When** checked, **Then** none reports `unknown-annotation`.

---

### User Story 2 - Attach a tool's own facts to an element without colliding with eventline (Priority: P1)

A tool author writes `@arch.op(rps=2000, p99=100ms)` on a command.
eventline parses it, keeps it out of `annotations`, and records it in the command's `namespaced` list with its namespace, name, raw text and line, so the tool reads exactly what was written.

**Why this priority**: it is the carrier every extension (#156 to #161) uses for facts on one element.

**Independent Test**: parse a model with namespaced annotations on each element kind and compare `parse -f json`.

**Acceptance Scenarios**:

1. **Given** `@arch.op(rps=2000)` on a command, **When** parsed, **Then** the command has `namespaced: [{ namespace: 'arch', name: 'op', raw: 'rps=2000', line }]` and no `arch` key in `annotations`.
2. **Given** a bare `@arch.flag`, **When** parsed, **Then** its `raw` is `null`.
3. **Given** a value with `//` and block comments and extra spacing, **When** parsed, **Then** `raw` is the text between the parentheses exactly as written.
4. **Given** namespaced annotations on a command, read model, boundary, policy, event declaration, actor, service, context and worker, **When** parsed, **Then** each element has its own `namespaced` list in written order.
5. **Given** a model with no namespaced annotation, **When** `parse -f json` runs, **Then** the output is byte-identical to main.

---

### User Story 3 - Be stopped when a namespaced annotation is in the wrong place (Priority: P1)

A modeler writes `on [cart-opened @arch.y]`, `[item-added { id } @arch.y]` or `@eventline.slice("x")`.
Each is a parse error that says where the annotation goes, or that eventline's own annotations have no namespace.

**Why this priority**: overlays are keyed by element, so a fact on an event in a list has nowhere to go, and `eventline` is reserved.

**Independent Test**: parse each form and compare the message.

**Acceptance Scenarios**:

1. **Given** `@arch.op` on a fact or an emission, **When** parsed, **Then** the parse error is `@arch.op goes on the command, read model, policy or declaration, not on an event in a list` at that line.
2. **Given** `@eventline.slice(x)` anywhere, **When** parsed, **Then** the parse error is `eventline's own annotations have no namespace; write @slice`.
3. **Given** a namespace not in the id form (`@Arch.op`), **When** parsed, **Then** it is a parse error that names the id form.

---

### User Story 4 - Check a tool's annotations when its extension is loaded (Priority: P1)

A tool author passes their extension to `check(model, { extensions: [arch] })`.
A declared annotation reaches the extension's value parser; an undeclared one, or one on an element kind the extension does not allow, is an error with the kernel's message.

**Why this priority**: without it, a namespaced typo (`@arch.sl0`) is as silent as an un-namespaced one.

**Independent Test**: check a model against the kernel's example extension (`@example.owner`).

**Acceptance Scenarios**:

1. **Given** `@example.owner(team-a)` on a command and the example extension loaded, **When** checked, **Then** the extension's parser receives `team-a` and no finding is reported for it.
2. **Given** `@example.ownr(team-a)`, **When** checked, **Then** an error says `@example.ownr is not an annotation of example; did you mean @example.owner?`.
3. **Given** `@example.owner(team-a)` on a boundary, **When** checked, **Then** an error says it goes on a command or a read model, not on a boundary.
4. **Given** `@example.owner(Team A)`, **When** checked, **Then** the extension's own report is an error at the annotation's line.
5. **Given** two commands named `save` in two contexts with no id, one carrying `@example.owner(team-a)`, **When** checked, **Then** the kernel's ambiguous-reference error asks for an id.
6. **Given** one command `save` written by two actors in one context (two blocks, one command), one block carrying `@example.owner(team-a)`, **When** checked, **Then** the annotation reaches the parser with the key `command:save` and no ambiguity is reported.
7. **Given** `policy NotifyBuyer = order-placed` and `policy NotifySeller = order-placed`, one carrying `@example.owner(team-a)`, **When** checked, **Then** each policy is its own element keyed by its name (`policy:NotifyBuyer`), and no ambiguity is reported.
8. **Given** the same model checked under `workshop`, **When** an extension or kernel error is reported, **Then** it stays an error.

---

### User Story 5 - See which namespaces nobody checked (Priority: P2)

A modeler opens a model with `@arch.*` annotations in the playground, which loads no extension.
`validate` reports one note per namespace, `not checked: arch (3 annotations); load the arch extension to check them`, on the first annotation's line.

**Why this priority**: it tells a reader the tool's facts were kept but not verified, without one line of noise per annotation.

**Independent Test**: check a model with annotations in two namespaces, with and without one of them loaded.

**Acceptance Scenarios**:

1. **Given** three `@arch.*` annotations and no extensions, **When** checked, **Then** exactly one `unchecked-namespace` info names `arch` and the count 3, at the first one's line.
2. **Given** `@arch.*` and `@example.*` with only the example extension loaded, **When** checked, **Then** only `arch` is reported as not checked.

---

### Edge Cases

- A namespaced annotation whose value holds `)` inside a string or a comment: `raw` keeps it and the annotation still ends at the matching `)`.
- An unclosed `(` after `@arch.op`: `Unclosed "("` at the opening line, as for any annotation.
- `@arch.op<...>`: the `<...>` form is an eventline form (`@fresh<10s>`); written with a namespace it is a parse error that asks for parentheses.
- The same namespaced annotation written twice on one element: both entries are kept in written order; whether a repeat is allowed is the extension's call.
- A command written in several blocks (by several actors): each block's `namespaced` list stays on its own block, and the extension sees one element key for all of them.
- A known annotation used where eventline does not read it (`@fresh` on a command): not reported by `unknown-annotation`, which checks names, not positions.
- An unknown name on an element that eventline takes out of `annotations` (`@id`, `@append`, ...) cannot occur, since those names are known.
- `@cache` and `@bergcache` stay known: `lib/diagram/system.js` draws any read-model annotation whose name contains `cache`.
- Unknown annotations on an emission or a fact are not reported (Q3): emissions keep their annotations unchecked, and a fact's unknown annotations stay dropped, as today.

## Clarifications

### Session 2026-12-16

Measured on a throwaway prototype of the bundle-reachable parts (parser branch, known list, the two rules with a nearest-match, two catalogue entries): `site/eventline.js` went from 58,807 to 59,833 bytes gzip (+1,026: parser 256, known list 166, rules with nearest-match 398, catalogue entries 206), leaving about 167 bytes.
Bundling the kernel's registry and carrier as well measured about 64,231 bytes gzip (a rough upper bound), so that code cannot enter the bundle.
With the prototype, no file in `examples/`, `test/fixtures/` or any docs snippet reported `unknown-annotation`, and only the rules reference and the stale bundle tests failed.

- Q1: How does `check(model, { extensions })` run the kernel's registry and carrier while `site/eventline.js` stays free of them (`test/site.test.js` forbids their messages, `test/api.test.js` allows only `@productline/kernel/id-form` from the pure entry)? → A: `check(model, { extensions })` exactly as the issue writes it; the extension step lives in one module that requires `@productline/kernel`; `scripts/build-site.js` swaps that module for a stub that throws when extensions are given in the browser; `test/api.test.js` allows the kernel's main entry from that one module only, and `test/site.test.js` keeps its ban on the kernel's messages.
- Q2: Which `rule` and namespace do the kernel's and an extension's findings carry in `check` output before #160? → A: The kernel's own rule ids (`annotation-unknown`, `annotation-kind`, `reference-ambiguous`, and an extension's `parse`) with a `namespace` field (`kernel` or the extension's) on these findings only; they skip the catalogue and carry no docs link; #160 generalises the field.
- Q3: Does `unknown-annotation` also cover annotations on emissions and facts? → A: No, elements only, as the issue's problem statement says.
- Q4: Where does the nearest-match suggestion come from in the browser bundle (the kernel's `nearest` is in `lib/words.js`, which its `exports` map does not expose)? → A: `distance` and `nearest` move to their own kernel file, which `lib/words.js` re-exports, exposed as the subpath `@productline/kernel/nearest`; `test/api.test.js` allows that subpath from the pure entry.
- Budget: the owner raises the browser bundle budget from 60,000 to 64,000 bytes gzip in this PR, in `test/site.test.js` and the bundle row of `PERFORMANCE-STANDARDS.md`, recording 58,807 before, the measured after, and the reason: room for 1.23's #158, #160 and #161.

## Requirements *(mandatory)*

### Functional Requirements

#### Syntax and parse output

- **FR-001**: An annotation name MAY be `@<namespace>.<name>`, optionally followed by `( ... )`, where the namespace is in the kernel's id form (`[a-z][a-z0-9-]*`, at most 64 characters) and the name is in eventline's name form.
- **FR-002**: A namespaced annotation MUST be accepted wherever an element takes annotations: commands, read models, boundaries, policies (all trigger forms, including `from [...]`), event declarations, actors, services, contexts and workers.
- **FR-003**: A namespaced annotation MUST NOT be put in `annotations`; an element with at least one gets `namespaced: [{ namespace, name, raw, line }]` in written order, and an element with none has no `namespaced` key.
  `line` is the line of the annotation's `@`.
  In `parse -f json` the list appears on the element's own entry: `commands[]`, `views[]`, `boundaries[]`, `policies[]`, `actors[]`, `services[]`, `contexts[]` and `workers[]`, and for an event declaration on `events[].declared.namespaced`, as #154 placed `events[].declared.id`.
  A command written in several blocks keeps one list per block, on that block's entry.
- **FR-004**: `raw` MUST be the original text between the parentheses, comments and spacing kept, or `null` for a bare annotation; it is plain data and appears in JSON output.
  The value only has to balance brackets and quotes the way `balanced()` reads them, and is never split into `key=value` pairs.
Every parse error below is a `ParseError`, whose message ends in ` (line N)` as every parse error does today.
- **FR-005**: A namespaced annotation on a fact or an emission MUST be the parse error `@<ns>.<name> goes on the command, read model, policy or declaration, not on an event in a list`.
  For an emission the line is the line of the annotation's `@`; for a fact it is the line the parser gives any other error in that fact today.
- **FR-006**: `@eventline.<name>` MUST be the parse error `eventline's own annotations have no namespace; write @<name>` in every position, including facts and emissions, at the line of its `@`.
- **FR-007**: At the line of the annotation's `@`:
  - a namespace not in the id form (`@Arch.op`) MUST be the parse error `"<ns>" is not a namespace; use lowercase letters, digits and -, starting with a letter, at most 64 characters`;
  - a namespaced annotation followed by `<` (`@arch.op<1s>`) MUST be the parse error `Write @<ns>.<name>(...) with parentheses; the <...> form is eventline's own`;
  - a `.` not followed directly by a name (`@arch.`, `@arch. op`) MUST be the parse error `Expected an annotation name after the namespace`, with the scanner's usual `, found ...` ending.
  The checks run in that order, and the namespace form is checked before the reserved name, so `@Eventline.x` reports the namespace form.
- **FR-008**: `parse -f json` MUST be unchanged for every model without namespaced annotations, and every guarantee golden MUST stay unchanged.

#### The known list

- **FR-009**: eventline MUST keep one exported, frozen list of the annotation names it knows, in `lib/keywords.js` beside the keyword list, exported from the pure entry as `ANNOTATIONS`.
  It MUST hold every annotation the library reads, every annotation the language reference documents, and the free annotations the docs describe: today `accept`, `append`, `awaits`, `bergcache`, `cache`, `confidence`, `conflict`, `correlate`, `cost`, `dedupe`, `description`, `eventual`, `fresh`, `hotspot`, `id`, `leader`, `link`, `note`, `ops`, `optional`, `partition`, `planned`, `position`, `projection`, `query`, `replication`, `returns`, `slice`, `slo`, `source`, `split`, `state`, `story`, `strong`, `tags`, `time`, `trigger` and `update`; the implementation confirms the list against the code and the docs.
- **FR-010**: A test MUST fail when the library reads an annotation name that is not on the list: it scans `lib/` for the ways the code reads an annotation (`ann.x`, `annotations.x`, `'x' in ann`, `takeOnce(ann, 'x', ...)`) and checks each name against the list.

#### Checks

- **FR-011**: A new catalogue rule `unknown-annotation` (profile `core`, severity `warn`) MUST report each un-namespaced annotation name on an element that is not on the known list, once per name per element, at the element's line: `@<name> is not an eventline annotation; did you mean @<known>?` when a known name is within edit distance 2, else `@<name> is not an eventline annotation; if a tool reads it, give it a namespace, as in @<tool>.<name>`.
  The suggestion uses the kernel's `nearest` through `@productline/kernel/nearest` (Q4): the candidates are `ANNOTATIONS` in list order (alphabetical), the closest within Levenshtein distance 2 wins, and a tie goes to the earlier candidate in that order.
- **FR-012**: A new catalogue rule `unchecked-namespace` (profile `core`, severity `info`) MUST report each namespace that has namespaced annotations and no loaded extension, once, at the line of its first annotation in written order: `not checked: <ns> (<n> annotation[s]); load the <ns> extension to check them`.
- **FR-013**: `check(model, { extensions })` MUST accept a list of extension definitions (`defineExtension` results) and, for each namespaced annotation whose namespace is loaded, call the kernel's `runCarrier(registry, ns, 'annotation', { name, raw, element, kind }, { model, index, line })` with the element key from `ids.createIndex(...).keyOf(element)`, adding the kernel's and the extension's findings as errors.
  The extension step lives in one module that requires `@productline/kernel`; the site bundle replaces it with a stub that throws `Extensions are not loaded in the browser` when `extensions` is given (Q1).
  These findings keep the kernel's `rule` (`annotation-unknown`, `annotation-kind`, `reference-ambiguous`, or the extension's `parse`), gain `namespace` (`kernel` or the extension's), skip the catalogue and carry no docs link (Q2).
- **FR-013a**: A kernel or extension finding MUST map to eventline's finding shape as `{ severity, rule, namespace, tier, message, line, endLine, subject }`: `severity`, `rule`, `namespace`, `tier` and `message` as the kernel gives them, `line` from `source.line`, and `endLine` and `subject` found from the statement list as `enrich()` finds them.
  `source` is dropped, since a single text has no file (#159 adds `source` to every finding); `category`, `profile`, `slice` and `docs` are absent.
  These findings MUST bypass `enrich()`, the `workshop` demotion to info and `@accept`: they keep their severity under every profile, and an invariant stays an error.
- **FR-014**: The registry MUST be built as `createRegistry(extensions, { host })` with eventline's host definition, so an extension's `requires: { eventline: ... }` and its profiles' references to `eventline:` profiles and rules are checked; a load-time error (missing requirement, version out of range, a namespace claimed twice, a profile naming an unknown eventline rule or profile) MUST throw the kernel's `KernelError` from `check`, not become a finding.
- **FR-014a**: The host definition MUST be the minimal one the registry accepts, built once from `lib/rules/catalogue.js`:
  - `namespace: 'eventline'`, `version` from eventline's `package.json`;
  - `rules`: every catalogue rule's `id`, `severity`, `category`, `title`, `why`, `fix` and `profile`, with `tier: 'core'` for a rule whose profile is `core` and `tier: 'extension'` otherwise, and no `check`;
  - `profiles`: `core: {}`, `workshop: { includes: ['eventline:eventmodeling'] }`, `eventmodeling: {}` and `slicerm: { includes: ['eventline:eventmodeling'] }`.
  The host is used only to load and validate extensions in this issue; eventline's rules keep running as today, and #160 extends the host (final tiers, profile severities, `check` functions) without changing this boundary.
  The kernel's example extension (`requires: { eventline: '^1.22' }`, profile `example:strict` including `eventline:eventmodeling` and setting `eventline.many-events`) MUST load against it.
- **FR-014b**: The element list given to `ids.createIndex` MUST hold one element per element of the model, identified as #154's FR-010 identifies it (`lib/rules/ids.js`): a command, boundary or read model by name and context; an actor or service by name without regard to case; a policy per statement; a context by name; an event by its declaration; a worker by name.
  Each element is `{ kind, name, id?, context?, line }` with the kernel kind (`command`, `view`, `boundary`, `policy`, `event`, `actor`, `service`, `context`, `worker`), the first block's name and line in source order, the first id any block writes; a policy is named `p.name` when written (`policy Name = ...`), else `Model.policyLabel(p)`: the choice `Model.policyName` and #154's `policyWho` make, without their `policy ` prefix or quotes, so the key is `policy:NotifyBuyer`.
  A namespaced annotation on any block of an element is checked against that element's key.
- **FR-015**: An element with a namespaced annotation for a loaded namespace whose key is ambiguous (same kind and name, no id) MUST get the kernel's ambiguous-reference error, and its annotation MUST NOT reach the parser.
- **FR-016**: Without `extensions`, `check` MUST behave as today except for the two new rules.

#### Browser bundle, docs and verification

- **FR-017**: The browser bundle budget MUST rise from 60,000 to 64,000 bytes gzip in `test/site.test.js` and in the bundle row of `PERFORMANCE-STANDARDS.md`, which records 58,807 before, the measured size after, and the reason: room for 1.23's #158, #160 and #161.
  `site/eventline.js` MUST stay within the budget, MUST still contain none of the kernel's registry or carrier messages, and loading extensions MUST add nothing to it beyond the stub.
- **FR-017a**: `@productline/kernel` MUST expose `distance` and `nearest` from their own file as the subpath `@productline/kernel/nearest`, with `lib/words.js` re-exporting them so the kernel's existing exports are unchanged; `packages/kernel/test/exports.test.js`, which pins the `exports` map, MUST add `./nearest`, and the kernel's purity test covers the new file.
- **FR-018**: `docs/LANGUAGE.md` MUST document namespaced annotations (form, positions, `namespaced` output, the errors) and the known list; `docs/RULES.md` MUST be regenerated with `node scripts/build-rules-doc.js` so it documents the two new rules; the playground highlighter and editor completion MUST accept `@ns.name`.
- **FR-019**: The PR MUST carry `node scripts/bench.js` before and after, since `parseAnnotations()` and `check()` are P0.

### Key Entities

- **Namespaced annotation**: `{ namespace, name, raw, line }` on an element's `namespaced` list.
- **Known list**: `ANNOTATIONS`, the frozen list of annotation names eventline knows.
- **Element** (for the kernel): `{ kind, name, id?, context?, line }`, one per element of the model, kinds as in the kernel's `ids.KINDS`, a policy named `p.name` when written, else `Model.policyLabel(p)` (FR-014b).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Each acceptance scenario above has a test, and each parse error message is asserted verbatim.
- **SC-002**: No file in `examples/` and no checked docs snippet reports `unknown-annotation`.
- **SC-003**: `parse -f json` for every file in `examples/` is identical to main, and no guarantee golden changes.
- **SC-004**: `npm test` passes; `site/eventline.js` is at most 64,000 bytes gzip, its size before and after in the PR.
- **SC-005**: The bench tables before and after are in the PR and show no P0 function over its budget because of this change.

## Assumptions

- `check` returns findings only; it does not return overlays.
  The parsed values an extension produces are kept by the kernel's overlay functions, and `folder.load(target, { extensions })` (#159) is where overlays are returned.
- Extension rules (`rules` in a definition) and profiles do not run in this issue; #160 runs them.
- The CLI's `--extension` option is #159; this issue delivers the API only.
- `unknown-annotation` checks names, not positions: a known annotation on an element that does not read it is not reported.
- eventline's own findings keep today's fields; `namespace`, `tier` and `source` arrive on every finding with #160.

## Overlap with other open work

- #158 (extension blocks) and #159 (sidecars, `--extension`, `load()` overlays) count toward `unchecked-namespace` and reuse the host registry this issue builds.
- #160 gives findings a namespace and tier and may rename the rule field these findings use.
- #161 decides whether any registry code enters the browser bundle.
