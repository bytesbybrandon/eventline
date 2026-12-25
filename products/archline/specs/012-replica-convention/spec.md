# Feature Specification: One replica convention for every scaled tier

**Feature Directory**: `specs/012-replica-convention`

**Created**: 2026-12-24

**Status**: Accepted by the independent reviewer in round 3 (owner delegated approval to the reviewer)

**Input**: Issue #231 (https://github.com/bytesbybrandon/productline/issues/231): "Size services and replicas per operation".
After spec 009 each service is sized from the loads of its own `C:` lines; the issue's open part is one replica convention, since the entry tier is still drawn as separate replica nodes when it is not sized from loads, while services show `×n`.

## Summary

Every tier that runs more than one copy is drawn as one node whose label names one copy and ends in `×n`, or `×n–m` when bursts raise it from n to m.
The entry tier, services, the stream fan-out, store replicas, read store replicas, read model replicas and dedicated tenant copies all follow it, and each such node carries its count in `instances` and `ceiling`.
The entry tier stops being copied into `API Server 1`, `API Server 2` and so on when a target or zones raise it without loads.
The four replica label forms become one.
The diagram, the minimap, the Trace panel's node list, the timeline and the metrics then show one node per tier.
This diverges from Dyad, which is frozen as the target (spec 009); the divergence is deliberate and listed as items 012-R1 to 012-R5.

## What exists today

Verified on productline `origin/main` at `2c9b8e4` before this spec was written.

- `setInstances` in `src/domain/graph.js` gives a node `instances` and `ceiling` and the label `<baseLabel> ×n` or `×n–m`, hiding `×1`; services use it, and so does the entry tier when `applyOps` sizes it from loads.
- `scaleApi` in `src/domain/entry.js` (CC 14, over the P0 target) takes the other path when the design has no loads: it adds `b:api-2` to `b:api-n` with a `replica` field, relabels them `API Server 1` to `API Server n` (`API Gateway n` in split topologies) and copies every edge of the first to each.
  The same diagram then shows `API Gateway 1`, `API Gateway 2` beside `Core Service ×2` (`target.99.99.twitter-pure`).
- Replica nodes carry `count` or nothing, not `instances`, and use four label forms: `TweetFeed Store Replicas ×2` (a `primary` line, `src/domain/data.js`), `TweetFeed DB Replica` (zones, `entry.js`), `Timelines Replicas ×1` (a `store` line, `data.js`), and `PotentialMatches Replicas ×2` or `OrderStatus Replica` (read load in `ops.js`, zones in `entry.js`).
  Both `data.js` forms show `×1` (`TweetFeed Store Replicas ×1`, `Timelines Replicas ×1`), which services never do.
- Each API copy also gets its own edges from steps that run after `scaleApi`: the rate limit counters (`src/domain/failure.js`) and the tenant catalog (`src/domain/tenancy.js`).
- The stream fan-out writes `×n` into its label by hand and has neither `instances` nor `count`.
- Tenancy's dedicated copies (`src/domain/tenancy.js`) multiply `count` by the dedicated tenants but keep the original's label, so `Dedicated X Replicas ×2` can stand for four copies, and a dedicated store for several tenants shows no count.
- The app's landing drawing (`app/src/components/site/design.ts` `stackCopies`) folds the API copies back into one part labelled `API Server ×n` and stacks a part only from `node.ceiling`, so a replica set is never stacked; the docs figures (`app/src/components/docs/Figure.tsx`) read the same parts.
  The landing's own demands add replica parts of one copy each (`DB Replica`, `SeatMap Replica`), so its drawing does not change.
- `metrics().replicas` sums `count`; `metrics().components` counts every API copy.
- Queue workers, burst workers and policy workers have no count; nothing sizes them.
- Zones are groups (`zone:Zone n`); no layout places the API copies in zone lanes (`app/src/lib/layout.ts` orders by kind and role only).

## Decisions

These are the coordinator's best-product decisions of 2026-12-24; each is reversible, and the owner is told.

- D1. One node per scaled tier: its label names one copy, followed by `×n` when n is more than 1, or `×n–m` when bursts raise it to m; `×1` is never shown.
  The count lives in `instances` and `ceiling` on the node, made only by `setInstances`.
- D2. The entry tier keeps the id `b:api-1` and takes the count whether or not the design has loads; no `b:api-2` and later nodes, no copied edges, and the `replica` field and the sort in `apis()` go.
  Keeping the id keeps saved positions of the entry node.
- D3. Replicas are named by what they copy, with a singular noun, and are scaled nodes too (a zone copy is one copy, `×1` hidden, whatever the number of zones): a primary store's copies are `DB Replica` whether a `primary` line or zones add them (`TweetFeed DB Replica ×2`, `DB Replica` in a monolith), and a read store's or read model's copies are `<holder> Replica` (`Timelines Replica`, `PotentialMatches Replica ×2`).
  Node ids stay as they are (`p:replicas`, `r:db-replica`, `/replicas`), so the line that caused each copy is still traceable.
