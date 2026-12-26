'use strict';

// Keyboard and data-state tests for the editor's autocomplete popup and editing help (site/app/editor.js).
// A small fake DOM stands in for the browser: just what editor.js touches, with execCommand editing the textarea's value.
const test = require('node:test');
const assert = require('node:assert/strict');
const { parse, EXPLANATIONS } = require('../lib');

class El {
  constructor(tag) { Object.assign(this, { tag, attrs: {}, style: {}, children: [], listeners: {}, hidden: false, textContent: '' }); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...xs) { this.children.push(...xs); }
  replaceChildren() { this.children = []; }
  remove() {}
  scrollIntoView() {}
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  removeEventListener(t, f) { this.listeners[t] = (this.listeners[t] || []).filter((g) => g !== f); }
  dispatch(t, ev = {}) { for (const f of [...(this.listeners[t] || [])]) f(ev); }
}

global.window = global;
global.getComputedStyle = () => ({ lineHeight: '20px' });
global.document = {
  activeElement: null,
  createElement: (tag) => new El(tag),
  execCommand(cmd, ui, text) {
    const ta = document.activeElement;
    const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
    const ins = cmd === 'insertText' ? text : '';
    ta.value = v.slice(0, s) + ins + v.slice(e);
    ta.setSelectionRange(s + ins.length, s + ins.length);
    ta.dispatch('input', {});
  },
};
window.EventlineComplete = require('../site/app/complete.js');
window.EventlineEditing = require('../site/app/editing.js');
require('../site/app/editor.js');

const MODEL = 'user -> addItem(cartId) in Cart(cartId)\n  --[default]--> [item-added { cartId }]\nuser -> removeItem(cartId) in Cart(cartId)\n  --[default]--> [item-removed { cartId }]\n';

function setup(value = '', caret = value.length, model = parse(MODEL), parseText = null) {
  const host = new El('div');
  const ta = new El('textarea');
  Object.assign(ta, { parentNode: host, value, readOnly: false, selectionStart: caret, selectionEnd: caret });
  ta.setSelectionRange = (s, e) => { ta.selectionStart = s; ta.selectionEnd = e; };
  ta.focus = () => { document.activeElement = ta; };
  ta.focus();
  window.eventline = { parse: parseText || (() => model) }; // the names of the model, whatever the text says
  const ed = window.EventlineEditor.attach(ta, () => model);
  const pop = host.children[0];
  const key = (k, mods = {}) => {
    const ev = { key: k, keyCode: 0, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; }, ...mods };
    ta.dispatch('keydown', ev);
    return ev;
  };
  return { ta, pop, ed, key, open: () => ta.attrs['aria-expanded'] === 'true' };
}

test('ctrl+space opens the popup and arrows move the active option', () => {
  const { ta, pop, key, open } = setup('item');
  assert.equal(open(), false);
  assert.equal(key(' ', { ctrlKey: true }).prevented, true);
  assert.equal(open(), true);
  assert.equal(pop.hidden, false);
  const n = pop.children.length;
  assert.ok(n > 1);
  assert.equal(ta.attrs['aria-activedescendant'], undefined, 'none is chosen where the word may be a new name');
  assert.equal(key('ArrowDown').prevented, true);
  assert.equal(ta.attrs['aria-activedescendant'], `${pop.id}-0`);
  key('ArrowDown');
  assert.equal(ta.attrs['aria-activedescendant'], `${pop.id}-1`);
  assert.equal(pop.children[1].attrs['aria-selected'], 'true');
  key('ArrowUp'); key('ArrowUp');
  assert.equal(ta.attrs['aria-activedescendant'], `${pop.id}-${n - 1}`, 'up from the first option wraps to the last');
});

test('tab or enter accepts the active option, and escape closes without editing', () => {
  for (const k of ['Tab', 'Enter']) {
    const { ta, pop, key, open } = setup('item-a');
    key(' ', { ctrlKey: true });
    const first = pop.children[0].children[0].textContent;
    if (k === 'Enter') key('ArrowDown');
    assert.equal(key(k).prevented, true);
    assert.equal(open(), false);
    assert.equal(ta.value, first);
    assert.equal(ta.attrs['aria-activedescendant'], undefined);
  }
  const { ta, key, open } = setup('item');
  key(' ', { ctrlKey: true });
  const esc = key('Escape');
  assert.deepEqual([esc.prevented, esc.stopped, open(), ta.value], [true, true, false, 'item']);
});

