import { createArchline, movePosition, clearPositions, project, metrics, REQUIREMENTS, requirementNames, importEventlineDsl, systemClock, uuidv7Ids, encodeDocument, encodeShare, decodeShare, decodeDocument, webDocumentStore, serviceError, unexpectedError } from '../src/index.js';

const STORAGE_KEY = 'archline.document';
// The only use of browser storage: the web document store reads it on every operation (spec 007).
const store = webDocumentStore(() => localStorage);
const archline = createArchline({ clock: systemClock, ids: uuidv7Ids });
const $ = (id) => document.getElementById(id);
let doc = archline.initialState();
let view = project(doc);
let selectedNodeId = null;
let selectedRef = null;
let drag = null;

// A throw or rejection no handler caught is a bug: say so instead of leaving the page silently stuck (spec 006).
const showUnexpected = (cause) => setStatus(unexpectedError(cause).error.message);
window.addEventListener('error', (ev) => showUnexpected(ev.error ?? ev.message));
window.addEventListener('unhandledrejection', (ev) => showUnexpected(ev.reason));

// Share hash first, then the saved model from the document store. Both pass the document boundary.
function loadInitial() {
  const h = location.hash.startsWith('#m=') ? location.hash.slice(3) : '';
  if (h) {
    const r = decodeShare(h);
    if (r.ok) return { doc: r.value, note: 'Loaded shared model.' };
    return { doc: archline.initialState(), note: `Share link ignored: ${r.error.message}` };
  }
  const r = store.load(STORAGE_KEY);
  if (r.ok && r.value) return { doc: r.value, note: 'Restored saved model.' };
  if (r.ok) return { doc: archline.initialState(), note: 'Baseline loaded.' };
  if (r.error.kind === 'ServiceError') {
    setErr('storage-warning', `Saved model not loaded: ${r.error.message}`);
    return { doc: archline.initialState(), note: 'Baseline loaded.' };
  }
  return { doc: archline.initialState(), note: `Saved model ignored: ${r.error.message}` };
}

// A failed save (quota, blocked storage) keeps the model in memory and shows the storage warning until a save succeeds.
function save() {
  const r = store.save(STORAGE_KEY, doc);
  setErr('storage-warning', r.ok ? '' : `Not saved: ${r.error.message}`);
}

// Every change goes through here: keep the document, re-project the view, persist.
function commit(next, msg) {
  doc = next;
  view = project(doc);
  if (msg) setStatus(msg);
  render();
}

function run(result, errId, msg) {
  setErr(errId, '');
  if (!result.ok) { setErr(errId, result.error.message); return false; }
  commit(result.value, msg);
  return true;
}

function setStatus(msg) { $('status').textContent = msg; }
function setErr(id, msg) { $(id).textContent = msg || ''; }

function layout(nodes) {
  const cols = { client: 0, lb: 1, service: 2, worker: 3, cache: 3, 'read-model': 3, queue: 3, 'event-store': 4, database: 5, ops: 2 };
  const groups = new Map();
  for (const n of nodes) {
    const c = cols[n.kind] ?? 2;
    if (!groups.has(c)) groups.set(c, []);
    groups.get(c).push(n);
  }
  const pos = new Map();
  for (const [c, arr] of [...groups.entries()].sort((a,b)=>a[0]-b[0])) {
    const x = 80 + c * 150;
    const total = arr.length;
    arr.forEach((n, i) => {
      const y = 80 + i * Math.max(90, 480 / Math.max(1, total));
      pos.set(n.id, doc.positions[n.id] ?? { x, y });
    });
  }
  return pos;
}

function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

