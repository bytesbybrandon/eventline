// The one live example on the docs page: three versions of the billing model, and what each does to a cache on OverdueInvoices.
import { architectureSvg, light, paint, read, reveal, start } from '../shared.js';

const $ = (id) => document.getElementById(id);
const NAME = 'OverdueInvoices';
const NEW_NAME = 'LateInvoices';
const EDITS = {
  'as-is': (text) => text,
  half: (text) => text.replace(/(readmodel OverdueInvoices.*)\]/, '$1'),
  renamed: (text) => text.replaceAll(NAME, NEW_NAME),
};

let example;
let r; // the last version that could be read

function show(edit) {
  const text = EDITS[edit](example);
  r = read(example); // what the half-typed version falls back to
  let behind = false;
  try {
    r = read(text);
  } catch {
    behind = true;
  }
  const name = r.els.has(NAME) ? NAME : NEW_NAME;
  const found = name === NAME;
  const line = text.split('\n').find((l) => l.includes(`readmodel ${edit === 'renamed' ? NEW_NAME : NAME}`));
  $('try-line').innerHTML = paint(line.trim(), r);
  $('try-arch').innerHTML = `<div inert>${architectureSvg(r, new Set([NAME]))}</div>`;
  light($('try-arch'), name);
  reveal($('try-arch'), name);
  $('try-choice').textContent = found ? 'Applied' : 'Names nothing in the model';
  $('try-choice').className = found ? '' : 'is-lost';
  if (behind) $('try-told').textContent = 'A closing bracket is missing, so Architecture is behind. It shows the last version that could be read, and the choice stays.';
  else if (found) $('try-told').textContent = 'The cache is drawn beside the read models.';
  else $('try-told').textContent = 'The read model has its new name and no cache. The choice is kept and flagged until you change it.';
}

$('pick').addEventListener('change', (ev) => {
  if (example) show(ev.target.value);
});

start().then((text) => {
  example = text;
  show($('pick').querySelector(':checked').value);
}).catch((err) => { $('try-line').textContent = `The example could not load (${err.message}).`; });
