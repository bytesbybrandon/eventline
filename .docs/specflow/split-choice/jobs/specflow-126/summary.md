# specflow run: split-choice

- Process: sdd
- Request: Incorporate PACELC: model the partition choice beside the latency/consistency choice. Issue #126. Owner decisions: @split(refuse|accept) on a boundary or on a command with no boundary; absent means unchanged byte for byte; one core warn for a write scope that accepts during a split, runs in two or more regions and rejects on history it reads (fixes: @split(refuse), @cost(regions&#x3D;1), @accept with a reason); a split column in the boundaries listing, the value in parse -f json, a deployment shard caption; nothing derived; docs PACELC mapping; @replication stays uninterpreted.
- Feature directory: specs/029-split-choice
- Convergence rounds: 0
