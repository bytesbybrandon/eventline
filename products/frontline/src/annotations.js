// The @front annotations as data, which front.js reads and an editor can offer (spec 079, "An extension's annotations"). This file imports nothing.
// on: the kernel's kinds. form: what follows the name, with | where the value goes, '' when it takes nothing. values: fixed words, or where the words come from:
// refusals (the command's codes) or text.
export const ANNOTATIONS = [
  { namespace: 'front', name: 'message', on: ['command'], form: '(|)', about: 'The words a person sees when the command refuses with this code.', values: 'refusals' },
  { namespace: 'front', name: 'empty', on: ['view'], form: '("|")', about: 'The words a list shows when it has no rows.', values: 'text' },
];
