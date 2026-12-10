# Test Strategy: archline

## Scope

- Domain/reducer/mapping: Node built-in test runner (`node --test`).
- UI: manual smoke in browser (baseline, apply event, import DSL, trace, share/export/import).
- CI: GitHub Actions runs `npm test` on push/PR.

## Rules

- Reducer is pure/deterministic: same input => same output.
- Requirement events validated before state mutation; invalid params throw/reject.
- Import treats DSL as untrusted input; no eval.
- Add regression test for every defect.
