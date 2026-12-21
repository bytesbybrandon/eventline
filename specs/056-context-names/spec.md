# Feature Specification: Scope names to their context

**Feature Directory**: `specs/056-context-names`

**Created**: 2026-12-20

**Status**: Approved

**Input**: User description: "Issue #51 (https://github.com/bytesbybrandon/eventline/issues/51): contexts are bounded contexts, each with its own language, so the same word can name different things in two contexts. eventline treats every name as global, and a repeated name is silently lost. Names are scoped to the context that defines them: read models, commands, named policies and boundaries are scoped; events and the system block stay model-wide. A bare reference resolves in its own context, then outside any context; another context's element is written with its context, such as `Management.ShortUrls`. A box keeps its bare id when the name is unique in the model, and gets a qualified id when two contexts define the name."

What main does today, measured on the issue's ShortUrls model:

- `parse` keeps both `ShortUrls` read models with no finding.
- The event model board draws one box, `view:ShortUrls`, from the first definition (Management's), and wires Navigation's `navigateTo` to it; Navigation's `ShortUrls(key)` is never drawn.
- `deps <file> ShortUrls` reports one entity that mixes both definitions.
- A read model written twice in one context with different parameters or sources is drawn from its first block only, so the second block's sources are lost the same way.
- `Context.Name` is a parse error at every reference position (`from [...]`, `in`, a policy's command, `@awaits`, a flow step).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The same name in two contexts is two elements (Priority: P1)

A modeler writes `readmodel ShortUrls` in Management and again in Navigation, and every tool treats them as two read models.

**Why this priority**: this is the bug: today one definition disappears without a word.

**Independent Test**: Parse, validate and draw the issue's ShortUrls model; run `deps` on each read model.

**Acceptance Scenarios**:

1. **Given** the ShortUrls model, **When** the event model board is drawn, **Then** it has two read model boxes, `view:Management.ShortUrls` and `view:Navigation.ShortUrls`, each labelled with its context, and `navigateTo` reads `view:Navigation.ShortUrls`.
2. **Given** the same model, **When** `deps <file> Navigation.ShortUrls` runs, **Then** it reports only Navigation's read model, its events and `navigateTo`.
3. **Given** the same model, **When** `deps <file> ShortUrls` runs, **Then** it exits with an error that lists `Management.ShortUrls` and `Navigation.ShortUrls`.
4. **Given** a model where every name is defined once, **When** it is parsed and drawn, **Then** every box id, label, share link and `@link` target is the same as on main.

### User Story 2 - Reach another context's element by its qualified name (Priority: P1)

A modeler in one context reads a read model, runs a command or uses a boundary that another context defines, and writes `Context.Name` to say which one.

**Why this priority**: without the qualified form, a name defined in two contexts can only be reached from inside each of them.

**Independent Test**: Write `from [Management.ShortUrls(userId)]` in Navigation; check the board wiring, `deps` and `validate`.

**Acceptance Scenarios**:

1. **Given** Navigation's command reads `from [Management.ShortUrls(userId)]`, **When** the board is drawn, **Then** the command reads `view:Management.ShortUrls`.
2. **Given** a reference to `Billing.Nothing` where Billing defines no `Nothing`, **When** `validate` runs, **Then** it reports the reference the way an unknown bare name is reported today (for a read model, `from-facts`).
3. **Given** a qualified reference to a context the model does not have, **When** `validate` runs, **Then** it reports the unknown context by name.

### User Story 3 - A name that cannot be resolved is reported, never guessed (Priority: P1)

**Why this priority**: the silent pick of one definition is the reported failure.

**Independent Test**: Validate references that match several definitions, and references that match only in another context.

**Acceptance Scenarios**:

1. **Given** a command outside both contexts reads `from [ShortUrls]`, and Management and Navigation each define `ShortUrls`, **When** `validate` runs, **Then** it reports an error at the command's line that lists `Management.ShortUrls` and `Navigation.ShortUrls`.
2. **Given** Billing's policy reads `from [OrdersToCharge]` and only Shop defines `OrdersToCharge`, **When** `validate` runs, **Then** the reference resolves to Shop's `OrdersToCharge` with no core finding, as on main (Clarification Q2); under the `eventmodeling` rule set, and so under `workshop` and `slicerm`, which include it, the cross-context read gets the FR-013 hint; never under `core`.
3. **Given** a flow step `checkout` and only Shop defines `checkout`, **When** `validate` runs, **Then** the step resolves to `Shop.checkout` with no finding, as on main (Clarification Q3).

### User Story 4 - One rule for names, flows included (Priority: P2)

A flow step uses the same resolution and the same `Context.Name` form as every other reference, so the `flow-step` ambiguity from #34 becomes this feature's ambiguity.

**Independent Test**: A flow with step `Shop.checkout` where Shop and Admin both define `checkout`.

**Acceptance Scenarios**:

1. **Given** Shop and Admin each define `checkout`, **When** a flow names `checkout`, **Then** `flow-step` reports it as ambiguous and the message lists `Shop.checkout` and `Admin.checkout`.
2. **Given** the same model, **When** the flow names `Shop.checkout`, **Then** the step resolves, the flow diagram labels it `command · Shop`, and the board highlight lights `cmd:Shop.checkout`.

### Edge Cases

- A command and a read model share a name in one context: `Context.Name` cannot tell them apart, so a flow step naming it stays ambiguous, as on main; the message says to rename one.
- A name defined at the top level and in a context: the top-level element keeps the bare id (`view:Orders`) and the context's element gets the qualified one (`view:Shop.Orders`), because the top level has no context to qualify with.
- A folder model: each file is parsed alone before the files are joined (`lib/folder.js`), so a reference to another file's element cannot resolve while its file is parsed alone. Every unresolved, ambiguous or cross-context reference is therefore a `validate` finding, not a parse error; only a definition repeated in one context (Q1) can be a parse error, and only once the files are joined.
- A command written in several blocks, by one actor or several, in one context stays one command, as `docs/LANGUAGE.md` documents today.
- `@append(Name)` names the command's own boundary by its bare name, whatever form the command's `in` uses: `in Shop.Cart(id) @append(Cart)` selects Shop's `Cart`, and `@append(Shop.Cart)` selects it too. Two `Cart` boundaries in different scopes never share events, because the boundary's events are keyed by the resolved boundary (FR-009).
- A step scenario's `when cmd(...)` names the command it sits under, so it compares the bare name and is unaffected.
- A context named like an element, such as context `Orders` and read model `Orders`: `Orders.Orders` is legal and unambiguous.
- A `.` in a box id, such as `view:Shop.Orders`, needs no escaping anywhere, checked by reading the code on main: Mermaid and DOT name nodes `n0`, `n1`, ... (`lib/diagram/export.js`); a derived link's fragment is `encodeURIComponent(node)`, which keeps `.` (`lib/diagram/index.js`); the SVG writes the id escaped into `id` and `data-id` attributes; the playground finds boxes by `dataset.id` through a Map and an array `find`, never a CSS selector, and reads `&n=` as any text (`site/playground.js`); `@link(node="...")` is a quoted string compared with the diagram's ids. FR-016 pins each with a test.

## Clarifications

### Session 2026-12-20

- Q: The issue makes two definitions of one name in one context a parse error, but main treats repeated command, read model and boundary blocks in one scope as one element. Which kinds get the error? → A: Commands keep multi-block. A read model or a boundary written twice in one scope is a parse error naming the first line. Two named policies with one name in one scope stay a parse error, now per scope.
- Q: A bare reference with no match in its own context or at the top level, and exactly one match in another context, such as Billing's `from [OrdersToCharge]` reading Shop's? → A: It resolves to that one match with no core finding. Only an ambiguous reference needs the qualified name.
- Q: How do flow steps, which sit at the top level, resolve? → A: As top-level references: the top level first, then a unique element in any context; `Context.Name` disambiguates. A command and a read model with one name in one scope stay ambiguous.
- Q: Does `parse -f json` change? → A: No. Definitions keep their bare `name` and their `context`, and references keep the text as written.
- Q: Where do the named-policy name clashes from #33 apply? → A: A policy against a command or read model, in the same scope only; a policy against an event, model-wide.
- Q: A boundary declared twice in one scope with different keys (multi-arity), which `boundary-arity` accepts on main? → A: Removed: one declaration per boundary per scope; any second declaration, whatever its keys, is the repeat parse error.
- Q: Does reading another context's read model get a hint (the issue's open question)? → A: Yes: an `info` rule in the `eventmodeling` rule set, and so in `workshop` and `slicerm`, which include it; never in `core`.

## Requirements *(mandatory)*

### Functional Requirements

#### Scope

- **FR-001**: Read models, commands, named policies and boundaries MUST be scoped: an element's scope is the context it is written in, or the top level.
  Events, the `system` block, actors, services, workers, contexts and flows MUST stay model-wide, as today.
- **FR-002**: An element is identified by its kind, its scope and its name.
  Blocks of one command in one scope stay one command (`docs/LANGUAGE.md`, "Strings, comments and repeated blocks").
  A read model or boundary written twice in one scope MUST be a parse error at the second definition's line, with exactly these texts:
  - `read model ShortUrls is defined twice in Navigation (first on line 12); a read model is defined once in its context`;
  - `boundary Slice is defined twice at the top level (first on line 3); a boundary is defined once outside any context`.
  Two named policies with one name in one scope MUST stay a parse error at the second policy's line: `policy Notify is named twice in Billing (first on line 8); a policy name is unique in its context`, or `... at the top level (first on line 8); a policy name is unique outside any context`.
  A boundary is declared once per scope, whatever its keys: `boundary Order(a)` followed by `boundary Order(a, b)` in one scope is the same parse error, so multi-arity boundaries are removed (owner decision, 2026-12-20).
  The parse error MUST carry the first definition's line as well as its own.
  In a folder model the check runs on the joined model, so a repeat across two files is reported too; `lib/folder.js` MUST then map both lines through its existing `locate()` and name the file and line of each, such as `billing.dsl: read model ShortUrls is defined twice in Navigation (first in orders.dsl on line 4); a read model is defined once in its context (line 9)`, never a line number of the joined text.
  `lib/commands/format.js` re-maps a joined-model parse error with its own `locate()`; it MUST pass an error `lib/folder.js` already mapped through unchanged, and a format test MUST pin a repeat across two files of a folder.
  A repeat inside one file of a folder is already reported, with that file's own lines, by the per-file parse `lib/folder.js` runs first.

#### Qualified names

- **FR-003**: `Context.Name` MUST be accepted wherever a read model, command, boundary or named policy is referenced: a command's or policy's `from [...]` fact, a command's `in Boundary(args)`, a policy rule's `-> worker -> command(...)`, `@awaits(...)`, `@append(...)` (for the boundary), a flow step (command, read model or named policy), and the `deps` entity (FR-017).
  The context part is a context name and the name part follows the element's own name rule; no spaces around the `.`.
  Definitions stay bare: `readmodel Shop.Orders` is a parse error.
- **FR-004**: `parse -f json` MUST keep every `name` as written, so a definition's `name` stays bare, with its `context` as today, and a qualified reference keeps its `Context.Name` text.
  The JSON MUST NOT change for any model, except flow steps that were unresolved on main only because a name was defined both at the top level and in a context, and now resolve to the top-level element (Q3): their `kind` and `context` are filled in. That change is listed in the PR as a changed output.
- **FR-004a**: The resolved target of a reference MUST be stored on the reference object itself, never on the element: each `from [...]` fact of a command or policy, a policy rule's `command`, a command's `boundary` and each flow step. (`on [...]` facts name events, which stay model-wide, so they get none.)
  `view.awaits` holds plain strings, so the targets of `@awaits` go in a parallel non-enumerable array on the read model, one entry per name in the same order.
  It uses the descriptor `lib/flows.js` already uses for `matches` (`configurable: true, writable: true`, not enumerable), so JSON and spread copies of the referrer leave it out of the JSON and keep it on the shared reference object.
  Tests MUST read it through the kernel's read-only view (`packages/kernel/lib/readonly.js`, as extensions see the model) and through the spread copy `{ ...pol, from: [pol.from[k]] }` in `lib/diagram/board.js` (`needsImpliedReadModel` on that copy must find the same read model).

#### Resolution

- **FR-005**: A bare reference MUST resolve to the element of the right kind in the referrer's own scope; failing that, to one at the top level.
  A flow step's own scope is the top level.
- **FR-006**: When the nearest scopes hold no match, the outcome depends on how many other contexts define the name:
  - none: the reference is unknown, and the existing check for that kind reports it (`from-facts`, `unknown-boundary`, `unknown-await`, `flow-step`), as today;
  - one: the reference resolves to it, with no core finding (FR-013 adds a profile hint for read models);
  - several: the reference is ambiguous, an error that lists each match as `Context.Name`.
- **FR-007**: A qualified reference MUST resolve only to the element in the named context; a context the model lacks, or a name that context does not define, is reported as unknown.
- **FR-008**: An unknown reference MUST keep today's behavior wherever main has one: a read model that is not declared is still drawn as a "not declared" box, keyed by the name as written.
  An ambiguous reference MUST draw no arrow and no "not declared" box: the board does not guess, and the finding explains.
- **FR-009**: Resolution MUST run once per parse, as its own function with its own performance budget block, called from `Model.finalize`, so `finalize`'s complexity does not grow.
  Every consumer MUST read its result instead of matching names itself: the event index, the rules, `deps`, the board, the system diagrams (context, containers, dataflow, deployment), `lib/flows.js`, `lib/diagram/links.js` (including `firstCommand`, `firstView` and the `endsWith(':view:...')` and `:shard:` matches) and `Model.needsImpliedReadModel`.
  Every boundary-keyed index MUST key by the resolved boundary, not its name: `Model.boundaryEvents` and `appendSelect` (`lib/model.js`), the `@append` name list `appendNames` (`lib/rules/core.js`), `splitIssues`'s boundary scope (`lib/rules/core.js`) and `boundaryIndex` (`lib/diagram/system.js`).

#### Findings

- **FR-010**: Two new core rules MUST be added to `lib/rules/catalogue.js`, each with an example, and `docs/RULES.md` regenerated with `node scripts/build-rules-doc.js`.
  Both report at the line of the element that writes the reference (the command's, policy's or read model's line).
  The referrer is named as existing findings name it: `Command "<actor> -> <name>"`, `Policy <policyWho>` (the `policyWho` naming in `lib/rules/ids.js`: its name, its read models, or `on "<event or timer>"`), `Read model "<name>"`; the verb by position: `reads read model` (`from`), `is in boundary` (`in`), `runs command` (a policy rule), `awaits command` (`@awaits`), `appends to boundary` (`@append`).

  | Rule | Profile | Severity | Category | Message |
  |---|---|---|---|---|
  | `ambiguous-name` | core | error | references | `Command "ShortUrlUser -> navigateTo" reads read model "ShortUrls", which Management and Navigation define; write "Management.ShortUrls" or "Navigation.ShortUrls"` (contexts in model order, joined with `, ` and a final ` and `; alternatives joined with `, ` and a final ` or `) |
  | `unknown-context` | core | error | references | `Command "ShortUrlUser -> navigateTo" reads read model "Mgmt.ShortUrls", but the model has no context "Mgmt"` |

  A qualified reference to a context that exists but does not define the name is reported by the existing check for that kind (FR-006), with the name as written.
- **FR-011**: A flow step MUST use the same resolution, and every problem with a step, ambiguous, unknown or with an unknown qualifier, is reported by `flow-step` only, never also by `ambiguous-name` or `unknown-context`: one finding per reference.
  Its ambiguity message lists matches as `<kind> <Context.Name>`, or `<kind> <name> at the top level`, in model order, such as `flow PlaceOrder: step checkout is ambiguous: command Shop.checkout, command Admin.checkout; write the step with its context`; a command and a read model with one name in one scope keep main's message, which says to rename one.
  An unknown qualifier reads `flow PlaceOrder: step Shp.checkout names context Shp, which the model does not have`.
- **FR-012**: The named-policy checks from #33 MUST apply within a scope: two named policies with one name in one scope, and a named policy with the name of a command or read model in its scope, stay parse errors; the clash with an event name stays model-wide because events are.
- **FR-013**: A new rule `cross-context-read` (profile `eventmodeling`, severity `info`, category `references`) MUST report each `from [...]` fact of a command or policy written in a context that resolves to a read model in a different context, bare or qualified, added to the catalogue with an example.
  It lives in the `eventmodeling` profile, so it also shows under `workshop` and `slicerm`, which include `eventmodeling` (`PROFILE_DEFS` in `lib/rules/catalogue.js`), and never under `core`.
  A read model at the top level, or a reader at the top level, is not reported.
  Message, at the reader's line: `Command "ShortUrlUser -> navigateTo" in Navigation reads read model "ShortUrls" of Management; contexts usually share published events, not read models`; a policy reads `Policy ChargeOrders in Billing reads ...`.
  Names in the new messages are quoted, as the existing core reference messages quote them; `flow-step` keeps its own unquoted style.

#### Ids and labels

- **FR-014**: A scoped element's box name MUST be its bare name when no other scope defines that kind and name, and `Context.Name` otherwise; the top-level element of a repeated name keeps the bare name.
  It applies to every box id built from an element name: `cmd:`, `view:`, `policy:`, `bnd:`, `actor:<command>`, the deployment ids ending in `:view:<name>` and `:shard:<boundary>`, and the board ids the flow highlight returns.
  A box name is bare while the name is unique and becomes qualified when a second scope adds the same kind and name, so adding the second definition renames the existing box too: a share link (`&n=`) or `@link(node=...)` to the old bare id then misses, and `link-target` reports the `@link`. This is intended; the owner is the only user, so there is no alias for the old id.
- **FR-015**: A box whose name is qualified MUST show the qualified name as its label, such as `Navigation.ShortUrls(key)`.
  This holds on the board and in the system diagrams (context, containers, dataflow, deployment), which label commands and read models from the same box name.
- **FR-016**: `@link(node=...)`, share links (`&n=`) and the derived links between diagrams MUST address boxes by the FR-014 ids, so every link in a model without a repeated name is unchanged.
  Tests MUST pin a qualified id through a Mermaid and a DOT export, a derived link href, an `@link(node="view:Shop.Orders")` target that `link-target` accepts, and the playground's `&n=` lookup.

#### CLI

- **FR-017**: `deps <file> <entity>` MUST accept `Context.Name` for a read model, command, boundary or named policy; a bare name defined in several scopes is an error listing each as `Context.Name`; a bare name defined once works as today.
  Its `dependsOn` and `dependedBy` labels name an element bare when its name is defined in one scope and qualified otherwise, such as `command:Navigation.navigateTo`, matching the box ids (FR-014).
- **FR-018**: The listings have no `context` column on main, so two read models named `ShortUrls` print as two identical-looking rows.
  `commands`, `readmodels`, `boundaries`, `policies`, `triggers` and `scenarios` MUST print an element's box name (FR-014) in their name column, and `commands` its `reads` by the target's box name, so a repeated name shows as `Navigation.ShortUrls`; a model with unique names prints exactly as on main.
  The JSON format of the listings keeps the bare `name` (FR-004).

#### Docs, size and speed

- **FR-019**: `docs/LANGUAGE.md` MUST describe scoped names and `Context.Name` in section 9 under Contexts, update the named-policy, flow, stable-id and repeated-block paragraphs that say "unique across the model", and rewrite the stable-ids line "A boundary or read model written more than once under one name in one context, or outside any context, is one element" (line 1075) to say it is a parse error.
  `EVENTLINE-AXI.md` MUST describe `deps` with a qualified name; one sentence per line, no em dashes.
- **FR-019b**: `boundary-arity` MUST compare a binding with the one declaration of the resolved boundary: its message becomes `Command "user -> place" binds boundary Order with 3 arguments, but Order declares 2 keys`, never a list of counts.
  `docs/LANGUAGE.md` line 423 ("than every declaration of that boundary has keys") and the catalogue's `boundary-arity` text ("than every declaration of Name has keys") MUST say "than the boundary declares keys", and `docs/RULES.md` is regenerated.
  Changed tests, listed in the PR: `test/boundary-arity.test.js` lines 45 and 48 (several declarations of `Order` become the repeat parse error; the case moves to one declaration per scope) and `test/split-choice.test.js` line 133 (a repeated `Username` boundary becomes the parse error; the test keeps one declaration with `@split(accept)`).
  A scan of every `.md` example and `.dsl` file in the repository (outside `specs/` and `archive/`) found no repeated boundary or read model in one scope, so no example changes.
- **FR-019a**: `id-conflict` can no longer fire for a read model or boundary, because the repeat is a parse error first; it keeps covering commands written in several blocks, contexts written again, and actors and services declared twice, and its catalogue text and `docs/LANGUAGE.md` MUST say so.
  `duplicate-id` is unchanged.
  Changed tests, listed in the PR: `test/stable-ids.test.js` lines 160 to 161 (four `boundary B` blocks in one scope become a parse error, so the `id-conflict` case moves to a command written in four blocks), line 165 (two `view V` blocks in one scope become a parse error) and line 167 (the read model `id-conflict` case moves to a command); line 168 (one boundary name in two contexts) stays as it is.
- **FR-020**: The library path from `lib/index.js` MUST stay pure; `site/eventline.js` MUST stay at or under 62,500 bytes gzip (raised from 62,000 by owner decision during implementation) and `site/diagrams.js` at or under 8,500.
  A throwaway prototype of the resolver, the qualified-name parse and one finding measured +547 bytes on `site/eventline.js` (60,196 to 60,743), leaving room for the rest within the budget.
  The build MUST rebuild and measure both bundles after the resolver lands and again after the rules land with their catalogue examples; if either passes its budget, work stops and the owner is asked before anything is cut.
- **FR-021**: The parser and `Model.finalize` are P0: `node products/eventline/scripts/bench.js` before and after, alternating main and branch, three runs each, both tables in the PR.
- **FR-022**: Every changed output MUST be listed in the PR; there is no deprecation phase, because the owner is the only user.
  The release is a minor version (new syntax), with a release note in the PR body; the version is set at merge.

### Key Entities

- **Scope**: a context, or the top level.
- **Scoped element**: a read model, command, named policy or boundary, identified by kind, scope and name.
- **Reference**: a name written where an element is used; bare or `Context.Name`; resolved once, to one element, or reported as unknown or ambiguous.
- **Box name**: the bare name, or `Context.Name` when two scopes define the name; every diagram id and label is built from it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The issue's ShortUrls model draws two read model boxes, wires `navigateTo` to Navigation's, and `deps` reports each read model on its own.
- **SC-002**: Every model in the repository keeps the same `parse -f json` output, apart from the flow steps FR-004 names, and every model whose names are unique keeps the same board ids, labels and links as main; each changed golden and each doc example rewritten for the new parse error is listed in the PR with its reason.
- **SC-003**: `site/eventline.js` stays at or under 62,500 bytes gzip and `site/diagrams.js` at or under 8,500, and the P0 bench shows no cell more than 5% slower.
  Approved exception (owner decision during implementation): parse is about 20% slower at 50x, measured as 6.1 to 6.4 ms on main against 7.3 to 8.0 ms on the branch over 60 runs.
  The name resolver accounts for nearly all of it: about 0.5 ms of its own work (index, lookups and three hidden properties per reference) and about 0.5 ms of extra garbage collection.
  The edit loop at 10x stays level with main, about 15 ms against the 50 ms target, and follow-up #208 tracks recovering the parse time.
- **SC-004**: `npm test` passes from the root.

## Assumptions

- "Boundaries" in the issue means `boundary` declarations and the `in Boundary(args)` references to them; a boundary that is used and never declared is reported by `unknown-boundary` as today.
- archline (bytesbybrandon/archline-dyad) reads `name` on commands, read models, boundaries and a policy rule's command, and groups by `context`; with FR-004 those stay as written, so archline sees two elements with one name and its own `context`, and archline's `Q:`/`C:` references by name are ambiguous for a repeated name. archline is not changed here; the PR notes the impact.
- The playground's editor completion does not offer qualified names in this feature.
