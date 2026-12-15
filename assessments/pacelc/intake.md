# Intake: incorporate PACELC into eventline

- Slug: pacelc
- Date: 2026-12-14
- Source: GitHub issue #126 in bytesbybrandon/eventline, read with `gh issue view 126` (host github.com, allowlisted, no URL fetched)
- Type: new-capability

## Idea (as captured)

> PACELC says: if the network partitions (P), a system chooses availability (A) or consistency (C); else (E), in normal running, it chooses latency (L) or consistency (C).
>
> eventline already models most of the "else" half:
> read stances `@strong`, `@eventual` and `@fresh<d>`, with the `freshness` and `lagging-guard` rules;
> `@update(inline|async)` on read models and `strong-async-read` (#86);
> `@position` and `@awaits` for read-your-own-writes (#88).
>
> The partition half is missing.
> A model can declare regions (`region: eu, us`) and boundaries, but cannot say what a write does when regions lose contact: refuse to stay consistent, or accept locally and reconcile later.
> `@replication(mode="async", lag_sla="<5s")` appears in docs/GLOSSARY.md and docs/SYSTEM-CONTEXT.md but nothing parses or checks it.
>
> Find a way to incorporate PACELC into eventline.
> Candidate shapes to assess:
> a partition choice per boundary (for example `@partition(availability|consistency)`) with checks for contradictions, such as a uniqueness guarantee on an availability-first boundary, or a consistency-first boundary across async-replicated regions;
> a classification derived from what the model already states, shown in a listing and on the deployment diagram (mind the "One rule": a diagram draws only what the model states);
> docs mapping today's annotations onto the four PACELC quadrants.
>
> Start with an idea assessment (go, clarify or stop) before any build ticket.
> Related: #90 (consistency guide), #125, #124 (bundle budget).

## Restated

Give eventline models a way to express, check or explain what a write does when regions lose contact, so that the partition half of PACELC sits beside the latency and consistency choices the language already has.

## Origin and Context

- Raised by the project owner in issue #126.
- Trigger: the "else" half of PACELC landed in #86 and #88, which made the missing partition half visible.
- The idea touches the system block (`region:`), boundary annotations, command annotations, the rule catalogue, the `boundaries` listing and the deployment diagram (`lib/diagram/system.js`).

## First-Glance Unknowns

- [NEEDS CLARIFICATION: where the partition choice attaches, given that some commands scope by tag query and declare no boundary]
- [NEEDS CLARIFICATION: whether `@replication` is meant to become a checked annotation or stay documentation]
- [NEEDS CLARIFICATION: whether any derived label may be drawn, given that a diagram draws only what the model states]
- [NEEDS CLARIFICATION: what the browser bundle budget allows before #124 lands]
