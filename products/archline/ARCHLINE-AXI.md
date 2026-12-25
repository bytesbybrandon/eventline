# archline-axi

Agent-ergonomic CLI for archline.

Reads an eventline model and its `.arch` sidecar and prints the architecture archline derives from them, its findings and its headline numbers, as structured TOON output optimized for LLM agents.
It also writes the document archline's app opens.

## Install

```bash
npx -y archline-axi <model.dsl>
```

## Usage

```bash
# Home view: the model, its sidecar, the style, counts and what to run next
npx archline-axi shop.dsl

# With no argument, each .dsl file in the current folder, listed as its own model
npx archline-axi

# A folder is one model: every .dsl file in it, read together
npx archline-axi shop/

# Start the architecture text; it prints, so redirect it into the sidecar
npx archline-axi draft shop.dsl > shop.arch
npx archline-axi draft shop.dsl --mode request-response
npx archline-axi draft shop.dsl -f json     # {"arch": "..."}

# Check the .arch text against the model; exits 1 when a finding is an error, in every format
npx archline-axi check shop.dsl

# The architecture as nodes and edges
npx archline-axi graph shop.dsl

# Traffic, burst, availability, response time, zones, services, replicas, caches and queues
npx archline-axi metrics shop.dsl

# Every rule, keyed by id, with its severity, category and title (-f json adds why and fix)
npx archline-axi rules

# The document archline's app opens (format 7), on stdout or into a file
npx archline-axi export shop.dsl
npx archline-axi export shop.dsl -o shop.json

# The version, without loading anything else
npx archline-axi --version
```

## The model and its sidecar

A model is a `.dsl` file or a folder, read exactly as `eventline-axi` reads it.
Its architecture text lives beside it in a sidecar of the `arch` namespace:

- for `shop.dsl`, the sidecar is `shop.arch` in the same folder;
- for a folder model, it is the one `*.arch` file directly in the folder, not a dot file.

The sidecar is read with `\r\n` turned into `\n` and trailing blank lines dropped, as eventline-axi reads sidecars.
These are the files productline's "Files for the command line" download writes.
With no sidecar, every command uses archline's default text, and the home view says `arch: "(none, using the default)"`:

```
arch 1
uses style, deploy, data, ops, flow

style eda event-sourced monolith
```

A folder with more than one `*.arch` file is refused with exit 1, naming them, since one architecture text belongs to one model.
The language of `.arch` text is in [docs/design/archline-extension.md](docs/design/archline-extension.md).

## What check reports

`check` prints one row per finding, with `severity`, `rule`, `message` and the sidecar's `line`, which is blank for a finding about the whole design.
A line that names something the model lacks is an `unknown-reference` warning, and the line stays in the text.
An error in the text has rule `parse`, which `rules` does not list, since it is not one of archline's rules but the parser's.
Some errors depend on the model, such as `C: InvoiceStatus` when `InvoiceStatus` is a read model.
The parser stops at the first error, so fix it and run `check` again.

`graph`, `metrics` and `export` need text without an error.
When it has one, they print the error on stderr with a hint to run `check`, and exit 1.
The home view still shows the counts of findings, with `null` for nodes and edges.
The documents `export` writes have no positions and an empty timeline, so the same files always give the same document.

## Output formats

- `toon` (default) - Token-efficient structured output
- `json` - Full JSON
- `text` - Human-readable text

```bash
npx archline-axi graph shop.dsl -f json
```

Every command takes `-f, --format`, and any other value is refused with exit 2.
`graph -f json` prints `{ nodes, edges }` with every field archline computes, and `check -f json` prints the findings with their `namespace`, `tier`, `category` and `source`.
`draft` prints the text itself in TOON and text, and `{ "arch": ... }` in JSON.
`export` prints the document in every format; with `-o`, it prints `wrote` and `format` in the chosen format.

In TOON an empty table prints `name: 0 results`; in text it prints `name: (empty)`.
TOON strings are quoted and escaped by the TOON rules, so a TOON decoder reads every view, and hints are a TOON list of `- ` items.
Text prints each row, and an object, as one `key: value, key: value` line.

## Exit codes

| Code | Meaning |
|---|---|
| 0 | Success |
| 1 | The input is wrong: the model does not parse, an `@arch` annotation is refused, the `.arch` text has an error, a folder has no `.dsl` file or several `.arch` files |
| 2 | The command line is wrong: an unknown flag, command, format or mode, a flag with a missing or unexpected value, a missing or extra argument, or an `-o` that would overwrite the model or its sidecar; the valid ones are listed |
| 74 | A file cannot be read or written, a missing model included |
| 70 | A bug in archline-axi; please report it |

Errors go to stderr as `error: <message>`, followed by a `help` block when there is a next step.
The command line is checked before any model is read, so a bad flag exits 2 even when the model is broken.
A first argument that is not a command, not an existing path, has no `/` and does not end in `.dsl` is an unknown command.

## Use as a library

One package holds the CLI and the library, as for eventline-axi: the package entry is archline's engine, the same functions the CLI calls.

```js
import { importEventlineDsl, archReferences, parseArch, decodeDocument, project, metrics, encodeDocument, DOC_VERSION } from 'archline-axi';
```

They are pure, so they bundle for a browser.

## Design Principles

Follows the [AXI](http://axi.md) 10 principles for agent-ergonomic CLI:
- Token-efficient TOON output
- Minimal default schemas (3-4 fields)
- Pre-computed aggregates (counts)
- Definitive empty states
- Contextual disclosure (next-step hints)
- Content-first home view
- A fast `--version` (also `-v`)
