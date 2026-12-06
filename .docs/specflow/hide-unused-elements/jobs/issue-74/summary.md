# specflow run: hide-unused-elements

- Process: sdd
- Request: Hide unused elements by default, with an opt-in show-unused toggle. GitHub issue 74: https://github.com/bytesbybrandon/eventline/issues/74. The board draws every declared element, including read models that nothing reads. A read model that no command reads with from [...], no policy reads or starts from, and no @trigger reaches adds clutter. Hide these by default, add a checkbox to show unused elements, cascade to events and actors whose only consumers are hidden, keep arrows hidden with their target, and decide whether a fully unconsumed event stays visible and whether the system context view and CLI output are affected.
- Feature directory: specs/001-hide-unused-elements
- Convergence rounds: 0
