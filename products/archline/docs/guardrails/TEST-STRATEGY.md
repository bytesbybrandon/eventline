# Test Strategy: archline

## Scope

- Engine, adapters and CLI: Node built-in test runner (`node --test`).
- UI: manual smoke in browser (import, edit the `.arch` text, toggle style, share and reopen) until the real UI has automated tests.
- CI: GitHub Actions runs `npm test` and the disclosure check on every pull request.

## Rules

- Behavior is pinned by recorded scenarios in `test/golden/archline.json`, which differs from Dyad's recording at `e073b39` (`test/golden/dyad-e073b39.json`) only where an owner decision of spec 009 Appendix B says so; a change to a recording lists each difference in its pull request.
- Recording every scenario twice must give identical results.
- Every node in every recording must trace to its style, the imported model, a draft service or a `.arch` line.
- Every command refusal has a test asserting its `BusinessError` code and that no event is recorded; no-op commands record nothing.
- Every adapter failure has a test asserting its `ServiceError` code, and every caught stray throw a test asserting `UnexpectedError`; the CLI tests assert the exit code of each kind (1, 74, 70) and that no stack trace is printed.
- The vendored eventline bundle must be the pinned release (checked by hash) and parse every fixture exactly as the package does.
- Import treats eventline text as untrusted input; no eval.
- Add a regression test for every defect.
- Fixtures and recordings are LF on every platform (`.gitattributes`).
