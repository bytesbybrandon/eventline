# Contract: archline library entry (`src/index.js`)

Exports: every name in spec Appendix B, plus `encodeDocument(doc) -> string`.

- `encodeDocument` writes only the saved fields of [data-model.md](../data-model.md).
- `decodeDocument(text)` and `decodeShare(hash)` return `{ ok: true, value: doc }` or `{ ok: false, error: { kind: 'BusinessError', code, message, details } }` with `document-unreadable`, `document-version-unsupported` or `document-invalid`.
- Every `createArchline` handler returns the next in-memory document or a typed rejection with an Appendix A code.
- Pure except `systemClock` and `uuidv7Ids`.
