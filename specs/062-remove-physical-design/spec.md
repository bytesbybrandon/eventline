# Feature Specification: Remove the physical design annotations and the containers and data flow diagrams

**Feature Directory**: `specs/062-remove-physical-design`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description: "Issue #202 (https://github.com/bytesbybrandon/eventline/issues/202): remove `@cache`, `@bergcache`, `@replication`, `@leader` and `@partition(shardKey=...)` from the language, the annotation list, the model, the board, the boundaries table and every diagram; each becomes a parse error at its line naming archline's replacement (`cache <read model> [redis | memcache | bergcache] [ttl ...]`, `store`/`primary { shard: ...; replicas: ... }` and `replicate`). Issue #203 (https://github.com/bytesbybrandon/eventline/issues/203): retire the `containers` and `dataflow` diagram kinds from KINDS, the CLI, links, the playground and app tabs, `site/diagrams.js`, the practice UI, docs and goldens; remove whatever only those diagrams used; lower the site budgets to fit what remains. Owner decision: remove directly, with no deprecation phase, because eventline has no other users. One spec and one PR for both issues; the release is a minor version whose release note states the breaking removals plainly. #197, #198 and #199 (`slo`, `@ops`, `@cost`, `region` and the deployment diagram) are a separate lane and out of scope here."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A removed annotation tells the modeler where it went (Priority: P1)

A modeler opens a model that still writes `@partition(shardKey="userId")` on a boundary or `@cache(key="quota:{userId}", ttl=60s)` on a read model.
`eventline-axi check`, the playground and every other reader stop at that line with a parse error that says the annotation is removed and names the statement that replaces it.

**Why this priority**: physical design (caches, shard keys, replicas) now has one home; a model that silently kept or ignored these facts would let two tools disagree.

**Independent Test**: Parse one model per removed annotation and compare the error message and line.

**Acceptance Scenarios**:

1. **Given** a boundary with `@partition(shardKey="userId")` on line 9, **When** the model is parsed, **Then** parsing fails at line 9 with the `@partition` message of FR-002.
2. **Given** a read model ending in `@cache(...)` or `@bergcache(...)`, **When** the model is parsed, **Then** parsing fails at the annotation's line with the cache message of FR-002.
3. **Given** `@replication` or `@leader` in any form (bare, with `(...)` or with `<...>`), on any statement that takes annotations, **When** the model is parsed, **Then** parsing fails at that line with its message of FR-002.
4. **Given** a namespaced annotation whose namespace or name is one of the removed words, such as `@cache.ttl(5m)` or `@ops.partition(x)`, **When** the model is parsed, **Then** it parses as any namespaced annotation does today.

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

1. **Given** any model, **When** `diagram containers` or `diagram dataflow` runs, **Then** it exits 1 with `Unknown diagram "containers". Choose one of: <remaining kinds>` (or `"dataflow"`), listing exactly the remaining kinds in KINDS order.
2. **Given** a model, **When** `diagrams -o out` runs, **Then** `out/` holds no `containers.*` or `dataflow.*` file and every other file is byte-identical to today's for a model without the removed annotations.
3. **Given** the playground or the modeling app, **When** it loads, **Then** neither shows a Containers or Data flow tab.
4. **Given** a shared playground link with `&d=containers` or `&d=dataflow`, **When** it opens, **Then** the playground opens on its default diagram, as for any unknown `d`.
5. **Given** `@link(to="containers", ...)` or `@link(to="dataflow", ...)`, **When** the model is checked, **Then** `link-target` reports `... to "containers", which is not a diagram. Choose one of: <remaining kinds>.`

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

