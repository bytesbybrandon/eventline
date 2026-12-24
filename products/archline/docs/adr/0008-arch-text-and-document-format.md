# ADR-0008: The .arch text holds architecture choices; documents save facts only

Status: accepted (2026-12-17), amended 2026-12-17 (version 6); the format part is superseded by ADR-0020 (2026-12-23)

## Context

The Dyad workbench engine grew style, grouping and scaling choices, first as document fields and then as `.arch` text.
It saved both the text and the fields derived from it, so a saved file could disagree with itself.
archline is unreleased, and no saved document needs to survive.

## Decision

- The `.arch` text is the source of truth for style, service groupings and fixed instance counts.
- UI and API choices are written into the text as line edits that keep the rest of it, comments included.
- Mode, persistence, topology, groupings and scaling are derived from the text in memory and never saved.
- A saved document holds `version`, `arch`, `draft` (with the imported model's source text), `requirements` and `positions`, and nothing else; `encodeDocument` writes it and `decodeDocument` refuses any other field.
- The format is version 6 (from 2026-12-17, when the saved draft began carrying facts instead of pre-wired arrows; version 5 before that); every other version is refused, with no upgrade code.
- `eventline-axi` is pinned to an exact version (1.22.0), and the vendored browser bundle is tested to parse every fixture exactly as the package does.

## Consequences

- A document cannot disagree with its own text.
- Documents from earlier engines no longer open; that is acceptable before a release.
- Share links are larger because they carry the model's source text, so the site allows links up to 32k characters.
- Upgrading eventline is a deliberate change with its own PR, not a range resolution.
