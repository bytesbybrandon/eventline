# specflow run: start-at-100-zoom

- Process: sdd
- Request: Start diagrams at 100% zoom instead of fit. GitHub issue 73: https://github.com/bytesbybrandon/eventline/issues/73. The diagram board starts in fit mode, which shrinks larger models until they are hard to read. Start new views at 100% zoom instead, so the diagram is legible by default. Keep fit available through the existing fit button and the 0 key. The zoom badge should show 100% on load. Small diagrams that already fit may still be preferable in fit mode; scope that decision in the spec.
- Feature directory: specs/002-start-at-100-zoom
- Convergence rounds: 0
