# Plan: Bring archline into the productline repository

**Issue**: bytesbybrandon/archline#22 (moving to this repository) | **Date**: 2026-12-22 | **Approved**: owner, 2026-12-22, in the session that proposed it ("you've got the okay")

archline's code becomes public with this move; its site stays unpublished until its UI is usable.

1. Rewrite bytesbybrandon/archline's history so every file sits under `products/archline/` and issue references read `bytesbybrandon/archline#N` (git-filter-repo), and merge it here with its history.
2. Make `products/archline` a private workspace package (license, repository directory, bugs URL, MIT LICENSE); its own CI workflow and lockfile give way to the repository's. Its pins stay (eventline-axi 1.22.0, local kernel) so behavior does not change; adopting the workspace eventline and kernel is a later issue.
3. CI: the root `npm test` runs archline's tests; the disclosure check also scans `products/archline`. archline is not added to the Pages build.
4. A root test checks the package boundary: no package imports another package's files by path, and the kernel imports no product.
5. Docs: the root README and AGENTS.md describe archline and where its rules, specs and ADRs live; archline's ADR-0011 is marked done.
6. After merge: transfer archline's open issues here with an `archline` label (bodies first rewritten to `bytesbybrandon/archline#N` references), open issues for the remaining guideline gaps (typed service and unexpected errors, port contract tests, one slice per command), point the old repository's README here, and archive it.

Verification: `npm test` at the root (all workspaces plus the boundary test), CI green, `git log -- products/archline` shows archline's history.