- A removed annotation written twice on one statement fails at the first one.
- A removed annotation on a statement that already fails for another reason later in the text: the first error in reading order wins, as today.
- `@partition` with no arguments or with other keys fails the same way as `@partition(shardKey=...)`.
- A removed name inside a comment, a string or a `@note(...)` value is not an annotation and does not fail.
- `@Cache` (different case) is not one of the removed names; it stays an unknown annotation reported by the existing unknown-annotation rule, as any misspelling is.
- An event or a read model named `cache`, `leader` or `partition` is a name, not an annotation, and keeps parsing.
- A playground or app session restored with the Containers or Data flow tab selected falls back to the default diagram.
- The deployment diagram still exists on this branch until #198 merges; it keeps drawing, without the removed facts.

## Clarifications

### Session 2026-12-21

[NEEDS CLARIFICATION: Q1, the parse error wording. The issue gives three replacements for five annotations and gives none for `@leader`. Drafted messages are in FR-002. Should they name archline, which is not public yet, or name only the replacement statement? Options: (A) name archline and the statement, as drafted; (B) name only the statement, as in "state caches with `cache <read model> ...`"; (C) name archline only, with no syntax.]

[NEEDS CLARIFICATION: Q2, default links that pointed into the removed diagrams. Today every system context box links only to its containers box, and board commands, read models, policies and events link to containers or data flow boxes. After the removal those boxes have no derived link there. Options: (A) drop them, so a context box has no derived link and a board box keeps only its flow, deployment and context links; (B) retarget each to the nearest remaining diagram, such as a context service box to its board boxes.]

