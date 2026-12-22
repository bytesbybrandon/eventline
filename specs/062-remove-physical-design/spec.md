# Feature Specification: Remove the physical design annotations and the containers and data flow diagrams

**Feature Directory**: `specs/062-remove-physical-design`

**Created**: 2026-12-21

**Status**: Clarified (revised)

**Input**: User description: "Issue #202 (https://github.com/bytesbybrandon/eventline/issues/202): remove `@cache`, `@bergcache`, `@replication`, `@leader` and `@partition(shardKey=...)` from the language, the annotation list, the model, the board, the boundaries table and every diagram; the issue asked for a parse error naming archline's replacement, which the owner's no-compatibility rule overrides. Issue #203 (https://github.com/bytesbybrandon/eventline/issues/203): retire the `containers` and `dataflow` diagram kinds from KINDS, the CLI, links, the playground and app tabs, `site/diagrams.js`, the practice UI, docs and goldens; remove whatever only those diagrams used; lower the site budgets to fit what remains. Owner decision: remove directly, with no backward compatibility of any kind: no deprecation phase, no migration errors and no special-casing of the old forms, which get whatever eventline already does for unknown syntax; the docs just have to be correct. One spec and one PR for both issues; the release is a minor version whose release note states the breaking removals plainly. #197, #198 and #199 (`slo`, `@ops`, `@cost`, `region` and the deployment diagram) are a separate lane and out of scope here."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The language no longer has the physical design annotations (Priority: P1)

A modeler reading the language reference, the glossary, the examples or the playground finds no `@cache`, `@bergcache`, `@replication`, `@leader` or `@partition`.
A model that still writes one is treated as any model with an annotation eventline does not know.

**Why this priority**: physical design (caches, shard keys, replicas) now has one home; eventline stating the same facts would let two tools disagree.

**Independent Test**: Read `ANNOTATIONS` and grep the current docs, examples and site sources (SC-001); no test writes a removed annotation.

**Acceptance Scenarios**:

1. **Given** `ANNOTATIONS` in `lib/keywords.js`, **When** it is read, **Then** none of the five names is in it.
2. **Given** the parser, the rules and the CLI, **When** read, **Then** no message, rule, table or branch names the five annotations (FR-002).
3. **Given** the current docs, examples, `products/eventline/site/index.html`, playground text and completion snippets, **When** searched, **Then** none mentions the five annotations.

---

### User Story 2 - Nothing reads the removed facts any more (Priority: P1)

A modeler reading the board, the `boundaries` table or any diagram sees only what follows from the event model.
No box says "shard by userId", "partitioned by ..." or "cache ttl 60s", and `boundaries` has no `shardKey` column.

**Why this priority**: the issue's acceptance is that no diagram, rule or command reads them.

**Independent Test**: Grep `products/eventline/lib/` (SC-002) and run `boundaries` on an example.

**Acceptance Scenarios**:

1. **Given** the billing example, **When** `boundaries` runs, **Then** its columns are `name, params, annotations` (plus `split` when a boundary states `@split`), with no `shardKey`.
2. **Given** a boundary that a command is scoped to, **When** the board is drawn, **Then** the boundary bracket has no "shard by ..." line.
3. **Given** a model with regions, **When** the deployment diagram is drawn on this branch, **Then** a shard box has no "by <key>" part and a read model box has no "cache ttl ..." part.

---

### User Story 3 - The containers and data flow diagrams are gone (Priority: P1)

A modeler lists the diagrams with `eventline-axi diagram --help` or `diagrams` and finds no containers or data flow diagram.
`diagrams` writes no containers or data flow files, the playground and the modeling app show no Containers or Data flow tab, and the practice UI offers neither.

**Why this priority**: those diagrams draw caches, shard keys, read replicas and load figures, physical architecture that eventline no longer states.

**Independent Test**: Read `KINDS` and the `diagram` help, run `diagrams` into a folder, and load the playground; no test names a removed kind.

**Acceptance Scenarios**:

