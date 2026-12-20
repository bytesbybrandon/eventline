# Data Model: Flows

## Flow

`{ name, description, steps, line, endLine }` in `model.flows`, in written order.

- `name`: `[A-Za-z_][\w-]*`, unique among flows (parse error otherwise), never `from`.
- `description`: the string after the name, unquoted, or null.
- `steps`: at least one (parse error otherwise), in written order, repeats allowed.
- `line`, `endLine`: the `flow` line and the closing `}` line.
- Written outside any context (parse error otherwise); belongs to no context.

## Step

`{ name, kind, context, line }`.

- `name`: as written.
- `line`: the step's own line.
- `kind`: `command`, `view` or `policy` when the name resolves to exactly one element; null otherwise.
- `context`: that element's context, or null at the top level; null when unresolved.
- Non-enumerable, for the check only: `problem` (`unknown` or `ambiguous`) and the matching elements.

## Element (resolution target)

One per distinct (kind, name, context):

- a command: every block of that name in one context, or at the top level;
- a command known only as a policy rule's target, in the running policy's context;
- a read model: every definition of that name in one context, or at the top level;
- a named policy.

Two elements with one name make that name ambiguous.

## Connection

Between consecutive resolved steps A and B: a list of `{ label, boxes }`, empty for a gap.
`label` is an event name, a policy name or label, `reads` or `runs`; `boxes` are board ids on the path.
The rules are the spec's FR-005 table; "nothing triggers" is FR-019.

## Findings

- `flow-step` (core, error, references) at the step's line.
- `flow-gap` (core, warn, triggers) at the later step's line; one per gap.

## Flow diagram graph

`{ title, subtitle, direction: 'LR', nodes, edges, groups }`; nodes `flow:<Name>:<position>` (from 1), groups `flow:<Name>`, edges only between connected steps; `NO_FLOWS` error when there is no flow.

## State

Text, then `parse` (grammar and placement errors), then `finalize` (resolution), then `check` (findings) and `render` (diagram and links); nothing is stored between calls.
