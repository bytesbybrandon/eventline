# Quickstart: Reject readmodel from [...] with a hint

From `products/eventline`, with the issue's repro in a scratch file (`readmodel from [ItemCount(listId)]`, then `-> counter -> recount(listId)`, after a command that records `item-added` and the `ItemCount` read model):

1. `node bin/eventline-axi validate repro.dsl` fails with `"readmodel from [...]" is not a statement` and the three forms, at the line of `readmodel`.
2. The same text with `view` in place of `readmodel` fails the same way, naming `view`.
3. Replacing the line with `from [ItemCount(listId)]` keeps the rest and validates; so do `item-added from [ItemCount(listId)]` and `every 1 hours` then `from [ItemCount(listId)]`.
4. `readmodel { listId } from [ItemCount(listId)] -> counter -> recount(listId)` still parses as a policy on an event called `readmodel`.
5. `npm test` from the repository root passes, and `node scripts/build-site.js` leaves `site/eventline.js` under 64,000 bytes gzip.
