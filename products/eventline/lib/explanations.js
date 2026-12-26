'use strict';

/* One sentence for each keyword and annotation: what it is for. The only place they are written (spec 079 FR-011):
   the editors show them beside a suggestion, and scripts/build-words-doc.js writes them into docs/LANGUAGE.md.
   Apart from lib/keywords.js, so an editor can load them after its page. */
const EXPLANATIONS = Object.freeze({
  keywords: Object.freeze({
    system: 'The system being modelled, and what is outside it.',
    context: 'A part of the model with its own names.',
    actor: 'Someone who starts commands.',
    service: 'A component, inside the system or outside it.',
    worker: 'A processor that policies run.',
    boundary: 'The scope in which a decision stays consistent.',
    readmodel: 'Data folded from events: what a screen shows or a query returns.',
    view: 'Data folded from events: what a screen shows or a query returns.',
    scenario: 'An example of what the command or read model above it does.',
    policy: 'A named reaction: when something happens, a worker runs a command or records events.',
    event: 'An event and its fields, declared once.',
    every: 'A policy that runs at an interval.',
    cron: 'A policy that runs at set times.',
    extension: 'Facts for another tool, which eventline keeps and does not read.',
    flow: 'Steps that together make one complete idea, across contexts.',
    from: 'A policy that starts whenever a read model changes.',
  }),
  annotations: Object.freeze({
    accept: 'The team keeps what a rule reports here, and why.',
    append: 'What the write is checked against: a tag, an alias, an event or the boundary.',
    awaits: 'A query can carry the position of these commands\' writes, and waits until the read model has reached it.',
    confidence: 'How certain this recording is.',
    conflict: 'What the command does when its write fails: try again, or fail.',
    correlate: 'The field that ties an outside fact to something in this system.',
    dedupe: 'The field that tells a repeat of an outside fact from a new one.',
    description: 'Free text about the element.',
    eventual: 'Any lag is acceptable for this read.',
    fresh: 'The read may lag by at most this long.',
    hotspot: 'A question the model does not answer yet.',
    id: 'A stable name, so a tool finds the element again after a rename.',
    link: 'What this box opens: another diagram, or an address.',
    note: 'Free text that diagrams show as a tooltip.',
    optional: 'The read may find nothing the first time.',
    planned: 'Decided, but not built.',
    position: 'The write returns its position in the store.',
    projection: 'Other parts of the model read it, and no screen shows it.',
    query: 'How the read model is read, and whether it gives one row, a list or a page.',
    returns: 'What the caller receives from the write.',
    slice: 'The unit of delivery this belongs to.',
    source: 'The outside system this command translates from.',
    split: 'What writes do while regions cannot reach each other.',
    state: 'Work backed by stored state.',
    story: 'The story this belongs to, for tools that track slices.',
    strong: 'The read must see every committed write.',
    tags: 'The tags a query can find this event by.',
    time: 'How time windows are measured here.',
    trigger: 'The screen, endpoint, command line or agent that reaches this.',
    update: 'Whether it is updated in the same write as its events, or after it.',
  }),
});

module.exports = { EXPLANATIONS };
