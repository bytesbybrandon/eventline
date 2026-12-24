# ADR-0020: Documents save the model's source, and draft keys come from ids and contexts

Status: accepted (2026-12-23); supersedes the format part of ADR-0008

Spec: [specs/009-dyad-engine](../../specs/009-dyad-engine/spec.md)

## Context

Format 7 saved the translated draft, which is derived from the eventline source text, so a change to the translation could make a saved document disagree with its own model (#229).
Draft keys went by name alone, so a rename in eventline lost an element's position, and two read models or commands of one name in different contexts became one.

## Decision

- A saved document is `{ version: 7, arch, source, positions, history }`; `source` is the model's eventline text with its kind and name, and is null without a model (spec 009 B10).
- `decodeDocument(text, { parse })` and `decodeShare(hash, { parse })` translate the source again with the eventline parser passed in; a document with a model and no parser is a `parser-unavailable` ServiceError, and a source that no longer translates is `document-invalid`.
- The site, the CLI and every document store pass the parser in; a share link holds the same fields, so a text-only link opens.
- It stays version 7: no release fell between the formats, and archline keeps no upgrades.
- Draft keys are made only by `src/domain/keys.js` (FR-019): a read model with an `@id` is `el:read-model:#<id>`, else its name qualified with its context, such as `el:read-model:sales.order` (B8, B9).
- A read model or command is shown as `Order` while one place defines it and `Sales.Order` once two do; `.arch` accepts both, and a plain name that several contexts have is not used and gets the `name-ambiguous` warning (B8).
- The draft keeps facts (policies, command reads, each read model's events) and the domain derives the edges from them (`edgesOf`, spec 002 T002).

## Consequences

- Opening a document parses and translates its model, so it costs about as much as an import.
- Services, workers and actors still have name keys, since `scale`, `run`, `group`, `unit` and `primary` lines name them and their fields are keyed by name.
