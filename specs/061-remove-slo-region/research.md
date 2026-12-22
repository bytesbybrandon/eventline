# Research: remove slo, region, @slo, @ops and @cost

## R1: What removed syntax does

Decision: nothing special.
`slo:` and `region:` fall to the system block's `attrs`, as any key the parser does not know; `@slo`, `@ops` and `@cost` draw `unknown-annotation` once they leave `ANNOTATIONS`.
Rationale: the owner's standing rule is no backward compatibility of any kind.
Alternatives considered: parse errors naming archline's replacements, as the issues first said; dropped by the owner.

## R2: split-guard without regions

Decision: a command fires when its scope states `@split(accept)` and it rejects on a fact it reads; `Model.regionCount` goes, and the message offers `@split(refuse)` or an `@accept` with a reason.
Rationale: accepting writes during a split only means something with more than one region, so stating it is the signal.
Consequence: models quiet today with no system block, one region or `@cost(regions=1)` now get the finding.

## R3: deprecations.js

Decision: delete the file and the `deprecated-construct` rule (owner, Q1 A).
The finding subject in `lib/rules/index.js` existed only for its system-block findings, so `enrich` goes back to `subjectAt`.

## R4: Deployment-only code

`lib/diagram/system.js`: `boundaryIndex`, `feeders`, `shardSub`, `regionShards`, `feedEdges`, `regionReaders`, `regionWorkers` and `deployment` serve only the deployment diagram and go.
`workersOf`, `serviceSub`, `modeOf` and `cacheText` stay while containers, data flow or context use them; lane 062 removes what it orphans.
`lib/diagram/links.js`: `fromDeployment`, the `region` index entry, `deployBox`, the board boundary entry that opens a shard, and every `deployment` key in box maps go.

## R5: Budgets and bench

`site/eventline.js` keeps 62,500; `site/diagrams.js` drops to its measured size rounded up to the next 500.
The bench loses its `deploy ms` column; the `50x+@link` row links to `context`, since lane 062 removes containers and data flow.
The before table was taken on untouched main with the old bench; the PR shows both, comparing the shared columns.

## R6: Merging with lanes 062 and 058

Both lanes edit `KINDS`, `lib/diagram/system.js`, `links.js`, `keywords.js`, the playground tabs, the budgets and the goldens.
The second to merge resolves code by keeping both deletions, then re-measures the diagrams budget and regenerates goldens and bundles.
Lane 058 changes how rule text reaches the site; the split-guard text and the removed catalogue entry are the overlap.
