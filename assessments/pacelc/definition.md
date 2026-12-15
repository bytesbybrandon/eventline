# Definition: incorporate PACELC into eventline

- Slug: pacelc
- Date: 2026-12-14
- Inputs used: intake.md, research.md

## Problem Statement

A modeler who deploys an eventline model in two or more regions cannot record what a write does when those regions lose contact, so the model can promise an invariant, such as "a username is claimed once", that its deployment cannot keep during a split, and nothing reports it.
The latency and consistency half of the trade-off is already stated and checked per read, which makes the missing partition half the gap in an otherwise complete story.

## Affected Users and Stakeholders

- Users: modelers of multi-region systems who write `region:` in the system block and state invariants as reject branches (research: Users and Demand).
- Users: readers of a model, such as reviewers and the deployment diagram's audience, who cannot see the partition behavior today.
- Stakeholder: the project owner, who decides language changes and raised the issue (research: issue #126).
- Stakeholder: parallel work on the consistency guide (#90) and the bundle budget (#124), which this touches (research: Market and Context, Data and Constraints).

## Goals

- A model can state its partition behavior where a write's consistency scope is stated, so the trade-off is part of the model text.
- A model that states availability during a split and also states an invariant over shared history is flagged, so the classic uniqueness mistake is caught.
- Readers can see the stated partition behavior in listings and the deployment view without anything being drawn that the model does not state.
- The docs explain how today's annotations map onto the PACELC choices, so modelers can reason with the vocabulary they already know.

## Non-Goals

- Modeling which region a given read or command is served from.
- Modeling replication topology, leaders, failover or replica lag bounds.
- A whole-system PACELC label.
- Changing the meaning of any existing annotation, read stance or rule.

## Success Metrics

- A model with no partition statement produces byte-identical output in every command and diagram; baseline: today's output.
- The username example with an availability-first statement produces exactly one finding, and with a consistency-first statement produces none; baseline: unknown (no such statement exists).
- `site/eventline.js` stays at or under 60,000 bytes gzip; baseline: 59,203 bytes.
- `parse`, `check` and one board render stay under 50 ms at 30 kB; baseline: within budget today.
- Qualitative: the owner can read the docs mapping and place each existing annotation on the PACELC grid without asking.

## Cost of Inaction

Models keep implying a partition behavior through prose and unchecked annotations such as `@replication`, so a multi-region model can carry a uniqueness rule that silently fails during a split.
The language's consistency story stays half told after #86 and #88 built the other half, and the glossary keeps documenting an annotation that nothing interprets.
The cost is low in the short term because demand is only the owner's, and grows with every multi-region model written.

## Open Questions

- [NEEDS CLARIFICATION: where a partition statement attaches for commands that scope by tag query and declare no boundary]
- [NEEDS CLARIFICATION: whether `@replication` becomes interpreted or stays documentation]
- [NEEDS CLARIFICATION: how much bundle headroom #124 recovers]
- [NEEDS CLARIFICATION: what name the statement takes, since `@partition` already means sharding]
