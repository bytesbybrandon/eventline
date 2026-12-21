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

**Independent Test**: Read `ANNOTATIONS`, grep the docs and examples, and check a model that writes `@partition(shardKey="userId")`.

**Acceptance Scenarios**:

1. **Given** `ANNOTATIONS` in `lib/keywords.js`, **When** it is read, **Then** none of the five names is in it.
2. **Given** a model that writes one of the five, **When** it is checked, **Then** it gets the existing `unknown-annotation` warning, with no message, rule or code written for these names.
3. **Given** the docs, examples, playground text and completion snippets, **When** searched, **Then** none mentions the five annotations.

---

### User Story 2 - Nothing reads the removed facts any more (Priority: P1)

A modeler reading the board, the `boundaries` table or any diagram sees only what follows from the event model.
No box says "shard by userId", "partitioned by ..." or "cache ttl 60s", and `boundaries` has no `shardKey` column.

**Why this priority**: the issue's acceptance is that no diagram, rule or command reads them.

**Independent Test**: Grep `lib/` for the five annotation names and run `boundaries` on an example.

**Acceptance Scenarios**:

1. **Given** the billing example, **When** `boundaries` runs, **Then** its columns are `name, params, annotations` (plus `split` when a boundary states `@split`), with no `shardKey`.
2. **Given** a boundary that a command is scoped to, **When** the board is drawn, **Then** the boundary bracket has no "shard by ..." line.
3. **Given** a model with regions, **When** the deployment diagram is drawn on this branch, **Then** a shard box has no "by <key>" part and a read model box has no "cache ttl ..." part.

---

### User Story 3 - The containers and data flow diagrams are gone (Priority: P1)

A modeler runs `eventline-axi diagram containers model.dsl` or `diagram dataflow` and gets the unknown-diagram error listing the kinds that remain.
`diagrams` writes no containers or data flow files, the playground and the modeling app show no Containers or Data flow tab, and the practice UI offers neither.

**Why this priority**: those diagrams draw caches, shard keys, read replicas and load figures, physical architecture that eventline no longer states.

**Independent Test**: Run `diagram containers` and `diagram dataflow`, run `diagrams` into a folder, and load the playground.

**Acceptance Scenarios**:

1. **Given** any model, **When** `diagram containers` or `diagram dataflow` runs, **Then** it gets the existing unknown-diagram error, which lists the remaining kinds from KINDS.
2. **Given** a model, **When** `diagrams -o out` runs, **Then** `out/` holds no `containers.*` or `dataflow.*` file and every other file is byte-identical to today's for a model without the removed annotations.
3. **Given** the playground or the modeling app, **When** it loads, **Then** neither shows a Containers or Data flow tab.
4. **Given** a shared playground link with `&d=containers` or `&d=dataflow`, **When** it opens, **Then** the playground opens on its default diagram, as for any unknown `d`.
5. **Given** `@link(to="containers", ...)` or `@link(to="dataflow", ...)`, **When** the model is checked, **Then** the existing `link-target` finding reports it as not a diagram.

---

### User Story 4 - Every remaining diagram draws as it did (Priority: P1)

For a model that never wrote the removed annotations, the event model board, the system context, the context map, flows and (on this branch) deployment draw byte-identical SVG, Mermaid and DOT.

**Why this priority**: the issue's acceptance; the removal must not disturb what stays.

**Independent Test**: Draw every guarantee fixture and example, with the removed annotations deleted from the text, in every kept kind and format before and after the change, and compare.

**Acceptance Scenarios**:

1. **Given** the before-and-after drawings of US4's independent test, **When** compared, **Then** they are byte-identical.
2. **Given** a guarantee golden, **When** it changes, **Then** the change is one of: the `containers` and `dataflow` entries gone from `diagrams`, `links` and `ranges`; link targets into those diagrams gone from `links` (FR-010); or a fixture or example that used a removed annotation, rewritten without it. The PR lists each changed golden and its reason.

---

### Edge Cases

- A model that writes a removed annotation, or names a removed diagram in `@link` or on the command line, gets exactly what eventline already gives unknown syntax; nothing is special-cased and no test pins the old forms.
- A namespaced annotation whose namespace or name is one of the removed words, such as `@cache.ttl(5m)`, is a namespaced annotation as today.
- A playground or app session restored with the Containers or Data flow tab selected falls back to the default diagram, as for any unknown kind.
- The deployment diagram still exists on this branch until #198 merges; it keeps drawing, without the removed facts.

## Clarifications

### Session 2026-12-21