1. **Given** `KINDS` and the `diagram` command's help, **When** read, **Then** neither names containers or data flow, and the existing unknown-diagram error, which lists `KINDS`, lists only the remaining kinds.
2. **Given** a model, **When** `diagrams -o out` runs, **Then** `out/` holds no `containers.*` or `dataflow.*` file; for a model with none of the five annotations and no other annotation whose name contains `cache` in any case, every other file drawn without `--links` is byte-identical to today's, and with `--links` the only difference is dropped links into the removed diagrams (FR-012).
3. **Given** the playground or the modeling app, **When** it loads, **Then** neither shows a Containers or Data flow tab.
4. **Given** the playground's and the app's kind lists (tabs, `KIND_FILE`, the practice UI's `KINDS`), **When** read, **Then** they hold only the remaining kinds, so any other `d=` falls to the existing unknown-kind handling with no new code.
5. **Given** the `link-target` rule, **When** read, **Then** it checks `to=` against `KINDS` as today, with no new code (FR-002).

---

### User Story 4 - Every remaining diagram draws as it did (Priority: P1)

For a model with none of the five annotations and no other annotation whose name contains `cache` in any case, the event model board, the system context, the context map, flows and (on this branch) deployment draw byte-identical SVG, Mermaid and DOT without links; with links on, the only difference is dropped links into the removed diagrams.

**Why this priority**: the issue's acceptance; the removal must not disturb what stays.

**Independent Test**: Draw every guarantee fixture and example, with the removed annotations deleted from the text, in every kept kind and format, without links, before and after the change, and compare.

**Acceptance Scenarios**:

1. **Given** the before-and-after drawings of US4's independent test, **When** compared, **Then** they are byte-identical.
2. **Given** a guarantee golden, **When** it changes, **Then** the change is one of: (a) the `containers` and `dataflow` entries gone from `diagrams`, `links` and `ranges`; (b) link targets into those diagrams gone from `links` (FR-010); (c) a fixture or example that wrote a removed annotation, rewritten without it, and the model, board, deployment and `check` output that follow; (d) a fixture that names a removed diagram, such as the `@link(to="containers")` and `@link(to="dataflow")` targets in `products/eventline/test/fixtures/guarantee/forms.dsl`, rewritten to a kept diagram, and the `check` section's `link-target` findings that follow. The PR lists each changed golden and its reason.

---

### Edge Cases

- A model that writes a removed annotation, or names a removed diagram in `@link` or on the command line, gets whatever eventline already gives unknown syntax; nothing is special-cased and no test exercises the old forms.
- A read model with any other annotation whose name contains `cache` (such as `@rediscache`) no longer shows a cache line in deployment, because nothing reads such keys any more (FR-004).
- A namespaced annotation whose namespace or name is one of the removed words, such as `@cache.ttl(5m)`, is a namespaced annotation as today.
- The deployment diagram still exists on this branch until #198 merges; it keeps drawing, without the removed facts.

## Clarifications

### Session 2026-12-21

- Q: Do the removed annotations become parse errors naming their replacement, as the issue asks? → A: No. The owner's standing rule is no backward compatibility of any kind: the annotations and diagrams are deleted, removed syntax gets whatever eventline already does for unknown syntax (the `unknown-annotation` warning, the unknown-diagram error, `link-target`), with no special-casing and no tests for the old forms, and every doc stops mentioning them. This supersedes the earlier answer on the error wording.
- Q: What happens to default links that pointed into the containers and data flow diagrams? → A: Drop them and invent nothing: a system context box has no derived link, and a board box keeps only its flow, deployment and context links.
- Q: How are the site budgets lowered? → A: `site/eventline.js` keeps its 62,500-byte budget, because that room is for features. Only `site/diagrams.js` is lowered, to its size measured on this branch rounded up to the next 500 bytes, and Principle IV states it in a MINOR constitution amendment. Whichever of the two removal lanes (#197 to #199, and this one) merges second measures `site/diagrams.js` again and lowers its budget again.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `cache`, `bergcache`, `replication`, `leader` and `partition` MUST be gone from `ANNOTATIONS` in `products/eventline/lib/keywords.js`, and so from editor completion, the unknown-annotation rule's suggestions and every list built from `ANNOTATIONS`.
- **FR-002**: The parser, the rules and the CLI MUST NOT special-case the five names or the two diagram kinds: no migration message, no removed-name table, no test of the old forms.
- **FR-003**: Namespaced annotations (`@ns.name`) MUST parse as today whatever their namespace or name.
- **FR-004**: No code in `products/eventline/lib/` MUST read `annotations.cache`, `annotations.bergcache`, `annotations.replication`, `annotations.leader` or `annotations.partition`, and `cacheOf`'s `/cache/i` match goes with them, so no annotation whose name contains `cache` is read any more.
- **FR-005**: `boundaries` MUST drop its `shardKey` column in TOON, text and JSON; `split` keeps its place after `params` when shown.
- **FR-006**: The board MUST NOT draw a "shard by ..." line on a boundary bracket.
- **FR-007**: On this branch the deployment diagram MUST NOT read the removed annotations: a shard box drops its "by <key>" part and a read model box drops its "cache ttl ..." part; nothing else in it changes, and FR-012 holds for it.
- **FR-008**: `containers` and `dataflow` MUST be gone from `KINDS` and `NAMES` in `products/eventline/lib/diagram/kinds.js`, from `BUILDERS` and the exports of `products/eventline/lib/diagram/system.js`, from the `diagram` command's description, from the `diagrams` output, from `products/eventline/scripts/build-site.js`'s split list and kind names, from `products/eventline/site/diagrams.js`, from the playground and app tabs and their file names, and from the practice UI (`products/eventline/site/app/practice-ui.js`). `products/eventline/scripts/bench.js` and `products/eventline/PERFORMANCE-STANDARDS.md` name neither kind today; the `50x+@link` bench row's target is set by the #197 to #199 lane.
- **FR-009**: Code in `products/eventline/lib/diagram/system.js`, `lib/diagram/links.js` and `lib/model.js` (under `products/eventline/`) used only by the containers or data flow diagrams MUST be removed; code also used by a remaining diagram stays.
- **FR-010**: Default links MUST no longer target the containers or data flow diagrams, and those diagrams' own default links go with them; no link is retargeted or added in their place.
- **FR-011**: Every current doc MUST stop mentioning the five annotations and the two diagrams; only the release note and the dated historical or generated records are exempt: `specs/`, `products/eventline/docs/superpowers/`, `archive/` (including `archive/web/index.html`) and `.docs/specflow/`. A current doc that says "container" or "containers" of the containers diagram, such as `products/eventline/docs/ARCHITECTURE.md:41` and `products/eventline/EVENTLINE-AXI.md:204`, is reworded or removed.
- **FR-012**: For a model with none of the five annotations and no other annotation whose name contains `cache` in any case, every remaining diagram kind MUST draw byte-identical SVG, Mermaid and DOT, before and after, when drawn without links. With links on, the only allowed difference is links into the removed diagrams that are gone.
- **FR-013**: The examples (`products/eventline/examples/*.dsl`), the playground's starter text (`products/eventline/site/playground.js`), the app's completion snippets (`products/eventline/site/app/complete.js`), the home page (`products/eventline/site/index.html`: its hand-written `twitter-pure.dsl` copy and its "75 lines" heading MUST match the updated example, and its FAQ stops saying read models name their cache or partition key), the test fixtures and the guarantee models MUST no longer write the removed annotations or name the removed diagrams; each is rewritten without them, keeping the rest of the model.
- **FR-014**: Guarantee goldens MUST be regenerated on purpose only, and the PR MUST list each changed golden with its reason from US4 scenario 2.
- **FR-015**: The docs MUST drop the removed annotations and diagrams: `products/eventline/docs/LANGUAGE.md`, `docs/GLOSSARY.md`, `EVENTLINE-AXI.md`, `docs/ARCHITECTURE.md` and every other current doc under `products/eventline/` that names them; `products/eventline/docs/RULES.md` is regenerated; the docs site copies follow from `docs-site/scripts/sync-docs.mjs`; docs stay one sentence per line with no em dashes.
- **FR-016**: The `site/diagrams.js` budget MUST be lowered to its gzip size measured on this branch rounded up to the next 500 bytes, in `products/eventline/test/site.test.js`, `products/eventline/PERFORMANCE-STANDARDS.md` and `products/eventline/docs/ARCHITECTURE.md`, and Principle IV of `specs/constitution.md` at the repository root MUST state it, as a MINOR amendment with its version line. The `site/eventline.js` budget stays 62,500 bytes.
- **FR-017**: The release is a minor version, set at merge, whose release note in the PR states each breaking removal plainly: the five annotations are no longer eventline annotations (a model that writes one gets the unknown-annotation warning), `containers` and `dataflow` are no longer diagrams, and `boundaries` has no `shardKey` column.
- **FR-018**: Test coverage that still matters MUST be kept by retargeting, not deleting: `products/eventline/test/fixtures/links-flow.dsl` links to a box of the `context` diagram, so `products/eventline/test/site.test.js` still proves that `check()` loads `site/diagrams.js` on demand; helper tests that drew containers or data flow only as a vehicle retarget to a kept diagram; tests of the removed diagrams themselves go. The retarget is agreed with the #197 to #199 lane, which removes deployment.

### Key Entities

- **Diagram kind**: an entry of `KINDS`; after this change `eventmodel, context, deployment, contextmap, flow` on this branch.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `ANNOTATIONS` holds none of the five names, and `grep -rniE "@(cache|bergcache|replication|leader|partition)\b|containers?\b|dataflow|data flow" products/eventline/docs products/eventline/examples products/eventline/site products/eventline/README.md products/eventline/EVENTLINE-AXI.md products/eventline/PERFORMANCE-STANDARDS.md docs-site/src --exclude-dir=superpowers --exclude=eventline.js --exclude=diagrams.js` finds no mention of the removed constructs (matches of "container" that mean something else are listed and justified in the PR).
- **SC-002**: `grep -rnE "annotations\.(cache|bergcache|replication|leader|partition)|/cache/i" products/eventline/lib` finds nothing.
- **SC-003**: `KINDS` holds neither `containers` nor `dataflow`, and no kind list, diagram tab, link target, file name or help text under `lib/`, `bin/` or `site/` names them.
- **SC-004**: The before-and-after drawings of US4, without links, are byte-identical for every guarantee fixture and example in every kept kind and format; with links, every difference is a dropped link into a removed diagram.
- **SC-005**: `npm test` passes, `products/eventline/site/eventline.js` is at or under 62,500 bytes gzip and `products/eventline/site/diagrams.js` at or under its new budget, with every bundle's size before and after in the PR.

## Assumptions

- The deployment diagram, `@cost`, `@ops`, `slo` and `region` belong to the #197 to #199 lane; this branch touches deployment only to stop it reading the removed annotations, and expects merge conflicts in shared files (`system.js`, `links.js`, `kinds.js`, `build-site.js`, the tab HTML, `site.test.js`, the goldens), resolved by whoever merges second by regenerating goldens and bundles rather than hand-merging them.
- archline's own reading of `@partition`, `@cache` and `@bergcache` goes away on archline's side; nothing here changes archline.
- `@cost(shardFanout=...)` stays; it belongs to #197.
- The drawing shape `cache` in `products/eventline/lib/diagram/svg.js`, `flow.js` and `export.js` is a box shape, not the annotation, and stays.
- Dated historical and generated records (`specs/`, `products/eventline/docs/superpowers/`, `archive/`, `.docs/specflow/`) are not rewritten.
- No backward compatibility of any kind, by the owner's standing rule.
