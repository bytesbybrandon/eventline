# Contract: `@productline/kernel` API

Shapes are in [data-model.md](../data-model.md); messages and behaviour are in [spec.md](../spec.md) (FR numbers below).

## Entries

| Subpath | Exports | Pure |
|---|---|---|
| `@productline/kernel` | everything below except `conformance` and the example | yes |
| `@productline/kernel/id-form` | `ID`, `isId` | yes, requires nothing |
| `@productline/kernel/nearest` | `distance`, `nearest` | yes, requires nothing |
| `@productline/kernel/example` | the example extension definition (FR-016) | yes |
| `@productline/kernel/conformance` | `conformance` (FR-015) | no, Node only |

## `@productline/kernel`

| Export | Signature | Spec |
|---|---|---|
| `ids.ID` | `RegExp` `^[a-z][a-z0-9-]{0,63}$` | FR-003 |
| `ids.isId` | `(s) => boolean` | FR-003 |
| `ids.KINDS` | frozen list of the nine kinds | FR-004 |
| `ids.elementKey` | `({ kind, name, id? }) => string` | FR-004 |
| `ids.createIndex` | `(elements) => { resolve(text, kinds?) => { key } or { finding }, keyOf(element) => { key } or { finding } }` | FR-005 |
| `defineExtension` | `(def) => frozen def`, throws `KernelError` | FR-006 |
| `createRegistry` | `(extensions, { host }?) => registry`, throws `KernelError` | FR-007, FR-007a |
| `runCarrier` | `(registry, namespace, carrier, input, { model, index, file, line }) => { entries, findings }` | FR-009 |
| `buildOverlay` | `(namespace, entries) => { overlay, sources, findings }` | FR-009a |
| `createView` | `(registry, namespace, { model, overlays }) => view` | FR-010 |
| `runRules` | `(registry, { model, overlays, profiles? }) => findings` | FR-010a |
| `TIERS`, `SEVERITIES` | frozen lists | FR-011 |
| `finding` | `(fields) => finding`, throws `KernelError` | FR-012 |
| `acceptRule` | `(text) => { namespace, rule } or null` | FR-012 |
| `canAccept` | `(finding) => boolean` | FR-012 |
| `KernelError` | `class extends Error { findings }` | FR-012 |
| `createSourceMap` | `() => { add(origin, { line, count, file, fileLine }), locate(origin, line, endLine?) }` | FR-013 |
| `resolveProfiles` | `(registry, names) => { names, active(ns, rule), severity(ns, rule) }`, throws `KernelError` | FR-014 |

`overlays` everywhere is `{ namespace: overlay }`.

## `@productline/kernel/conformance`

`conformance({ file, host?, requires?, samples })`, where `host` is `true` (file is the host definition) or the module file of a host definition, returns nothing on success and throws `AssertionError` naming the check (`namespacing`, `isolation`, `determinism`, `carrier equivalence`, `purity`) and the offending part.
`samples`: `{ model, elements, inline, block, sidecar, overlays }`.

## Stability

This is the contract #157 to #161 build on; a change to a name, a signature or a message is a breaking change of the kernel.