- Q: Do the removed annotations become parse errors naming their replacement, as the issue asks? → A: No. The owner's standing rule is no backward compatibility of any kind: the annotations and diagrams are deleted, removed syntax gets whatever eventline already does for unknown syntax (the `unknown-annotation` warning, the unknown-diagram error, `link-target`), with no special-casing and no tests for the old forms, and every doc stops mentioning them. This supersedes the earlier answer on the error wording.
- Q: What happens to default links that pointed into the containers and data flow diagrams? → A: Drop them and invent nothing: a system context box has no derived link, and a board box keeps only its flow, deployment and context links.
- Q: How are the site budgets lowered? → A: `site/eventline.js` keeps its 62,500-byte budget, because that room is for features. Only `site/diagrams.js` is lowered, to its size measured on this branch rounded up to the next 500 bytes, and Principle IV states it in a MINOR constitution amendment. Whichever of the two removal lanes (#197 to #199, and this one) merges second measures `site/diagrams.js` again and lowers its budget again.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `cache`, `bergcache`, `replication`, `leader` and `partition` MUST be gone from `ANNOTATIONS` in `lib/keywords.js`, and so from editor completion, the unknown-annotation rule's suggestions and every list built from `ANNOTATIONS`.
- **FR-002**: The parser, the rules and the CLI MUST NOT special-case the five names or the two diagram kinds: no migration message, no removed-name table, no test of the old forms.
- **FR-003**: Namespaced annotations (`@ns.name`) MUST parse as today whatever their namespace or name.
- **FR-004**: No code in `lib/` MUST read `annotations.cache`, `annotations.bergcache`, `annotations.replication`, `annotations.leader`, `annotations.partition` or any annotation matched by a pattern such as `/cache/i`.
- **FR-005**: `boundaries` MUST drop its `shardKey` column in TOON, text and JSON; `split` keeps its place after `params` when shown.
- **FR-006**: The board MUST NOT draw a "shard by ..." line on a boundary bracket.
- **FR-007**: On this branch the deployment diagram MUST NOT read the removed annotations: a shard box drops its "by <key>" part and a read model box drops its "cache ttl ..." part; nothing else in it changes.
- **FR-008**: `containers` and `dataflow` MUST be gone from `KINDS` and `NAMES` in `lib/diagram/kinds.js`, from `BUILDERS` and the exports of `lib/diagram/system.js`, from the `diagram` command's description, from the `diagrams` output, from `scripts/build-site.js`'s split list and kind names, from `site/diagrams.js`, from the playground and app tabs and their file names, and from the practice UI (`site/app/practice-ui.js`). `scripts/bench.js` and `PERFORMANCE-STANDARDS.md` name neither kind today; the `50x+@link` bench row's target is set by the #197 to #199 lane.
- **FR-009**: Code in `lib/diagram/system.js`, `lib/diagram/links.js` and `lib/model.js` used only by the containers or data flow diagrams MUST be removed; code also used by a remaining diagram stays.
- **FR-010**: Default links MUST no longer target the containers or data flow diagrams, and those diagrams' own default links go with them; no link is retargeted or added in their place.
- **FR-011**: Every current doc MUST stop mentioning the five annotations and the two diagrams; only the release note and the dated historical records under `specs/` and `docs/superpowers/` are exempt.
- **FR-012**: For a model that never wrote the removed annotations, every remaining diagram kind MUST draw byte-identical SVG, Mermaid and DOT, before and after.
- **FR-013**: The examples (`examples/*.dsl`), the playground's starter text (`site/playground.js`), the app's completion snippets (`site/app/complete.js`), the test fixtures and the guarantee models MUST no longer write the removed annotations or name the removed diagrams; each is rewritten without them, keeping the rest of the model.
- **FR-014**: Guarantee goldens MUST be regenerated on purpose only, and the PR MUST list each changed golden with its reason from US4 scenario 2.
- **FR-015**: The docs MUST drop the removed annotations and diagrams: `docs/LANGUAGE.md`, `docs/GLOSSARY.md`, `EVENTLINE-AXI.md`, `docs/ARCHITECTURE.md` and every other doc that names them; `docs/RULES.md` is regenerated; the docs site copies follow from `docs-site/scripts/sync-docs.mjs`; docs stay one sentence per line with no em dashes.
- **FR-016**: The `site/diagrams.js` budget MUST be lowered to its gzip size measured on this branch rounded up to the next 500 bytes, in `test/site.test.js`, `PERFORMANCE-STANDARDS.md` and `docs/ARCHITECTURE.md`, and Principle IV of `specs/constitution.md` MUST state it, as a MINOR amendment with its version line. The `site/eventline.js` budget stays 62,500 bytes.
- **FR-017**: The release is a minor version, set at merge, whose release note in the PR states each breaking removal plainly: the five annotations are no longer eventline annotations (a model that writes one gets the unknown-annotation warning), `containers` and `dataflow` are no longer diagrams, and `boundaries` has no `shardKey` column.

### Key Entities

- **Diagram kind**: an entry of `KINDS`; after this change `eventmodel, context, deployment, contextmap, flow` on this branch.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `ANNOTATIONS` holds none of the five names, and `grep -rnE "@(cache|bergcache|replication|leader|partition)\b|containers|dataflow|data flow"` over the docs, examples and site sources (outside history under `specs/` and `docs/superpowers/`) finds no mention of them.
- **SC-002**: `grep -rnE "annotations\.(cache|bergcache|replication|leader|partition)|/cache/i" products/eventline/lib` finds nothing.
- **SC-003**: `KINDS` holds neither `containers` nor `dataflow`, and no kind list, diagram tab, link target, file name or help text under `lib/`, `bin/` or `site/` names them.
- **SC-004**: The before-and-after drawings of US4 are byte-identical for every guarantee fixture and example in every kept kind and format.
- **SC-005**: `npm test` passes, `site/eventline.js` is at or under 62,500 bytes gzip and `site/diagrams.js` at or under its new budget, with every bundle's size before and after in the PR.

## Assumptions

- The deployment diagram, `@cost`, `@ops`, `slo` and `region` belong to the #197 to #199 lane; this branch touches deployment only to stop it reading the removed annotations, and expects merge conflicts in shared files (`system.js`, `links.js`, `kinds.js`, `build-site.js`, the tab HTML, `site.test.js`, the goldens), resolved by whoever merges second by regenerating goldens and bundles rather than hand-merging them.
- archline's own reading of `@partition`, `@cache` and `@bergcache` goes away on archline's side; nothing here changes archline.
- `@cost(shardFanout=...)` stays; it belongs to #197.
- The drawing shape `cache` in `lib/diagram/svg.js`, `flow.js` and `export.js` is a box shape, not the annotation, and stays.
- Old specs and plans under `specs/` and `docs/superpowers/` are history and are not rewritten.
- No backward compatibility of any kind, by the owner's standing rule.
