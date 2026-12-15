# Research: incorporate PACELC into eventline

- Slug: pacelc
- Date: 2026-12-14
- Overall evidence confidence: medium.
  The repository facts are high confidence and were checked in this copy.
  The PACELC literature is cited from recall, not fetched, so classifications carry medium confidence until a spec re-checks them.

## Users and Demand

- The only demand signal is the owner's own issue #126; no outside user has asked for it. (high, source: issue #126)
- The language already serves modelers who reason about multi-region consistency: `region:` in the system block, read stances, `@update`, `@position` and `@awaits` all shipped in the last releases. (high, source: docs/LANGUAGE.md "Update modes", specs/022-readmodel-update, specs/023-read-your-writes)
- docs/THINKING-GUIDE.md already asks the modeler "Is the replication strategy synchronous or async?" and "Does the boundary span multiple regions?", so the questions are part of the method even though the model cannot record the answers. (high, source: docs/THINKING-GUIDE.md lines 68 to 79)
- Modelers who would use a partition choice are those who declare two or more regions; how many models do is unknown. (low, ASSUMPTION)

## Prior Art

- PACELC was proposed by Daniel Abadi in 2010 and published as "Consistency Tradeoffs in Modern Distributed Database System Design: CAP is Only Part of the Story", IEEE Computer 45(2), 2012. (high, source: the paper, cited from recall)
- Abadi's classifications in that paper, as recalled: Dynamo, Cassandra and Riak are PA/EL; VoltDB/H-Store and Megastore are PC/EC; MongoDB is PA/EC; Yahoo PNUTS is PC/EL. (medium, source: Abadi 2012, cited from recall)
- Spanner as PC/EC and BigTable/HBase as PC/EC are later attributions commonly listed in summaries of PACELC, not checked against the paper here. (medium, source: secondary summaries, cited from recall)
- PNUTS shows that "consistency-first across async-replicated regions" is a coherent design, not a contradiction: a per-record master region refuses writes it cannot reach, while other regions read stale replicas. (medium, source: Abadi 2012 on PNUTS, cited from recall)
- Brewer's "CAP Twelve Years Later: How the 'Rules' Have Changed" (IEEE Computer 45(2), 2012) argues that partitions are rare, that the choice is made per operation during a partition, and that availability-first systems need an explicit recovery step that reconciles or compensates. (high, source: Brewer 2012, cited from recall)
- Martin Kleppmann's "Please stop calling databases CP or AP" (2015) argues that whole-system labels mislead, because real systems offer different guarantees per operation and per configuration. (high, source: Kleppmann 2015 blog post, cited from recall)
- Real stores make the choice per operation: Cassandra sets a consistency level per query and offers lightweight transactions (Paxos) for uniqueness such as a username claim; Cosmos DB sets one of five consistency levels per account or request. (high, source: product documentation, cited from recall)
- Inside eventline, the "else" half is modeled per read, not per boundary or system: a read states `@strong`, `@eventual` or `@fresh<d>`, and a read model states `@update(inline|async)`. (high, source: docs/LANGUAGE.md "Update modes", lib/rules/core.js lines 93 to 125)
- What eventline models today is projection lag inside one store, not replica lag between regions; the language says "Inline means inline in the region of the write; another region sees the read model after replication". (high, source: docs/LANGUAGE.md line 335)
- In a dynamic consistency boundary the decision's scope is its query and append condition, and some commands state no `boundary` at all: the dating swipe command scopes by `@append(#pair)` and tag queries. (high, source: docs/LANGUAGE.md "Primitive 4", specs/023-read-your-writes/spec.md User Story 1)
- `@accept(rule=..., reason=...)` already lets a modeler acknowledge a finding with a reason, as the swipe command does for `guard-outside-append`. (high, source: lib/rules/index.js lines 65 to 92)
- The rule helpers already find a guard that names a fact the command reads (`laggingGuard`, `guardsOutside` use `names(guard, alias)`). (high, source: lib/rules/core.js lines 117 to 124 and 372 to 381)

## Market and Context

- Modelers cope today by writing the choice in prose or in free annotations nothing checks, such as `@replication(...)` in the glossary. (medium, source: docs/GLOSSARY.md line 169, docs/SYSTEM-CONTEXT.md line 124)
- The cost of doing nothing is that a model can claim a uniqueness rule, such as `reject TAKEN` on a username claim, while the deployment it implies cannot keep it when regions split, and no tool says so. (medium, ASSUMPTION drawn from the username example in docs/LANGUAGE.md lines 122 to 130)
- Lane #90 is writing docs/CONSISTENCY.md; its spec on branch `feat/consistency-guide-90` does not mention PACELC, partitions or replication, so the topic is not yet covered there. (high, source: `git show origin/feat/consistency-guide-90:specs/026-consistency-guide/spec.md`)

