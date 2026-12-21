# Data Model: remove the physical design

- **ANNOTATIONS**: loses `bergcache`, `cache`, `leader`, `partition`, `replication`.
- **KINDS**: `eventmodel, context, deployment, contextmap, flow` on this branch (`deployment` leaves with #198).
- **boundaries row**: `{ name, params, split?, annotations }`, no `shardKey`.
- **linkMap**: no diagram key `containers` or `dataflow`, and no link whose `diagram` is either.
- **sourceRanges elements**: each element's `boxes` lose their `containers` and `dataflow` entries.
- The parsed model is unchanged in shape; an annotation written in a model stays in that element's `annotations` as any unknown one does.
