<!--
Sync Impact Report
Version change: 1.4.0 -> 1.5.0 (MINOR: Principle IV states the site/diagrams.js budget, 5 kB gzip, lowered from 8.5 kB by owner decision, #198 and #203, now that the deployment, containers and data flow diagrams are gone); earlier 1.3.0 -> 1.4.0 (MINOR: Principle IV's bundle budget rises from 62 kB to 62.5 kB gzip by owner decision, #51, for context-scoped names); earlier 1.2.0 -> 1.3.0 (MINOR: Principle IV's bundle budget falls from 66 kB to 62 kB gzip by owner decision, #196, now that every diagram but the board loads on demand from site/diagrams.js); earlier 1.1.0 -> 1.2.0 (MINOR: Principle IV's bundle budget rises from 64 kB to 66 kB gzip by owner decision, #34); earlier 1.0.1 -> 1.1.0 (MINOR: Principle IV's bundle budget rises from 60 kB to 64 kB gzip by owner decision, #157; earlier 1.0.0 -> 1.0.1, PATCH: Additional Constraints names @productline/kernel as a runtime dependency, #156)
Renamed principles: none
Added sections: Core Principles, Additional Constraints, Development Workflow, Governance
Removed sections: none
Deferred TODOs: none
-->

# eventline Constitution

## Core Principles

### I. Pure Library Core
The library path from `lib/index.js`, including every module it imports, MUST NOT touch the file system or the network.
Only the CLI side (`lib/commands/`, `lib/folder.js`, `bin/`) may read or write files.
Rationale: `lib/index.js` is bundled for the browser as `site/eventline.js`, so any I/O in the library path breaks the site or leaks environment assumptions.

### II. The Model Is the Only Source of Truth
A diagram MUST draw only what the model states.
When a diagram needs information the model cannot express, the language MUST change before the renderer guesses.
Implied read models and unnamed processors are the only drawn things the model does not write, and they MUST stay explicit in the graph and the docs.
Rationale: readers trust the diagram only while it remains a faithful projection of the text.

### III. One Implementation, Browser and CLI
The playground and the modeling app MUST use the same parser, checks and renderers as the CLI.
After changing an example, the diagram code or anything in `lib/`, `node scripts/build-site.js` MUST run and the generated site artifacts MUST match.
Rationale: two implementations would let the site and the CLI disagree about what a model means.

### IV. Performance Is Part of Correctness
`parse`, `check` and one board render MUST stay under 50 ms at 30 kB of DSL and SHOULD stay close to linear in model size.
`site/eventline.js` MUST stay at or under 62.5 kB gzip, and `site/diagrams.js` at or under 5 kB gzip.
Every changed P0 function MUST carry its budget block, and a P0 change MUST include benchmark results before and after.
Rationale: eventline is checked and drawn while a person types, so latency is a feature.

### V. Rules and Docs Are Generated, Not Hand-Maintained
Every validation rule MUST be listed once in `lib/rules/catalogue.js`, and `docs/RULES.md` MUST be regenerated from it.
Docs MUST use one sentence per line and MUST NOT use em dashes.
A new file in `docs/` MUST be added to the docs site page map and sidebar.
Rationale: a rule a person cannot look up, or a doc page that silently disappears, is a broken product.

### VI. Verified Changes, Public by Default
Every change MUST pass `npm test` before it is proposed for merge.
Changes to P0 functions MUST include `node scripts/bench.js` output, and changes to the site MUST include a successful `node scripts/build-site.js`.
The repository is public and MIT-licensed, so content MUST be safe to disclose publicly.
Rationale: eventline ships to strangers, and the verification list is the only shared definition of done.

## Additional Constraints

The runtime is plain CommonJS on Node 22 with `commander` and `@productline/kernel`, this repository's own pure kernel package, as the only runtime dependencies.
There is no server, database or cache in the product.
The docs site is Astro Starlight and builds from the Markdown in `docs/`, `EVENTLINE-AXI.md` and `CONTRIBUTING.md`.
The disclosure check in `.github/workflows/ci.yml` MUST scan the site, the docs site and the npm package and MUST NOT be removed or made optional.

## Development Workflow

`main` accepts changes only through pull requests.
A change MUST follow the repository's task table in `AGENTS.md` for the context to read first.
A change to a validation rule MUST update the catalogue and the generated docs.
A change to an example, the diagram code or anything in `lib/` MUST rebuild the site.
A change to a P0 function MUST benchmark before and after.
Skills that maintain documentation MUST be run in maintain mode after doc changes.

## Governance

This constitution supersedes conflicting local habits, but not the owner's global agent instructions.
Amendments require a pull request that states the motivation and the affected principles.
The version follows semantic versioning: MAJOR for a removed or redefined principle, MINOR for a new or expanded principle, PATCH for wording.
Compliance is reviewed at pull request time against the principles above; a deviation MUST be justified in the pull request and approved by the owner.
Runtime development guidance lives in `AGENTS.md`, `docs/ARCHITECTURE.md` and `PERFORMANCE-STANDARDS.md`.

**Version**: 1.5.0 | **Ratified**: 2026-12-05 | **Last Amended**: 2026-12-21