## Data and Constraints

- The name `@partition` is already taken: `boundary X(k) @partition(shardKey="k")` is documented and read by the containers and deployment diagrams and the `boundaries` listing. (high, source: docs/LANGUAGE.md lines 403 to 419, lib/diagram/system.js lines 188 and 407, lib/commands/boundaries.js line 22)
- Boundary annotations are stored generically, so `@replication(mode="async", lag_sla="<5s")` already parses into `boundaries[].annotations.replication`; it is parsed but interpreted by nothing. (high, source: `eventline-axi parse -f json` on a scratch model in this copy)
- The deployment diagram already draws a boundary's shard key, shard count and region count from stated annotations, and labels its region assumption "Inferred: each region runs the full stack". (high, source: lib/diagram/system.js lines 399 to 410 and 518 to 520)
- Constitution principle II says a diagram MUST draw only what the model states, with implied read models and unnamed processors as the only exceptions. (high, source: specs/constitution.md)
- The browser bundle is 59,203 bytes gzip against a 60,000 byte budget, leaving 797 bytes. (high, source: `gzip -c site/eventline.js | wc -c` on main)
- Comparable features cost more than that headroom: #86 (`@update`, two rules, labels) added 1,447 bytes gzip and #88 (`@position`, `@awaits`, two rules, listings) added 1,283 bytes gzip. (high, source: `git show <sha>:site/eventline.js | gzip -c | wc -c` before and after 8ef0ff5 and ad2a332)
- Lane #124 is adding a minifier to recover bundle headroom; its result is not known yet. (high, source: lane brief)
- The rule catalogue text ships in the browser bundle, so each new rule's title, why and fix count against the budget. (medium, source: `grep -c catalogue site/eventline.js`)

## Evidence Against the Idea

- Demand comes only from the owner; no user report or failing model motivates it. (high, source: issue #126)
- Whole-system PACELC labels are widely criticized as misleading, which weakens any derived classification shown as one label. (high, source: Kleppmann 2015, Brewer 2012)
- One of the issue's two proposed contradiction checks is not a contradiction: consistency-first with async replication is the PNUTS design (PC/EL). (medium, source: Abadi 2012, cited from recall)
- The issue's example syntax `@partition(availability|consistency)` collides with the existing `@partition(shardKey=...)`. (high, source: see Data and Constraints)
- eventline does not model which region a read or command runs in, so checks that need "this read is served from another region" cannot be written without more language. (high, source: lib/diagram/system.js `regionCountOf`, docs/LANGUAGE.md line 335)
- A build at the size of #86 or #88 does not fit the current bundle headroom without #124. (high, source: measurements above)

## Gaps and Open Questions

- [NEEDS CLARIFICATION: where a partition choice attaches for commands that state no boundary]
- [NEEDS CLARIFICATION: whether `@replication` should become interpreted, or stay documentation]
- [NEEDS CLARIFICATION: how much headroom #124 recovers]
- The recalled classifications should be checked against Abadi 2012 before any doc quotes them.

## Sources

- GitHub issue #126, bytesbybrandon/eventline, via `gh` (host github.com, allowlist)
- Repository files in this copy: docs/LANGUAGE.md, docs/GLOSSARY.md, docs/SYSTEM-CONTEXT.md, docs/THINKING-GUIDE.md, specs/constitution.md, lib/parser.js, lib/rules/core.js, lib/rules/index.js, lib/diagram/system.js, lib/commands/boundaries.js, site/eventline.js and git history
- Branch `origin/feat/consistency-guide-90` (local git, no network fetch beyond `git fetch`)
- D. J. Abadi, "Consistency Tradeoffs in Modern Distributed Database System Design: CAP is Only Part of the Story", IEEE Computer 45(2), 2012 (cited from recall, not fetched)
- E. Brewer, "CAP Twelve Years Later: How the 'Rules' Have Changed", IEEE Computer 45(2), 2012 (cited from recall, not fetched)
- S. Gilbert and N. Lynch, "Brewer's Conjecture and the Feasibility of Consistent, Available, Partition-Tolerant Web Services", ACM SIGACT News 33(2), 2002 (cited from recall, not fetched)
- M. Kleppmann, "Please stop calling databases CP or AP", blog post, 2015 (cited from recall, not fetched)
- Apache Cassandra and Azure Cosmos DB documentation on per-query consistency (cited from recall, not fetched)
