# Frontend Guardrail: archline

## UI shape

- Browser-first, static app (eventline-style).
- Main layout: diagram canvas + requirement-event panel + import/trace panel.
- Baseline visible on load. Actions visible: record a requirement, reset, import, share/export.

## Interaction

- Drag nodes; auto-layout available; snap toggle on/off.
- Clicking arch node shows eventline source refs; clicking eventline entity highlights arch nodes.
- Errors inline (parse/invalid params); no silent failure.

## Visual

- Reuse eventline visual language where practical (clean, dark/light neutral, readable).
- C4-ish labels optional; no required C4 jargon.
- Keyboard/focus for controls; canvas has non-drag alternatives for MVP.