test('where the word may be a new name, enter is a new line until an arrow chooses, and no option is announced', () => {
  const { ta, pop, key, open } = setup('user -> x(cartId)\n  --[default]--> [\n    item', undefined);
  ta.dispatch('input', {});
  assert.equal(open(), true);
  assert.equal(ta.attrs['aria-activedescendant'], undefined);
  assert.ok(pop.children.every((li) => li.attrs['aria-selected'] === 'false'));
  key('Enter');
  assert.equal(open(), false);
  assert.match(ta.value, /item\n\s*$/);

  const up = setup('user -> x(cartId)\n  --[default]--> [item');
  up.ta.dispatch('input', {});
  up.key('ArrowUp');
  assert.equal(up.ta.attrs['aria-activedescendant'], `${up.pop.id}-1`, 'up from none goes to the last');
  up.key('Enter');
  assert.match(up.ta.value, /\[item-removed$/);
});

test('where only a known name fits, enter takes the first option at once', () => {
  const { ta, pop, key } = setup('user -> x(cartId) in C', undefined, parse(`boundary Cart(cartId)\n${MODEL}`));
  ta.dispatch('input', {});
  assert.equal(ta.attrs['aria-activedescendant'], `${pop.id}-0`);
  key('Enter');
  assert.match(ta.value, / in Cart\(cartId\)$/);
});

test('with the popup open, modified enter and other keys pass through to the textarea', () => {
  const { ta, key, open } = setup('item');
  key(' ', { ctrlKey: true });
  assert.equal(key('Enter', { shiftKey: true }).prevented, false);
  assert.equal(key('Tab', { ctrlKey: true }).prevented, false);
  assert.equal(key('x').prevented, false);
  assert.equal(open(), true);
  assert.equal(ta.value, 'item');
});

test('keys an input method is composing are left alone', () => {
  const { ta, key } = setup('a {', 3);
  assert.equal(key('Enter', { isComposing: true }).prevented, false);
  assert.equal(key('Enter', { keyCode: 229 }).prevented, false);
  assert.equal(ta.value, 'a {');
});

test('enter, tab, backspace and brackets edit the text in one undo step each', () => {
  let s = setup('a {', 3);
  assert.equal(s.key('Enter').prevented, true);
  assert.equal(s.ta.value, 'a {\n  ');
  s = setup('a', 1);
  s.key('Tab');
  assert.equal(s.ta.value, 'a  ');
  s = setup('()', 1);
  s.key('Backspace');
  assert.equal(s.ta.value, '');
  s = setup('', 0);
  s.key('(');
  assert.deepEqual([s.ta.value, s.ta.selectionStart], ['()', 1]);
  s.key(')');
  assert.deepEqual([s.ta.value, s.ta.selectionStart], ['()', 2], 'typing the closer steps over it');
});

test('editing help stays out of the way of shortcuts, read-only text and plain keys', () => {
  let s = setup('a {', 3);
  for (const mods of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { shiftKey: true }]) assert.equal(s.key('Enter', mods).prevented, false);
  assert.equal(s.key('Backspace', { shiftKey: true }).prevented, false);
  assert.equal(s.key('x').prevented, false);
  assert.equal(s.key('Shift').prevented, false);
  assert.equal(s.ta.value, 'a {');
  s = setup('a {', 3);
  s.ta.readOnly = true;
  assert.equal(s.key('Enter').prevented, false);
  assert.equal(s.key(' ', { ctrlKey: true }).prevented, true);
  assert.equal(s.open(), false, 'read-only text never opens the popup');
});

test('escape then tab lets focus leave the editor, but a later tab indents', (t) => {
  let now = 10000;
  t.mock.method(Date, 'now', () => now);
  const { ta, key } = setup('a', 1);
  key('Escape');
  now += 1000;
  assert.equal(key('Tab').prevented, false);
  assert.equal(ta.value, 'a');
  key('Escape');
  now += 2000;
  assert.equal(key('Tab').prevented, true);
  assert.equal(ta.value, 'a  ');
});

test('destroy removes the key handler and the combobox attributes', () => {
  const { ta, ed, key } = setup('a {', 3);
  ed.destroy();
  assert.equal(key('Enter').prevented, false);
  assert.equal(ta.attrs.role, undefined);
});