- D4. `count` is replaced by `instances` and `ceiling` on replicas, the stream fan-out and dedicated copies, so every consumer reads one field.
- D5. The stream fan-out takes the floor and ceiling of its stream's load, as services do (`×n–m` under a burst).
- D6. A dedicated tenant copy runs one copy per dedicated tenant: the dedicated store is `×k` for k named tenants (one when none are named), and its replicas `×n·k`; the label is built from the original's name, so it never repeats the original's count.
- D7. Workers follow the convention where they have a count (the fan-out); queue, burst and policy workers stay unsized, and no sizing is invented for them.
- D8. `metrics().replicas` sums `instances` (the totals are unchanged); `metrics().services` keeps its numbers; `metrics().components` counts the entry tier once.
- D9. The app draws nothing new: the main canvas, the minimap and the Trace panel show the engine's one node and its label; `stackCopies` stops folding API copies and reads `instances` and `ceiling` from every node, so the landing drawing and the docs figures would stack a replica set of more than one copy as they stack services.
- D10. The divergence from Dyad is deliberate: the recordings differ from Dyad's in the scenarios the Appendix lists, each with its 012 item.
- D11. Read replicas are provisioned for the peak: with c the read nodes the peak read needs, a lagging read gets c − 1 copies, and its replica node's `instances` and `ceiling` are both c − 1 (no `×n–m`), because a replica holds a full copy of the data and is not started for a burst.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The entry tier reads like every other tier (Priority: P1)

An architect sets `target 99.99%` or `zones 3` on a design without loads and sees one `API Server ×2` or `API Gateway ×3`, next to `Core Service ×3`, instead of numbered copies.

**Independent Test**: project the baseline with `target 99.99%`, `target 99.999%` and `zones 3`, and twitter-pure in microservices with `zones 3`.

**Acceptance Scenarios**:

1. **Given** the baseline monolith with `zones 3`, **When** it is projected, **Then** there is one node of role `api`, id `b:api-1`, label `API Server ×3`, `instances` 3, and the load balancer has one `route` edge to it.
2. **Given** twitter-pure in microservices with `target 99.99%`, **When** it is projected, **Then** the entry node is `API Gateway ×2` and every service `×2`.
3. **Given** twitter-pure in microservices with `C: PostTweet (100 rps)`, which sizes the gateway to one, **When** `target 99.99%` is set, **Then** the entry node is `API Gateway ×2` with `instances` 2.
4. **Given** twitter-pure in the serverless topology, **When** `target 99.99%` is set, **Then** the entry node is `API Gateway` with no `instances`.

### User Story 2 - Replicas read one way (Priority: P1)

Every set of copies of a store or read model is one node named by what it copies, with its count.

**Acceptance Scenarios**:

1. **Given** `primary TweetFeed { replicas: 2 }` and `zones 3`, **When** projected, **Then** `TweetFeed DB Replica ×2` (instances 2) and `UserFollows DB Replica` exist, and no second TweetFeed replica.
2. **Given** `store Timelines { readmodels: ...; replicas: 1 }`, **When** projected, **Then** its copy is `Timelines Replica` with instances 1.
3. **Given** `cache UserTimeline none` and `Q: UserTimeline (25k rps) -> <200ms p95 | PA/EL`, **When** projected, **Then** its copy is `UserTimeline Replica ×2`; with `burst x2` it is `UserTimeline Replica ×4` (D11).
4. **Given** `primary TweetFeed { replicas: 2 }` and `tenancy hybrid by userId { dedicated: acme, globex }`, **When** projected, **Then** the dedicated copies are `Dedicated TweetFeed Event Store ×2` (instances 2) and `Dedicated TweetFeed DB Replica ×4` (instances 4).
5. **Given** any of these, **When** `metrics` runs, **Then** `replicas` equals the sum of their `instances`.
6. **Given** `S: UserTimeline (100k msg/s, burst x2)`, **When** projected, **Then** the fan-out is `UserTimeline Fan-out ×10–20` (instances 10, ceiling 20; D5).

### User Story 3 - The app shows one node per tier (Priority: P2)

The node list, the minimap and the metrics show one entry node; the landing drawing and docs figures take each part's count from the engine.

**Acceptance Scenarios**:

1. **Given** the app with `target 99.99%` and `zones 3`, **When** the node list is read, **Then** it holds `API Server ×3` once and no `API Server 2`.
2. **Given** the landing with the demands of `site.spec.ts`, **When** the parts are listed, **Then** they read as today (`API Server ×4`, `API Server ×1–8`), now from the engine's labels rather than from folding.

### Edge Cases

