# Contract: `window.eventline` after #213

- `window.eventline.RULES`: every catalogue rule, in catalogue order, without `why`, `fix` and `example`; every other field and key order as in `lib`.
- `window.eventline.check(model, opts)`: same result as `lib`'s `check` for every profile.
- Every other export: unchanged.
- The rule text is read from `docs/RULES.md` (linked from each playground finding's "why") or `eventline-axi rules`; the browser has no copy.
