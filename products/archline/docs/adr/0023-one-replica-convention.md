# ADR-0023: One replica convention for every scaled tier

Status: accepted (2026-12-24)

Spec: [specs/012-replica-convention](../../specs/012-replica-convention/spec.md)

## Context

After spec 009 each service was sized from its own loads and drawn as one node with `×n`, but the entry tier was drawn as numbered copies (`API Server 1`, `API Server 2`) whenever a target or zones raised it without loads, with every edge copied (#231).
Replica nodes used four label forms (`Store Replicas ×2`, `DB Replica`, `Replicas ×1`, `Replica`) and a `count` field that the app's landing drawing did not read, and the stream fan-out wrote its count into its label by hand.

## Decision

- Every tier that runs more than one copy is one node, labelled as one copy followed by `×n`, or `×n–m` when bursts raise it; `×1` is never shown.
- The count lives in `instances` and `ceiling`, set only by `setInstances`; `addScaled` in `src/domain/graph.js` adds a node with its count, and no node carries `count`.
- The entry tier keeps the id `b:api-1` and takes the count with or without loads; the `replica` field and the numbered copies are gone.
- Replicas are named by what they copy with a singular noun: `DB Replica` for a primary store's copies, whether a `primary` line or zones add them, and `<holder> Replica` for a read store's or read model's; their ids stay as they were, so each still traces to its line.
- Read replicas are sized for the peak (`ceiling − 1`), without a range.
- The stream fan-out takes its stream's floor and ceiling; a dedicated tenant copy runs one copy per dedicated tenant.
- Queue, burst and policy workers stay unsized.
- archline diverges from Dyad here on purpose (items 012-R1 to 012-R5).

## Consequences

- The diagram, the minimap, the Trace panel's node list and the timeline show one node per tier, and `metrics().components` counts the entry tier once; `metrics().replicas` and `metrics().services` keep their totals.
- The app reads one field everywhere, so the landing drawing and docs figures stack any part that runs more than one copy.
- `scaleApi` drops its edge copies and falls from CC 14 to 5.
- A position saved for `b:api-2` or later is dropped; nothing is migrated (greenfield).
