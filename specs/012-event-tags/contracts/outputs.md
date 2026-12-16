# Contract: outputs

## `parse -f json` and `require('eventline').parse(text).toJSON()`

A tagged event:

```json
{ "name": "swiped-right", "declared": { "fields": ["swiperId", "targetId"], "line": 1, "context": null, "tags": [
  { "name": "pair", "expr": "sorted(swiperId, targetId)", "fields": ["swiperId", "targetId"] },
  { "name": "swiper", "expr": "swiperId", "fields": ["swiperId"] } ] } }
```

An untagged event has no `tags` key.

## `events`

When some event has tags, the columns are `name, emittedBy, consumedBy, declared, tags`, and `tags` reads `pair: sorted(swiperId, targetId), swiper: swiperId`, blank for an untagged event, in TOON, text and JSON.
Otherwise the columns are today's.

## `parse` (TOON and text)

When some event has tags, a `tags[n]{event,tags}` table follows the boundaries table and precedes the policies table.
Otherwise no table.

## `validate`

- `unsourced-tag-value`: `Tag "pair" on event "swiped-right" reads "matchId", which the event's field list does not have. Add it to the fields or change the tag.`
- `tags-on-recording`, declared event: `Event "swiped-right" has @tags where it is recorded; tags are read only from the declaration. Move them to "event swiped-right" (line 1).`
- `tags-on-recording`, undeclared event: `Event "swiped-right" has @tags where it is recorded; tags are read only from a declaration. Declare it: event swiped-right { ... } @tags(...).`
