# Test Strategy: archline

## Scope

- Engine, adapters and CLI: Node built-in test runner (`node --test`).
- Browser app: Playwright specs in `app/e2e/` against the production build, with the accessibility and pixel checks (spec 010).
- CI: GitHub Actions runs `npm test`, the `archline app` job and the disclosure check on every pull request.

## Rules

- Behavior is pinned by recorded scenarios in `test/golden/archline.json`, which differs from Dyad's recording at `e073b39` (`test/golden/dyad-e073b39.json`) only where an owner decision of spec 009 Appendix B says so; a change to a recording lists each difference in its pull request.
- Recording every scenario twice must give identical results.
- Every node in every recording must trace to its style, the imported model, a draft service or a `.arch` line.
- Every command refusal has a test asserting its `BusinessError` code and that no event is recorded; no-op commands record nothing.
- Every adapter failure has a test asserting its `ServiceError` code, and every caught stray throw a test asserting `UnexpectedError`; the CLI tests assert the exit code of each kind (1, 74, 70) and that no stack trace is printed.
- The app pins `eventline-axi` exactly as the engine does (`test/dependencies.test.js`).
- Import treats eventline text as untrusted input; no eval.
- Pixel checks allow 0 differing pixels outside the masks listed under Pixel check masks in [spec 010](../../specs/010-archline-ui/spec.md), each with its reason; masked drawings are compared with archline's own references (spec 010 decision 10).
- Add a regression test for every defect.
- Fixtures and recordings are LF on every platform (`.gitattributes`).
