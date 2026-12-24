# ADR-0015: The productline kernel in the domain

Status: accepted (2026-12-23); supersedes ADR-0010; amended 2026-12-24 (spec 010 phase 5 removed `site/`, its `site/vendor/kernel.js` and `scripts/build-site.js`; the app in `app/` gets the kernel through the `archline` package, bundled by Vite)

Spec: [specs/009-dyad-engine](../../specs/009-dyad-engine/spec.md)

## Context

ADR-0010 kept a small local kernel in `src/kernel/` until eventline's shared kernel was published.
`@productline/kernel` 0.1.2 is now on npm, and Dyad's engine at `e073b39`, which archline adopts in spec 009, builds its `.arch` extension on it (`defineExtension`, findings and registries).
The kernel package is pure: it reads no clock, randomness, storage or network, as its own purity test checks.

## Decision

- `src/domain/arch/extension.js` imports `@productline/kernel`, pinned exactly at the registry release (FR-020), and `src/kernel/` is deleted.
- The dependency test lets the domain layer import that one package and nothing else.
- The site loads it from `site/vendor/kernel.js`, an unminified bundle that `scripts/build-site.js` makes from the installed release, through an import map; a test checks that a fresh build equals the committed file.

## Consequences

- Constitution principle III allows the kernel package in the domain (2.0.0).
- A kernel upgrade is a pin change, a rebuilt bundle and a re-run of the reference recording.
