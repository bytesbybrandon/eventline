# ADR-0024: The archline-axi CLI reads models and sidecars, and builds documents itself

Status: proposed (2026-12-25)

Spec: [specs/013-archline-axi](../../specs/013-archline-axi/spec.md)

## Context

archline is published to npm only as an agent-ergonomic CLI named `archline-axi`, which carries the engine as its library, as `eventline-axi` does.
The old `bin/archline.mjs` read and wrote saved documents through `fileDocumentStore` and never called `decodeDocument` itself (spec 007 US2 AC8).
An agent works from an eventline model and its `.arch` sidecar, the files productline's command line download writes, not from saved documents.
`decodeDocument` accepts some `.arch` text that only the model's names reveal as wrong, such as `C: InvoiceStatus` when `InvoiceStatus` is a read model.

## Decision

- `bin/archline-axi.mjs` is the entry: `--version` reads `package.json` alone, and every other command loads `bin/cli.mjs`, which holds the commands, and `bin/output.mjs`, a port of eventline-axi's TOON encoder.
- The CLI reads a model, a `.dsl` file or a folder, through `eventline-axi/node`'s `load`, and its sidecar by eventline-axi's naming rule; it never reads a saved document.
- Every command that needs a document first passes the sidecar to `parseArch` with `archReferences` of the translated draft, then builds the document with `decodeDocument` from the model's source and the text, with no positions and an empty timeline, so the same files always give the same document.
- The only file the CLI writes is the one `export -o` names, and it refuses an `-o` that is the model or its sidecar.
- `bin/` may import `src/index.js`, its own files, `eventline-axi/parser`, `eventline-axi/node` and Node built-ins; `test/dependencies.test.js` enforces it.
- `fileDocumentStore` is removed, since the CLI was its only user; `documentStore` and `webDocumentStore` stay (ADR-0013).
- The package is renamed `archline-axi`, version 0.1.0, still private until it is published; the app and productline import it by that name.
- Errors exit by one table: 1 for the user's model or text, 2 for a bad command line, 74 for a system error reading or writing a file, 70 for anything else.

## Consequences

- Constitution principle III is amended to allow these imports, reads and the write (2.3.0).
- An agent can go from a model to a document the app opens without the app.
- Reading a saved document back, as `edit-arch --state` and `view` did, is no longer possible from the command line; the app opens `export`'s output.
