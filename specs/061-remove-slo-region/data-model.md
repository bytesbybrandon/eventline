# Data Model: remove slo, region, @slo, @ops and @cost

## System block (parsed)

Before: `{ name, externals, slo, regions, dataClassification, constraints, attrs, line }`.
After: `{ name, externals, dataClassification, constraints, attrs, line }`.
A written `slo:` or `region:` lands in `attrs` under its key, as any other unknown key does.

## ANNOTATIONS

Loses `cost`, `ops` and `slo`.

## KINDS

Before: `eventmodel, context, containers, dataflow, deployment, contextmap, flow`.
After: `eventmodel, context, containers, dataflow, contextmap, flow` (lane 062 later removes containers and dataflow).

## RULES

Loses `deprecated-construct`; `split-guard` keeps its id, severity and profile with reworded title, why and fix.

## Finding

No finding carries its own `subject` any more; `enrich` always finds the subject from the line.