[NEEDS CLARIFICATION: Q3, the new site budgets. #203 asks to lower the budgets in `test/site.test.js` and the constitution to fit what remains, and the #197 to #199 lane also shrinks `site/diagrams.js`. Options: (A) set each budget to its measured size on this branch rounded up to the next 500 bytes, and whichever lane merges second lowers them again to its own measurement; (B) a fixed 1,000 bytes of headroom over the measured size; (C) lower only `site/diagrams.js`, since `site/eventline.js` barely shrinks.]

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `cache`, `bergcache`, `replication`, `leader` and `partition` MUST be gone from `ANNOTATIONS` in `lib/keywords.js`, and so from editor completion, the unknown-annotation rule's suggestions and every list built from `ANNOTATIONS`.
- **FR-002**: A non-namespaced annotation with one of those five names (exact case), in any form (bare, `(...)` or `<...>`), on any statement that takes annotations, MUST be a parse error at the annotation's line with these messages (subject to Q1):
  - `@cache` and `@bergcache`: `@cache is removed; state the cache in archline: cache <read model> [redis | memcache | bergcache] [ttl ...]` (with `@bergcache` in place of `@cache` for that one).
  - `@partition`: `@partition is removed; state the shard key in archline: store or primary { shard: ...; replicas: ... }`.
  - `@replication`: `@replication is removed; state replicas in archline: primary { replicas: ... }, or replicate`.
  - `@leader`: `@leader is removed; state the primary and its replicas in archline: primary { replicas: ... }, or replicate`.
- **FR-003**: Namespaced annotations (`@ns.name`) MUST parse as today whatever their namespace or name.
- **FR-004**: No code in `lib/` MUST read `annotations.cache`, `annotations.bergcache`, `annotations.replication`, `annotations.leader`, `annotations.partition` or any annotation matched by a pattern such as `/cache/i`.
- **FR-005**: `boundaries` MUST drop its `shardKey` column in TOON, text and JSON; `split` keeps its place after `params` when shown.
- **FR-006**: The board MUST NOT draw a "shard by ..." line on a boundary bracket.
- **FR-007**: On this branch the deployment diagram MUST NOT read the removed annotations: a shard box drops its "by <key>" part and a read model box drops its "cache ttl ..." part; nothing else in it changes.
- **FR-008**: `containers` and `dataflow` MUST be gone from `KINDS` and `NAMES` in `lib/diagram/kinds.js`, from `BUILDERS` and the exports of `lib/diagram/system.js`, from the `diagram` command's description, from the `diagrams` output, from `scripts/build-site.js`'s split list and kind names, from `site/diagrams.js`, from the playground and app tabs and their file names, and from the practice UI.
- **FR-009**: Code in `lib/diagram/system.js`, `lib/diagram/links.js` and `lib/model.js` used only by the containers or data flow diagrams MUST be removed; code also used by a remaining diagram stays.
- **FR-010**: Default links MUST no longer target the containers or data flow diagrams, and those diagrams' own default links go with them (subject to Q2).
- **FR-011**: `@link(to="containers")` and `@link(to="dataflow")` MUST be reported by `link-target` as not a diagram, listing the remaining kinds, with no new code beyond FR-008.
- **FR-012**: For a model that never wrote the removed annotations, every remaining diagram kind MUST draw byte-identical SVG, Mermaid and DOT, before and after.
- **FR-013**: The examples (`examples/*.dsl`), the playground's starter text and editor completion snippet, the test fixtures and the guarantee models MUST no longer write the removed annotations or name the removed diagrams; each is rewritten without them, keeping the rest of the model.
- **FR-014**: Guarantee goldens MUST be regenerated on purpose only, and the PR MUST list each changed golden with its reason from US4 scenario 2.
- **FR-015**: `BROKEN` in the guarantee models MUST gain one case per removed annotation, pinning its message and line.
- **FR-016**: The docs MUST drop the removed annotations and diagrams: `docs/LANGUAGE.md`, `docs/GLOSSARY.md`, `EVENTLINE-AXI.md`, `docs/ARCHITECTURE.md` and every other doc that names them; `docs/RULES.md` is regenerated; the docs site copies follow from `docs-site/scripts/sync-docs.mjs`; docs stay one sentence per line with no em dashes.
- **FR-017**: The `site/eventline.js` and `site/diagrams.js` budgets in `test/site.test.js` and Principle IV of `specs/constitution.md` MUST be lowered to fit what remains (subject to Q3); the constitution change is a MINOR version with its sync note.
- **FR-018**: The release is a minor version, set at merge, whose release note in the PR states each breaking removal plainly: the five annotations now fail to parse, `containers` and `dataflow` are no longer diagrams, and `boundaries` has no `shardKey` column.

### Key Entities

- **Removed annotation**: a non-namespaced annotation name the parser refuses, mapped to its message.
- **Diagram kind**: an entry of `KINDS`; after this change `eventmodel, context, deployment, contextmap, flow` on this branch.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Each of the five removed annotations, in each of its three forms, fails to parse at its line with its FR-002 message.
- **SC-002**: `grep -rnE "annotations\.(cache|bergcache|replication|leader|partition)|/cache/i" products/eventline/lib` finds nothing.
- **SC-003**: `diagram containers` and `diagram dataflow` exit 1 with the unknown-diagram error listing the remaining kinds.
- **SC-004**: The before-and-after drawings of US4 are byte-identical for every guarantee fixture and example in every kept kind and format.
- **SC-005**: `npm test` passes, and `site/eventline.js` and `site/diagrams.js` are at or under their new budgets, with sizes before and after in the PR.

## Assumptions

- The deployment diagram, `@cost`, `@ops`, `slo` and `region` belong to the #197 to #199 lane; this branch touches deployment only to stop it reading the removed annotations, and expects merge conflicts in shared files (`system.js`, `links.js`, `kinds.js`, `build-site.js`, the tab HTML, `site.test.js`, the goldens), resolved by whoever merges second by regenerating goldens and bundles rather than hand-merging them.
- archline's own reading of `@partition`, `@cache` and `@bergcache` goes away on archline's side; nothing here changes archline.
- `@cost(shardFanout=...)` stays; it belongs to #197.
- The drawing shape `cache` in `lib/diagram/svg.js`, `flow.js` and `export.js` is a box shape, not the annotation, and stays.
- Old specs and plans under `specs/` and `docs/superpowers/` are history and are not rewritten.
- No deprecation phase and no compatibility tests for the old forms, by owner decision.
