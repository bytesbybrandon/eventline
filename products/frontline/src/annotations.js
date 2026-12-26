// The annotations of the front namespace, as data: what each goes on, how it is written, one sentence for it, and where its values come from
// (spec 079 FR-024). front.js reads its names and places from here, and editors offer them. This file imports nothing, so an editor can load it alone.
export const NAMESPACE = 'front';
export const ANNOTATIONS = [
  { name: 'message', on: ['command'], form: '(|)', about: 'What a refused person reads, in words, for each refusal code.', values: 'refusals' },
  { name: 'empty', on: ['view'], form: '("|")', about: 'What a person reads when the list has no rows.', values: 'text' },
].map((a) => ({ namespace: NAMESPACE, ...a }));
