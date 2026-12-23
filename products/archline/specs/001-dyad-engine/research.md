# Research: Adopt the Dyad engine

## Copy, then fix

**Decision**: Copy `src/engine/` at `595118e` over `src/` in one commit, then apply each fix as its own commit.

**Rationale**: The PR's history shows exactly which lines are the workbench's and which are fixes, which the difference table refers to.

**Alternatives considered**: Porting file by file into the current engine would blend two designs and hide which behavior came from where.

## Saving only facts

**Decision**: A new `encodeDocument(doc)` returns the JSON of `{ version, arch, draft, requirements, positions }`; `encodeShare` uses it; the site's storage and export, and the CLI's output, use it. `decodeDocument` refuses a document that carries any other top-level field and recomputes derived fields with `withArch`.

**Rationale**: FR-002; a saved document can never disagree with its `.arch` text.

**Alternatives considered**: Stripping fields only on share would leave files and storage holding derived fields.

## No backward compatibility

**Decision**: Delete `fromV2`, `checkV3`, `toV4` and `printArch` (used only by the upgrade); `DOC_VERSION = 5`; any other version is `document-version-unsupported`.

**Rationale**: Owner decision 2026-12-17; the workbench saves version 4 and this repository version 2, so 5 refuses both by number.

## Identical model update

**Decision**: `UpdateModel` records nothing when the command's `source.name` and `source.text` equal the current draft's.

**Rationale**: The spec's definition; comparing text, not the translated draft, keeps the check cheap and independent of translation details.

## Eventline text unchanged

**Decision**: Remove `normalizeDsl`; pass the text to `parse` as given.

**Rationale**: eventline 1.22.0 reads both `view` and `readmodel`; the rewrite turns `readmodel from [X]` (a policy in eventline) into a view.

**Verification**: a fixture with `readmodel from [...]` as a policy must import with that policy's worker.

## Recordings

**Decision**: A recording is `{ document, view }`: the encoded document with each requirement's `id` and `at` removed; and `normalize(view)` extended with `persistence` and `topology`, each node as role, kind, label, instance count (always) and trace refs, and each timeline entry as event name, summary and changes. A test records every scenario twice and asserts the recordings are identical (SC-001).

**Rationale**: The spec's Recording entity; generated ids and times never appear, node ids appear only through labels.

## Comparison against earlier baselines

**Decision**: A one-off script in the session scratchpad (not committed) runs the new scenario set through the workbench engine at `595118e` twice, once with `eventline-axi` 1.21.0 and once with 1.22.0. Differences between those two runs are attributed to eventline and listed separately (FR-006a); differences between the 1.22.0 run and the new recordings are engine changes; the old `behavior.json` is compared on its 36 scenarios. The table goes into the PR.

**Rationale**: The spec keeps this out of CI; the old engine cannot run the new commands, so the old baseline is compared on the 36 scenarios it has.

## eventline 1.22.0 bundle

**Decision**: `site/vendor/eventline.js` is `products/eventline/site/eventline.js` from the eventline release commit `182f928` ("Release 1.22.0", tag `eventline-axi@1.22.0`); `test/vendor.test.js` compares every fixture's parse, Maps and Sets serialized, between bundle and package.

**Rationale**: The npm package ships no browser bundle; the release commit's bundle is the one built from the same `lib/`.

## Fixtures

**Decision**: New fixtures: `contexts.dsl` (three contexts, so microservices has three services); `contexts-shrunk.dsl` (the same model without one context, for the model updates that orphan a grouping or leave it one service, and re-importing `contexts.dsl` brings it back); `keywords.dsl` (both `view` and `readmodel`, including `readmodel from [...]` as a policy). The no-contexts-or-boundaries scenario uses the existing `service-worker.dsl`; `twitter-pure.dsl` has boundaries.

## Bugs found while recording

**Decision**: A bug found while recording is fixed in this feature in its own commit and listed as fixed, or the owner defers it to a new issue and it is listed as deferred (FR-010).

## Tracing added components (principle VI)

**Decision**: A test asserts every node in every recording is one of: in the baseline of its style (the gateway, bus and outbox relays trace to the `style` line); from the draft (it has trace refs); created for a draft microservice (its service, store and outbox relay trace to that service); created by a `group` or `unit` line (a shared store or merged service traces to that line); or listed in a timeline entry's `nodesAdded` (it traces to that requirement).

## Composition roots and the eventline parser

**Decision**: Amend the constitution (1.1.0, since it widens what composition roots may import): composition roots import `src/index.js` and the adapters they wire, which for the CLI includes `eventline-axi`'s parser.

**Rationale**: The CLI injects the parser as a port; that is what a composition root does.

## Site and CLI

**Decision**: Only their saving changes (`encodeDocument`); their commands and flows stay. The CLI's `--mode` keeps setting the communication style.

**Rationale**: FR-007 and the clarification (today's flows only).