function render() {
  save();
  $('eda').checked = doc.mode === 'eda';
  const pos = layout(view.nodes);
  const snap = $('snap').checked;
  const snapN = (v) => snap ? Math.round(v / 20) * 20 : v;
  const nodeW = 130, nodeH = 56;
  let svg = `<defs><marker id="arrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0,0 L0,6 L9,3 z" fill="#7f8a9e"/></marker></defs>`;
  for (const e of view.edges) {
    const a = pos.get(e.from), b = pos.get(e.to);
    if (!a || !b) continue;
    const x1 = snapN(a.x + nodeW), y1 = snapN(a.y + nodeH/2), x2 = snapN(b.x), y2 = snapN(b.y + nodeH/2);
    svg += `<path d="M${x1},${y1} L${x2},${y2}" stroke="#7f8a9e" stroke-width="1.5"${e.pull ? ' stroke-dasharray="5 4"' : ''} fill="none" marker-end="url(#arrow)"/>`;
    const mx = (x1+x2)/2, my=(y1+y2)/2 - 6;
    if (e.label) svg += `<text x="${mx}" y="${my}" fill="#a7afbd" font-size="10" text-anchor="middle">${esc(e.label)}</text>`;
  }
  for (const n of view.nodes) {
    const p = pos.get(n.id) || {x:100,y:100};
    const x = snapN(p.x), y = snapN(p.y);
    const sel = n.id === selectedNodeId;
    const refHit = selectedRef && (n.sourceRefs||[]).includes(selectedRef);
    const stroke = sel ? '#7dd3a7' : refHit ? '#f6c177' : '#596275';
    svg += `<g data-id="${esc(n.id)}" class="nodeg" style="cursor:grab">
      <rect x="${x}" y="${y}" rx="10" width="${nodeW}" height="${nodeH}" fill="#1a1f29" stroke="${stroke}" stroke-width="${sel||refHit?2:1.5}"/>
      <text x="${x+nodeW/2}" y="${y+24}" fill="#e7e9ee" font-size="12" text-anchor="middle">${esc(n.label)}</text>
      <text x="${x+nodeW/2}" y="${y+41}" fill="#a7afbd" font-size="10" text-anchor="middle">${esc(n.kind)}</text>
    </g>`;
  }
  $('svg').innerHTML = svg;
  bindDrag(pos, nodeW, nodeH, snapN);

  const m = metrics(doc, view);
  const goals = [];
  goals.push(`rps ${m.targetRps}`);
  if (m.p95BudgetMs) goals.push(`p95 ${m.p95BudgetMs}ms`);
  goals.push(`avail ${m.availability}%`);
  if (m.zones) goals.push(`zones ${m.zones}`);
  if (m.burst) goals.push(`burst ${m.burst}`);
  if (m.hasCache) goals.push('cache');
  if (m.hasQueue) goals.push('queue');
  $('metrics').innerHTML = `
    <div style="margin-bottom:6px">${goals.map(g=>`<span style="display:inline-block;margin:2px 4px 2px 0;padding:2px 6px;border:1px solid #3a4150;border-radius:999px;font-size:10px;color:#cfd6e4">${esc(g)}</span>`).join('')}</div>
    <div><b>target rps</b> ${esc(m.targetRps)} · <b>p95 budget</b> ${esc(m.p95BudgetMs ?? 'n/a')} · <b>availability</b> ${esc(m.availability)}%</div>
    <div><b>zones</b> ${esc(m.zones)} · <b>services</b> ${esc(m.services)} · <b>replicas</b> ${esc(m.replicas)} · <b>components</b> ${esc(m.components)}</div>
    <div><b>cache</b> ${m.hasCache?'yes':'no'} · <b>queue</b> ${m.hasQueue?'yes':'no'} · <b>burst</b> ${esc(m.burst ?? 'n/a')}</div>
    <div class="muted" style="margin-top:6px">legend: client/lb/service/queue/worker/cache/event-store/database/read-model</div>`;
  $('timeline').innerHTML = view.timeline.map((e) => {
    const ch = e.changes || {};
    const delta = [
      ch.nodesAdded?.length ? `+${ch.nodesAdded.join(', ')}` : '',
      ch.groupsAdded?.length ? `+zones:${ch.groupsAdded.join(',')}` : '',
      ch.edgesAdded ? `+${ch.edgesAdded} edges` : '',
    ].filter(Boolean).join(' · ');
    return `<li><code>${esc(e.event.name)}</code><div class="muted">${esc(e.summary||'')}</div><div class="muted">${esc(delta)}</div></li>`;
  }).join('') || '<li class="muted">No events applied.</li>';
  $('nodes').innerHTML = view.nodes.map((n) => {
    const hit = selectedRef && (n.sourceRefs||[]).includes(selectedRef);
    return `<li data-id="${esc(n.id)}" style="${hit?'color:#f6c177':''}">${esc(n.label)} <span class="muted">(${esc(n.kind)})</span></li>`;
  }).join('');
  $('nodes').querySelectorAll('li').forEach((li) => li.addEventListener('click', () => { selectedNodeId = li.dataset.id; renderTrace(); render(); }));
  renderTrace();
}

function renderTrace() {
  const n = view.nodes.find((x) => x.id === selectedNodeId);
  if (!n) { $('trace').innerHTML = selectedRef ? `<div><b>Selected ref:</b> ${esc(selectedRef)} <button class="refbtn" data-clear="1">clear</button></div>` : 'Click a node or a source ref.'; $('trace').querySelector('[data-clear]')?.addEventListener('click', ()=>{selectedRef=null; render();}); return; }
  const refs = (n.sourceRefs && n.sourceRefs.length) ? n.sourceRefs : [];
  $('trace').innerHTML = `<div><b>Node:</b> ${esc(n.label)} <span class="muted">(${esc(n.kind)})</span></div>
    <div style="margin-top:6px"><b>Source refs</b> (click to highlight):</div>
    <div>${refs.length ? refs.map((r) => `<button class="refbtn" data-ref="${esc(r)}" style="margin:4px 4px 0 0;padding:3px 6px;border:1px solid #3a4150;background:${selectedRef===r?'#3a2a12':'#202633'};color:${selectedRef===r?'#f6c177':'#e7e9ee'};border-radius:6px;cursor:pointer;font-size:11px">${esc(r)}</button>`).join('') : '<span class="muted">(no source link / manual)</span>'}</div>`;
  $('trace').querySelectorAll('[data-ref]').forEach((b) => b.addEventListener('click', () => {
    selectedRef = selectedRef === b.dataset.ref ? null : b.dataset.ref;
    render();
  }));
}

