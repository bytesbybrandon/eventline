# Research: archline-axi

**Date**: 2026-12-25

## R1. How the sidecar is read

- **Decision**: archline-axi reads `.arch` itself and passes it to `parseArch(text, archReferences(draft))`.
- **Rationale**: `ARCH` is not exported from `src/index.js`, `eventline-axi/node`'s `load` reads sidecars only for extensions it is given, and archline's checks need the names of archline's own translation of the model.
- **Alternatives considered**: `load(target, { extensions: [ARCH] })`, which needs a new export and checks against eventline's model instead of archline's draft.

## R2. The validity gate

- **Decision**: `parseArch(text, archReferences(draft)).ok` gates every command; `decodeDocument` builds the document after it.
- **Rationale**: `decodeDocument` checks only `ids` and scoped names, so `C: InvoiceStatus (10 rps)` on the billing model passes it while `parseArch` with the model's names and `editArch` refuse it (probed on `9f70982`).
- **Alternatives considered**: `decodeDocument` alone (weaker than the app), or `editArch` (needs the clock and id ports and records a timeline entry, so output would vary).

## R3. Argument parsing

- **Decision**: `util.parseArgs` with `strict: false` and `tokens: true`, checked per command.
- **Rationale**: no new dependency, and per-command checks give the rubric's exit 2 with the valid flags.
- **Alternatives considered**: `commander`, as eventline-axi uses; it adds a dependency and exits 1 on an unknown option.

## R4. The TOON encoder

- **Decision**: an ESM port of eventline-axi's `lib/output.js` in `bin/output.mjs` (C3).
- **Rationale**: `lib/output.js` is not in eventline-axi's `exports`, and exporting it would wait on an eventline-axi release and a pin change.
- **Alternatives considered**: `createRequire` of `eventline-axi/lib/output.js`, which the `exports` map refuses.

## R5. A fast `--version`

- **Decision**: the entry file imports only `node:fs` and loads `cli.mjs` with a dynamic `import()` for every other invocation.
- **Rationale**: static imports run before any code, so they would load `src/` and `eventline-axi` for `--version`; a test records every module resolved through `module.registerHooks` and checks that none is.
- **Alternatives considered**: timing alone, which cannot tell a slow machine from a heavy import.

## R6. The rename

- **Decision**: the package becomes `archline-axi` 0.1.0, and the app and productline depend on `"archline-axi": "0.1.0"`, resolved to the workspace by npm.
- **Rationale**: one name for the CLI and the library, as eventline-axi has (FR-001); npm links a workspace whose name and version match a dependency.
- **Alternatives considered**: keeping `archline` as the package name with an `archline-axi` bin, which the owner's naming decision rules out.
