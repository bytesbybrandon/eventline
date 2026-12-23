# ADR-0011: archline moves into the productline repository when it is usable

Status: accepted (2026-12-20), amended 2026-12-22 (repository renamed), done 2026-12-22 (archline moved in early, by owner decision; its site stays unpublished until usable)

## Context

The productline monorepo (`bytesbybrandon/productline`, renamed from its earlier eventline name on 2026-12-22) became a monorepo on 2026-12-16: an npm workspace with `products/eventline/` and `packages/kernel/` (`@productline/kernel`), described as holding "eventline and the products built on it".
archline lives in its own private repository and consumes eventline and the kernel from npm.
The productline repository is public, and archline is to stay private until it is usable.

## Decision

- archline becomes `products/archline/` in the productline repository, and its site is published at `https://bytesbybrandon.github.io/productline/archline/`, next to eventline at `https://bytesbybrandon.github.io/productline/eventline/`.
- It moves when it is usable: when its UI (issue #11) works end to end on the engine and it is ready to go public with its site.
- Until then archline stays in this repository, pins `eventline-axi` and `@productline/kernel` from npm, and keeps its specs, ADRs and issues here.

## Consequences

- Changes to the kernel, eventline and archline can land together after the move; before it, they go kernel release, eventline release, archline pin.
- The move brings archline's history into the monorepo and needs its issues moved or linked; it is tracked as its own issue.
- archline's code stays clear of anything that cannot be public, since it will be.
