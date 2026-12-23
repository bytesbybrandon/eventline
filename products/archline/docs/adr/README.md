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
- [ADR-0008 The .arch text holds architecture choices; documents save facts only](0008-arch-text-and-document-format.md) (accepted)
- [ADR-0009 Three style axes and a microservices topology](0009-style-axes-and-topology.md) (accepted)
- [ADR-0010 A local extension kernel until the shared one is published](0010-local-kernel.md) (accepted, temporary)
- [ADR-0011 archline moves into the productline repository when it is usable](0011-productline-monorepo-home.md) (accepted)
- [ADR-0012 Three error kinds and CLI exit codes by kind](0012-typed-errors.md) (accepted; number assigned at merge)
- [ADR-0013 A document store port, and one contract suite per port](0013-document-store-and-port-contracts.md) (accepted; number assigned at merge)
- [ADR-0014 Each command decides in its own slice](0014-one-slice-per-command.md) (accepted; number assigned at merge)