- A fixed `scale` count keeps its value; zones raise only what is not fixed (unchanged).
- A zone copy of a read model that already has load replicas adds nothing (the first id wins, unchanged), so it reads `OrderStatus Replica ×2`.
- With zones and no loads the label of a service and of the entry tier come from the same function, so they never disagree.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `scaleApi` MUST give the entry node the count with `setInstances` in every case, add no other `api` node and copy no edge (D1, D2); the entry node MUST get its `baseLabel` before that.
- **FR-002**: `apis()` MUST return the `api` nodes without sorting, and no node MUST carry `replica` (D2).
- **FR-003**: Replica nodes (from `primary` and `store` lines, read load and zones), the fan-out and dedicated copies MUST take their count from `setInstances` through one helper in `src/domain/graph.js` that adds a node with its count; no node MUST carry `count` (D3, D4).
- **FR-004**: Replica labels MUST follow D3 and D11; the fan-out MUST follow D5; dedicated copies MUST follow D6.
- **FR-005**: `metrics()` MUST follow D8.
- **FR-006**: `stackCopies` in `app/src/components/site/design.ts`, used by the landing and `Figure.tsx`, MUST read `label`, `instances` and `ceiling` from each node and fold nothing (D9).
- **FR-007**: The recordings MUST differ from today's only in the scenarios and items the Appendix lists; every such scenario already differs from Dyad, so the items are appended to existing `DIFFERENCES` keys and no key is added or reordered.
  `test/golden/projection-pin.json` changes in every scenario, because the `replica` field leaves the entry node (012-R5); with that field kept, only the Appendix's scenarios change, which the implementation checks once.
  The ported Dyad tests in `test/dyad/` that read the old labels MUST read the new ones, each change citing its item, and absence checks move from `/Replicas/` to `/Replica/` (`test/dyad/projection.test.js` "consistency decides where queues, caches and replicas go").
- **FR-008**: The app's e2e tests that read the old labels (`availability.spec.ts`, `microservices.spec.ts`, `style-and-reset.spec.ts`, `data-stores.spec.ts`, `operation-load.spec.ts` including its `/Replicas|Cache/` absence check, `read-latency.spec.ts`, `tenancy.spec.ts`, and `site.spec.ts` if its names change) MUST read the new ones; `minimap.spec.ts` is not touched.
- **FR-009**: The app's archline pixel references, the docs scenes included, MUST be re-recorded in the pinned Playwright image only if the drawn output changes.
- **FR-010**: ADR-0023 MUST record D1 to D11; `docs/adr/README.md`, `docs/design/archline-extension.md` (deploy section and projection table), and `README.md` where it shows counts MUST follow D1 and D3; the app's docs pages name no replica label, so they stay as they are and keep matching Dyad's pixels.
- **FR-011**: Every new or changed function MUST keep its Performance & Risk Budget block, and `npm run measure` MUST pass (`--max-crap 30`).
- **FR-012**: No migration or fallback for positions saved under `b:api-2` and later (greenfield).

### Key Entities

- **Scaled node**: a node with `instances` (copies it runs) and `ceiling` (copies at the peak of bursts), labelled by `setInstances` from its `baseLabel`.

## Success Criteria *(mandatory)*

- **SC-001**: User Stories 1 and 2 pass as unit tests in `test/replicas.test.js`, written first and failing before the change.
- **SC-002**: `node --test` passes, and the recordings change only as FR-007 says; the PR lists the per-scenario diff of `archline.json` (nodes removed and added, metrics changed).
- **SC-003**: `node scripts/bench.js` before and after: the 10x edit loop stays under 50 ms, and every 50x/10x ratio prints PASS.
- **SC-004**: the root `npm test`, `npm run measure` and the `archline app` CI job pass.

## Performance

The paths are P0 (edit loop under 50 ms at 10x).
`scaleApi` drops its O(n · t) edge copies and becomes O(N) over the services; nothing else gains a pass over the graph.
`scaleApi` falls from CC 14 to at most 8.

## Out of scope

- Autoscaling (`scale ... auto`, `to-zero`), planned in `docs/design/archline-extension.md`.
- Sizing queue, burst or policy workers (D7).
- Drawing stacked boxes on the workspace canvas; the label carries the count there.
- Changing node ids (D2, D3).

## Appendix: recording differences

| Item | Scenarios | Difference |
|---|---|---|
| 012-R1 | `target.99.99.baseline`, `target.99.999.baseline`, `zones.3.baseline`, `target.99.99.twitter-pure`, `target.99.999.twitter-pure`, `zones.3.twitter-pure`, `target.99.99.twitter-pure.replicas` | one entry node `API Server ×n` or `API Gateway ×n` with `instances` and `ceiling` instead of numbered copies; their copied edges and timeline entries go; `components` falls by the copies |
| 012-R2 | the scenarios with a replica node: `primary` or `store` replicas (`group.twitter-pure.unit.scale-primary`, `target.99.99.twitter-pure.replicas`, `data.store`, `ids.each-kind`, `ids.renamed`, `commands.all`) and zones (`target.99.999.*`, `zones.3.*`) | labels per D3 and `instances`/`ceiling` on replica nodes, and their labels in timeline entries |
| 012-R3 | `load.stream` | the fan-out has `instances` and `ceiling` (D5) |
| 012-R4 | `data.tenancy.hybrid` | dedicated copies have `instances` and `ceiling`, labelled per D6 |
| 012-R5 | every scenario and bench document in `projection-pin.json` only | the entry node no longer has `replica`; `archline.json` does not record it |

The exact scenario list of each item is written into `DIFFERENCES` from the re-recorded diff, and the PR lists it.
