'use strict';

/* Just enough DOM to mount site/playground.js in node:vm and watch what it draws and which scripts it asks for (#196).
 * Elements are plain objects; a selector on the root returns one element per selector, made on first use. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const site = path.join(__dirname, '..', '..', 'site');
const KINDS = ['eventmodel', 'context', 'containers', 'dataflow', 'deployment', 'contextmap', 'flow'];

function el(tag = 'div', props = {}) {
  const attrs = new Map();
  const classes = new Set();
  const on = {};
  const e = {
    tagName: tag.toUpperCase(), children: [], dataset: {}, style: {}, value: '', checked: false, disabled: false, hidden: false, title: '', className: '', ownText: '',
    classList: { add: (...c) => c.forEach((x) => classes.add(x)), remove: (...c) => c.forEach((x) => classes.delete(x)), toggle: (c, f) => ((f === undefined ? !classes.has(c) : f) ? classes.add(c) : classes.delete(c)), contains: (c) => classes.has(c) },
    get textContent() { return this.ownText + this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(''); },
    set textContent(v) { this.ownText = String(v); this.children = []; },
    get childElementCount() { return this.children.filter((c) => typeof c !== 'string').length; },
    append(...xs) { this.children.push(...xs); }, prepend(...xs) { this.children.unshift(...xs); }, appendChild(x) { this.children.push(x); return x; },
    replaceChildren(...xs) { this.ownText = ''; this.children = xs; }, before() {}, after() {}, remove() {},
    setAttribute: (k, v) => attrs.set(k, String(v)), getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null), hasAttribute: (k) => attrs.has(k), removeAttribute: (k) => attrs.delete(k), toggleAttribute() {},
    addEventListener(t, f) { (on[t] = on[t] || []).push(f); }, removeEventListener() {},
    fire(t, ev = {}) { for (const f of on[t] || []) f({ preventDefault() {}, stopPropagation() {}, target: e, currentTarget: e, ...ev }); },
    dispatchEvent(ev) { e.fire(ev.type, ev); return true; },
    click() { e.fire('click'); }, focus() {}, blur() {}, scrollIntoView() {}, scrollTo() {}, setSelectionRange() {}, setPointerCapture() {}, releasePointerCapture() {},
    querySelector: () => null, querySelectorAll: () => [], closest: () => null, contains: () => false, matches: () => false,
    getBoundingClientRect: () => ({ x: 0, y: 0, left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600 }),
    viewBox: { baseVal: { width: 800, height: 600 } },
    clientWidth: 800, clientHeight: 600, scrollLeft: 0, scrollTop: 0, scrollWidth: 800, scrollHeight: 600, offsetWidth: 800, offsetHeight: 600,
    ...props,
  };
  return e;
}

/* The text an element shows, with its children's. */
const text = (e) => (e ? e.textContent : '');

function playground({ withDiagrams = false } = {}) {
  const scripts = [];
  const head = el('head');
  head.append = (s) => scripts.push(s);
  const document = {
    head, body: el('body'), documentElement: el('html'),
    createElement: (t) => el(t), createElementNS: (_ns, t) => el(t), createTextNode: (t) => t, importNode: (n) => n,
    addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], activeElement: null,
  };
  const timers = [];
  const window = {};
  const sandbox = {
    window, document, console, Promise, TextEncoder, TextDecoder, btoa, atob, encodeURIComponent, decodeURIComponent, Event: class { constructor(type) { this.type = type; } },
    DOMParser: class { parseFromString(svg) { return { querySelector: () => null, documentElement: el('svg', { svgText: svg }) }; } },
    ResizeObserver: class { observe() {} }, IntersectionObserver: class { observe() {} },
    requestAnimationFrame: (f) => f(), cancelAnimationFrame() {},
    setTimeout: (f) => { timers.push(f); return timers.length; }, clearTimeout() {},
    localStorage: { getItem: () => null, setItem() {} }, history: { replaceState() {}, pushState() {} }, location: { hash: '', href: 'http://localhost/' },
    navigator: {}, matchMedia: () => ({ matches: false, addEventListener() {} }), getComputedStyle: () => ({}),
    URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, Blob: class { constructor(parts) { this.parts = parts; } },
  };
  sandbox.window = Object.assign(window, sandbox);
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(site, 'eventline.js'), 'utf8'), sandbox);
  if (withDiagrams) vm.runInContext(fs.readFileSync(path.join(site, 'diagrams.js'), 'utf8'), sandbox);
  vm.runInContext(fs.readFileSync(path.join(site, 'playground.js'), 'utf8'), sandbox);

  const parts = new Map();
  const part = (sel) => parts.get(sel) || parts.set(sel, el('div', { id: sel })).get(sel);
  const tabs = KINDS.map((kind) => el('button', { dataset: { kind } }));
  const profiles = ['core', 'eventmodeling', 'slicerm'].map((profile) => el('button', { dataset: { profile } }));
  const root = el('section', {
    querySelector: (sel) => part(sel),
    querySelectorAll: (sel) => (sel === '.pg__kind' ? tabs : sel === '.pg__check' ? profiles : []),
  });
  const api = window.EventlinePlayground;
  return {
    sandbox, window, api, root, scripts, timers, tabs, part,
    /* run the debounced redraws setText queued */
    flush() { while (timers.length) timers.shift()(); },
    /* the split file arrives (or a file that sets nothing, with set false) */
    load(set = true) { const s = scripts.shift(); if (set) vm.runInContext(fs.readFileSync(path.join(site, 'diagrams.js'), 'utf8'), sandbox); s.onload(); },
    fail() { scripts.shift().onerror(); },
    board: () => part('#pg-board'),
    issues: () => part('#pg-issues'),
    status: () => part('#pg-status'),
    tab: (kind) => tabs[KINDS.indexOf(kind)],
    text,
  };
}

/* Lets queued promise callbacks run. */
const settle = () => new Promise((r) => setImmediate(r));

module.exports = { playground, settle, el };