function bindDrag(pos, nodeW, nodeH, snapN) {
  const svg = $('svg');
  svg.querySelectorAll('.nodeg').forEach((g) => {
    g.addEventListener('pointerdown', (ev) => {
      const id = g.dataset.id;
      selectedNodeId = id;
      const p = pos.get(id) || { x: 100, y: 100 };
      const pt = clientToSvg(ev);
      drag = { id, dx: pt.x - p.x, dy: pt.y - p.y };
      svg.setPointerCapture(ev.pointerId);
      renderTrace();
    });
  });
  svg.onpointermove = (ev) => {
    if (!drag) return;
    const pt = clientToSvg(ev);
    doc = movePosition(doc, drag.id, { x: snapN(pt.x - drag.dx), y: snapN(pt.y - drag.dy) });
    render();
  };
  svg.onpointerup = svg.onpointercancel = () => { drag = null; };
}

function clientToSvg(ev) {
  const svg = $('svg');
  const pt = svg.createSVGPoint();
  pt.x = ev.clientX; pt.y = ev.clientY;
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: ev.offsetX, y: ev.offsetY };
  const p = pt.matrixTransform(ctm.inverse());
  return { x: p.x, y: p.y };
}

function initEvents() {
  const sel = $('event-name');
  for (const name of requirementNames()) {
    const opt = document.createElement('option');
    opt.value = name; opt.textContent = name; sel.appendChild(opt);
  }
  sel.addEventListener('change', () => {
    const req = REQUIREMENTS[sel.value];
    $('event-params').value = JSON.stringify(req?.example || {}, null, 2);
    $('event-hint').textContent = req?.hint || '';
  });
  sel.value = requirementNames()[0];
  sel.dispatchEvent(new Event('change'));
}

function applyCurrent() {
  setErr('event-error', '');
  let params;
  try { params = JSON.parse($('event-params').value || '{}'); } catch (e) { setErr('event-error', `Params are not JSON: ${e.message}`); return; }
  const name = $('event-name').value;
  run(archline.recordRequirement(doc, { name, params }), 'event-error', `Applied ${name}.`);
}

function resetSelection() { selectedNodeId = null; selectedRef = null; }

$('btn-apply').addEventListener('click', applyCurrent);
$('btn-reset').addEventListener('click', () => {
  resetSelection();
  run(archline.changeStyle(archline.initialState(), doc.mode), 'event-error', 'Baseline loaded.');
});
$('btn-layout').addEventListener('click', () => commit(clearPositions(doc), 'Auto-layout applied.'));
$('eda').addEventListener('change', () => {
  const mode = $('eda').checked ? 'eda' : 'request-response';
  run(archline.changeStyle(doc, mode), 'event-error', `Mode: ${mode}`);
});
$('btn-export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(JSON.parse(encodeDocument(doc)), null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'archline-model.json'; a.click(); URL.revokeObjectURL(a.href);
});
$('file-json').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  resetSelection();
  const r = decodeDocument(await f.text());
  if (!run(r, 'import-error', `Imported ${f.name}.`)) setErr('import-error', `Import failed: ${r.error.message}`);
  e.target.value = '';
});
$('btn-share').addEventListener('click', async () => {
  setErr('import-error', '');
  const hash = '#m=' + encodeShare(doc);
  const url = location.origin + location.pathname + hash;
  // The link lives in the fragment, which is never sent to a server; 32k characters opens in every current browser.
  if (url.length > 32000) {
    location.hash = '';
    setErr('import-error', `Share link too large (${url.length} chars). Use Export JSON.`);
    setStatus('Share link not created; use Export JSON.');
    return;
  }
  location.hash = hash;
  let copied = false;
  try { await navigator.clipboard?.writeText(url); copied = true; } catch { /* clipboard blocked: URL bar still has the link */ }
  setStatus(copied ? 'Share link copied.' : 'Share link updated in URL (clipboard unavailable).');
});

$('btn-import-dsl').addEventListener('click', () => {
  setErr('import-error', '');
  const dsl = $('dsl').value;
  if (!dsl.trim()) { setErr('import-error', 'DSL is empty'); return; }
  const parse = window.eventline?.parse;
  const imported = parse ? importEventlineDsl(dsl, { parse, name: 'imported-eventline' }) : serviceError('parser-unavailable', 'eventline parser not loaded', { service: 'eventline-parser', operation: 'load' });
  if (!imported.ok) { setErr('import-error', imported.error.message); return; }
  resetSelection();
  run(archline.importDraft(doc, imported.value), 'import-error', 'Imported eventline DSL into arch draft.');
});

$('btn-load-example').addEventListener('click', async () => {
  const name = $('example-dsl').value;
  const res = await fetch(`./examples/${name}`);
  $('dsl').value = await res.text();
  $('btn-import-dsl').click();
});

initEvents();
const start = loadInitial();
commit(start.doc, start.note);