test('the popup closes on caret moves, blur and a model swap, and follows the text when it scrolls', () => {
  const { ta, pop, key, open } = setup('item');
  key(' ', { ctrlKey: true });
  ta.dispatch('scroll');
  assert.equal(open(), true);
  assert.match(pop.style.top, /px$/);
  ta.dispatch('keyup', { key: 'x' });
  assert.equal(open(), true);
  ta.dispatch('keyup', { key: 'ArrowLeft' });
  assert.equal(open(), false);
  for (const t of ['blur', 'eventline:replaced']) {
    key(' ', { ctrlKey: true });
    ta.dispatch(t);
    assert.equal(open(), false, t);
  }
  ta.dispatch('scroll');
  assert.equal(open(), false);
});

test('typing opens the popup unless an input method is composing', () => {
  const { ta, open } = setup('item');
  ta.dispatch('input', { isComposing: true });
  assert.equal(open(), false);
  ta.dispatch('input', {});
  assert.equal(open(), true);
});

test('a text that never parsed offers the names of its other statements, and another model\'s names are gone (spec 079 row 11)', () => {
  const { ta, pop, key, open } = setup(`boundary Cart(cartId)\n${MODEL}user -> clearCart(cartId) in C`, undefined, null, parse);
  key(' ', { ctrlKey: true });
  assert.deepEqual(pop.children.map((li) => li.children[0].textContent), ['Cart(cartId)']);
  assert.equal(pop.children[0].children[1].textContent, 'boundary, line 1');
  ta.dispatch('eventline:replaced');
  ta.value = 'user -> clearCart(cartId) in C';
  ta.setSelectionRange(ta.value.length, ta.value.length);
  key(' ', { ctrlKey: true });
  assert.equal(open(), false);
});

test('an option with a sentence has it as its description, apart from its name (spec 079 FR-010, FR-030)', () => {
  const { ta, pop } = setup('user -> go() @po');
  window.eventline.EXPLANATIONS = EXPLANATIONS;
  ta.dispatch('input', {});
  const [li] = pop.children, [name, kind, about] = li.children;
  assert.deepEqual([name.textContent, kind.textContent, about.textContent], ['position', 'annotation', EXPLANATIONS.annotations.position]);
  assert.deepEqual([li.attrs['aria-describedby'], about.attrs['aria-hidden'], kind.attrs['aria-hidden']], [about.id, 'true', undefined]);
});

test('after an annotation with brackets is accepted, its words are offered at once', () => {
  const { ta, pop, key, open } = setup('user -> go() @spl');
  ta.dispatch('input', {});
  key('Tab');
  assert.equal(ta.value, 'user -> go() @split()');
  assert.deepEqual(pop.children.map((li) => li.children[0].textContent), ['refuse', 'accept']);
  key('Tab');
  assert.deepEqual([ta.value, open()], ['user -> go() @split(refuse)', false]);
});

// Typed key by key, as a person does: each opener brings its closer, and the closer typed over it must not double.
const PAIRS = `${MODEL}Carts -> restock(cartId) @position @slice("shop")\n  --[default]--> [item-added { cartId }]\n`;
for (const [typed, close, rest] of [
  ['  --[default]--> [item-added @', ']', ''],
  ['  --[default]--> [item-added { cartId }@', ']', ''],
  ['  --[default]--> [item-added { car', '}', ']'],
  ['user -> addItem(cartId) @split(', ')', ''],
  ['readmodel V(cartId) = [item-added*(cartId)] => { n: count(item-added*(cartId)) } @awaits(', ')', ''],
  ['user -> addItem(cartId) @slice("', '"', ')'],
  ['user -> addItem(cartId) @trigger(type="', '"', ')'],
]) {
  test(`with the list open, ${close} typed after ${typed} is there once`, () => {
    const s = setup(PAIRS, PAIRS.length, parse(PAIRS), parse);
    const type = (ch) => { if (!s.key(ch).prevented) document.execCommand('insertText', false, ch); };
    for (const ch of typed) type(ch);
    assert.equal(s.open(), true, 'the list is open');
    type(close);
    assert.equal(s.ta.value.slice(PAIRS.length), typed + close + rest);
  });
}

test('Backspace takes both brackets of an empty pair while the list is open', () => {
  const s = setup(PAIRS, PAIRS.length, parse(PAIRS), parse);
  for (const ch of 'user -> addItem(cartId) @split(') if (!s.key(ch).prevented) document.execCommand('insertText', false, ch);
  assert.equal(s.open(), true);
  s.key('Backspace');
  assert.equal(s.ta.value.slice(PAIRS.length), 'user -> addItem(cartId) @split');
});
