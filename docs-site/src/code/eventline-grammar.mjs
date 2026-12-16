// The docs grammar: eventline.tmLanguage.json plus its two keyword patterns, built from lib/keywords.js.
// The JSON file lacks those two `match` values, so load the grammar from here, never from the file alone.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lib = createRequire(import.meta.url)(path.join(here, '..', '..', '..', 'products', 'eventline', 'lib', 'index.js'));
const base = JSON.parse(readFileSync(path.join(here, 'eventline.tmLanguage.json'), 'utf8'));
const isEvent = (k) => k.word === 'event';

/* `event` has its own rule with no name capture, so an event name keeps its event color. */
export const grammar = {
  ...base,
  repository: {
    ...base.repository,
    declaration: { match: `${lib.declarationPattern(lib.KEYWORDS.filter((k) => !isEvent(k)))}(?:\\s+([A-Za-z_][\\w]*))?`, ...base.repository.declaration },
    eventDeclaration: { match: lib.declarationPattern(lib.KEYWORDS.filter(isEvent)), ...base.repository.eventDeclaration },
  },
};
