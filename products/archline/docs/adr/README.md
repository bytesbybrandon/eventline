# ADRs

Durable architecture decisions for archline.

Initial accepted decisions were captured in `docs/spec/ADRS.md` during product-lifecycle discovery.
Maintain new/changed durable decisions here as individual ADR files.

## Index

- ADR-0001 Separate repo, compose eventline-axi (accepted, source: docs/spec/ADRS.md)
- ADR-0002 Deterministic reducer, no AI in MVP (accepted, source: docs/spec/ADRS.md)
- ADR-0003 Browser-local persistence and link sharing (accepted, source: docs/spec/ADRS.md)
- ADR-0004 Canonical JSON model, DSL as first-class view (accepted, source: docs/spec/ADRS.md)
- ADR-0005 C4-ish but not C4-tethered (accepted, source: docs/spec/ADRS.md)
- ADR-0006 Event naming contract (accepted, source: docs/spec/ADRS.md)
- [ADR-0007 Decider core with a projected architecture view](0007-decider-and-projection.md) (accepted)
- [ADR-0008 The .arch text holds architecture choices; documents save facts only](0008-arch-text-and-document-format.md) (accepted; its format part superseded by ADR-0020)
- [ADR-0009 Three style axes and a microservices topology](0009-style-axes-and-topology.md) (accepted)
- [ADR-0010 A local extension kernel until the shared one is published](0010-local-kernel.md) (superseded by ADR-0015)
- [ADR-0011 archline moves into the productline repository when it is usable](0011-productline-monorepo-home.md) (accepted)
- [ADR-0012 Three error kinds and CLI exit codes by kind](0012-typed-errors.md) (accepted)
- [ADR-0013 A document store port, and one contract suite per port](0013-document-store-and-port-contracts.md) (accepted)
- [ADR-0014 Each command decides in its own slice](0014-one-slice-per-command.md) (accepted)
- [ADR-0015 The productline kernel in the domain](0015-kernel-in-the-domain.md) (accepted)
- [ADR-0016 Requirements are removed; the .arch text holds every choice](0016-requirements-removed.md) (accepted)
- [ADR-0017 The arch.data, arch.ops and arch.flow modules](0017-data-ops-and-flow-modules.md) (accepted)
- [ADR-0018 The serverless topology and run lines](0018-serverless-and-run.md) (accepted)
- [ADR-0019 The timeline is saved as facts, in format 7](0019-timeline-saved-as-facts.md) (accepted)
- [ADR-0020 Documents save the model's source, and draft keys come from ids and contexts](0020-source-only-documents-and-id-keys.md) (accepted; its draft keys extended by ADR-0022)
- [ADR-0021 archline's browser app lives in app/, on Dyad's stack](0021-browser-app-in-app.md) (accepted)
- [ADR-0022 Services, workers and actors are keyed by @id](0022-service-worker-actor-id-keys.md) (accepted)
- [ADR-0023 One replica convention for every scaled tier](0023-one-replica-convention.md) (accepted)
- [ADR-0024 The archline-axi CLI reads models and sidecars, and builds documents itself](0024-archline-axi-cli-boundary.md) (proposed)
