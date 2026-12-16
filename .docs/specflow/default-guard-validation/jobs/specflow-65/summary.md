# specflow run: default-guard-validation

- Process: sdd
- Request: Validate duplicate defaults, non-final defaults and empty command guards

## Problem

The checker only asks whether some default exists, allowing structurally contradictory branch lists.

Reproduced against main at &#x60;e963409eb72c29ee133ac959368a2724eab3f81f&#x60; (eventline-axi 1.8.1), Node 22.23.3, Linux, on 2026-11-24.

## Minimal reproduction

Save as &#x60;repro.dsl&#x60;:

&#x60;&#x60;&#x60;eventline
user -&gt; choose(id) --[default]--&gt; [choice-made { id }] --[default]--&gt; [other-made { id }] --[later]--&gt; [later-made { id }]
&#x60;&#x60;&#x60;

&#x60;&#x60;&#x60;bash
node bin/eventline-axi validate repro.dsl -f json
node bin/eventline-axi diagram eventmodel repro.dsl -f mermaid
&#x60;&#x60;&#x60;

## Actual

The model parses and &#x60;validate&#x60; exits 0 with only command-inputs, unknown-actor and boundaries information findings.
There is no finding for two defaults or for the guarded branch after the defaults.
The sibling forms &#x60;--[]--&gt; [choice-made]&#x60; and two identical &#x60;--[small]--&gt;&#x60; guards also parse without a branch-structure finding.

## Expected

Report duplicate defaults, a default before another outcome, and empty guards.
Report exact duplicate guards where they express competing outcomes, without attempting to solve arbitrary predicates.

## Proposed fix direction

Add structural branch checks at the command/variant grouping boundary and give findings their branch lines.
Preserve the documented repeated actor/name variant feature, deciding explicitly how defaults across variants are handled.
Keep these checks separate from any future always-edge semantics in #57.

## Relevant source

- [lib/rules/core.js:73](https://github.com/bytesbybrandon/eventline/blob/e963409eb72c29ee133ac959368a2724eab3f81f/lib/rules/core.js#L73)
- [lib/parser.js:372](https://github.com/bytesbybrandon/eventline/blob/e963409eb72c29ee133ac959368a2724eab3f81f/lib/parser.js#L372)
- [docs/LANGUAGE.md:67](https://github.com/bytesbybrandon/eventline/blob/e963409eb72c29ee133ac959368a2724eab3f81f/docs/LANGUAGE.md#L67)


- Feature directory: specs/039-default-guard-validation
- Convergence rounds: 0
