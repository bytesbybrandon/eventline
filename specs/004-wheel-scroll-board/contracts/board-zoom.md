# Contract: Board Wheel Scroll

- Focused board + wheel => scroll board (overflow-aware), not page.
- Ctrl/Cmd+wheel => zoom only.
- Unfocused board => no interception.
- deltaMode respected; clamp at bounds.
- Axis locked per gesture burst (~150ms reset).
