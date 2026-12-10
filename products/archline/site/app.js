import { createBaseline, reduce, replay, supportedRequirementEvents, metrics } from '../src/model.js';
import { importEventlineModel } from '../src/import-eventline.js';

const EVENT_DEFAULTS = {
  'architecture-users-grown': { from_rps: 20, to_rps: 800 },
  'architecture-latency-increased': { p95_ms: 900, read_heavy: true },
  'architecture-fault-tolerance-required': { zones: 2 },
  'architecture-availability-target-set': { nines: 99.99 },
  'architecture-traffic-burst-detected': { multiplier: 10, duration_min: 15 },
};

const $ = (id) => document.getElementById(id);
let state = loadInitial();
let selectedNodeId = null;
let selectedRef = null;
let drag = null;

function loadInitial() {
  const h = location.hash.startsWith('#m=') ? location.hash.slice(3) : '';
  if (h) {
    try { return JSON.parse(decodeURIComponent(escape(atob(h)))); } catch {}
  }
  const raw = localStorage.getItem('archline.model');
  if (raw) { try { return JSON.parse(raw); } catch {} }
  return createBaseline();
}

function save() {
  try { localStorage.setItem('archline.model', JSON.stringify(state)); } catch { /* ignore quota/private mode */ }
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
      pos.set(n.id, { x: n.meta?.x ?? x, y: n.meta?.y ?? y });
    });
  }
  for (const n of nodes) if (!pos.has(n.id)) pos.set(n.id, { x: n.meta?.x ?? 500, y: n.meta?.y ?? 300 });
  return pos;
}

function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

function render() {
  save();
  const pos = layout(state.nodes);
  const snap = $('snap').checked;
  const snapN = (v) => snap ? Math.round(v / 20) * 20 : v;
  const nodeW = 130, nodeH = 56;
  let svg = `<defs><marker id="arrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0,0 L0,6 L9,3 z" fill="#7f8a9e"/></marker></defs>`;
  for (const e of state.edges) {
    const a = pos.get(e.from), b = pos.get(e.to);
    if (!a || !b) continue;
    const x1 = snapN(a.x + nodeW), y1 = snapN(a.y + nodeH/2), x2 = snapN(b.x), y2 = snapN(b.y + nodeH/2);
    svg += `<path d="M${x1},${y1} L${x2},${y2}" stroke="#7f8a9e" stroke-width="1.5" fill="none" marker-end="url(#arrow)"/>`;
    const mx = (x1+x2)/2, my=(y1+y2)/2 - 6;
    if (e.label) svg += `<text x="${mx}" y="${my}" fill="#a7afbd" font-size="10" text-anchor="middle">${esc(e.label)}</text>`;
  }
  for (const n of state.nodes) {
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

  const m = metrics(state);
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
  $('timeline').innerHTML = state.events.map((e) => {
    const ch = e.changes || {};
    const delta = [
      ch.nodesAdded?.length ? `+${ch.nodesAdded.join(', ')}` : '',
      ch.groupsAdded?.length ? `+zones:${ch.groupsAdded.join(',')}` : '',
      ch.edgesAdded ? `+${ch.edgesAdded} edges` : '',
    ].filter(Boolean).join(' · ');
    return `<li><code>${esc(e.event.name)}</code><div class="muted">${esc(e.summary||'')}</div><div class="muted">${esc(delta)}</div></li>`;
  }).join('') || '<li class="muted">No events applied.</li>';
  $('nodes').innerHTML = state.nodes.map((n) => {
    const hit = selectedRef && (n.sourceRefs||[]).includes(selectedRef);
    return `<li data-id="${esc(n.id)}" style="${hit?'color:#f6c177':''}">${esc(n.label)} <span class="muted">(${esc(n.kind)})</span></li>`;
  }).join('');
  $('nodes').querySelectorAll('li').forEach((li) => li.addEventListener('click', () => { selectedNodeId = li.dataset.id; renderTrace(); render(); }));
  renderTrace();
}

function renderTrace() {
  const n = state.nodes.find((x) => x.id === selectedNodeId);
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
    const n = state.nodes.find((x) => x.id === drag.id);
    if (!n) return;
    n.meta = { ...(n.meta || {}), x: snapN(pt.x - drag.dx), y: snapN(pt.y - drag.dy) };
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
  for (const name of supportedRequirementEvents()) {
    const opt = document.createElement('option');
    opt.value = name; opt.textContent = name; sel.appendChild(opt);
  }
  const HINTS = {
    'architecture-users-grown': 'Why: traffic outgrew one node. Adds LB + service replicas.',
    'architecture-latency-increased': 'Why: reads slow. Adds cache; optional read replica when read_heavy.',
    'architecture-fault-tolerance-required': 'Why: survive zone loss. Adds zones + replica/failover shape.',
    'architecture-availability-target-set': 'Why: tighten SLO. Adds redundancy/health checks by nines.',
    'architecture-traffic-burst-detected': 'Why: spike protection. Adds queue + worker + autoscaling.',
  };
  sel.addEventListener('change', () => { $('event-params').value = JSON.stringify(EVENT_DEFAULTS[sel.value] || {}, null, 2); $('event-hint').textContent = HINTS[sel.value] || ''; });
  sel.value = 'architecture-users-grown';
  sel.dispatchEvent(new Event('change'));
}

function applyMode(mode) {
  state.mode = mode;
  const eda = mode === 'eda';
  $('eda').checked = eda;

  // single canonical store node (database <-> event-store)
  const db = state.nodes.find((n) => n.id === 'database');
  const es = state.nodes.find((n) => n.id === 'event-store');
  if (eda) {
    if (db && !es) {
      db.id = 'event-store'; db.kind = 'event-store'; db.label = 'Event Store';
      state.edges = state.edges.map((e) => ({...e, from: e.from==='database'?'event-store':e.from, to: e.to==='database'?'event-store':e.to, id: e.id.replaceAll('database','event-store')}));
    } else if (db && es) {
      es.sourceRefs = [...new Set([...(es.sourceRefs||[]), ...(db.sourceRefs||[])])];
      state.nodes = state.nodes.filter((n) => n.id !== 'database');
      state.edges = state.edges.map((e) => ({...e, from: e.from==='database'?'event-store':e.from, to: e.to==='database'?'event-store':e.to, id: e.id.replaceAll('database','event-store')}));
    } else if (es) { es.kind='event-store'; es.label='Event Store'; }
  } else {
    if (es && !db) {
      es.id = 'database'; es.kind = 'database'; es.label = 'Database';
      state.edges = state.edges.map((e) => ({...e, from: e.from==='event-store'?'database':e.from, to: e.to==='event-store'?'database':e.to, id: e.id.replaceAll('event-store','database')}));
    } else if (es && db) {
      db.sourceRefs = [...new Set([...(db.sourceRefs||[]), ...(es.sourceRefs||[])])];
      state.nodes = state.nodes.filter((n) => n.id !== 'event-store');
      state.edges = state.edges.map((e) => ({...e, from: e.from==='event-store'?'database':e.from, to: e.to==='event-store'?'database':e.to, id: e.id.replaceAll('event-store','database')}));
    } else if (db) { db.kind='database'; db.label='Database'; }
  }
  // dedupe edges by id
  const seen = new Set(); state.edges = state.edges.filter((e)=>{ if(seen.has(e.id)) return false; seen.add(e.id); return true; });

  // relabel service/queue/worker nodes
  const remap = eda
    ? { 'Service API':'API Server', 'Job Queue':'Queue', 'Background Job':'Worker', 'Data Store':'Event Store', 'Database':'Event Store' }
    : { 'API Server':'Service API', 'Queue':'Job Queue', 'Worker':'Background Job', 'Event Store':'Database', 'Data Store':'Database' };
  state.nodes = state.nodes.map((n) => ({...n, label: remap[n.label] || n.label}));

  // mode-specific edge semantics
  if (!eda) {
    state.edges = state.edges.map((e) => {
      if (e.from === 'database' && e.label === 'project') return { ...e, label: 'read' };
      if (e.to === 'database' && e.label === 'append') return { ...e, label: 'write' };
      if (e.from === 'database' && e.to.startsWith('policy-')) return { ...e, from:'api-server', label:'schedule', id:`e-api-server-${e.to}` };
      return e;
    });
    const seen2 = new Set(); state.edges = state.edges.filter((e)=>{ if(seen2.has(e.id)) return false; seen2.add(e.id); return true; });
  } else {
    state.edges = state.edges.map((e) => {
      if (e.from === 'event-store' && e.to.startsWith('view-') && e.label === 'read') return { ...e, label: 'project' };
      if (e.to === 'event-store' && e.label === 'write') return { ...e, label: 'append' };
      if (e.from === 'api-server' && e.to.startsWith('policy-') && e.label === 'schedule') return { ...e, from:'event-store', label:(state.nodes.find(n=>n.id===e.to)?.sourceRefs?.[0]||'trigger'), id:`e-event-store-${e.to}` };
      return e;
    });
    const seen2 = new Set(); state.edges = state.edges.filter((e)=>{ if(seen2.has(e.id)) return false; seen2.add(e.id); return true; });
  }
}

function applyCurrent() {
  setErr('event-error', '');
  try {
    const name = $('event-name').value;
    const params = JSON.parse($('event-params').value || '{}');
    state = reduce(state, { name, params, id: `evt-${Date.now()}`, at: new Date().toISOString() });
    applyMode(state.mode || 'eda');
    setStatus(`Applied ${name}.`);
    render();
  } catch (e) { setErr('event-error', e.message); }
}

$('btn-apply').addEventListener('click', applyCurrent);
$('btn-replay').addEventListener('click', () => {
  setErr('event-error', '');
  try {
    const events = state.events.map((x) => x.event);
    const mode = state.mode || 'eda';
    state = replay(createBaseline(), events);
    applyMode(mode);
    setStatus(`Replayed ${events.length} events.`);
    render();
  } catch (e) { setErr('event-error', e.message); }
});
$('btn-reset').addEventListener('click', () => { const mode = state.mode || 'eda'; state = createBaseline(); selectedNodeId = null; selectedRef=null; applyMode(mode); setStatus('Baseline loaded.'); render(); });
$('btn-layout').addEventListener('click', () => { state.nodes = state.nodes.map(n => ({...n, meta: {...(n.meta||{}), x: undefined, y: undefined}})); setStatus('Auto-layout applied.'); render(); });
$('eda').addEventListener('change', () => { applyMode($('eda').checked ? 'eda' : 'request-response'); setStatus(`Mode: ${state.mode}`); render(); });
$('btn-export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'archline-model.json'; a.click(); URL.revokeObjectURL(a.href);
});
$('file-json').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  setErr('import-error', '');
  try { state = JSON.parse(await f.text()); selectedNodeId=null; selectedRef=null; setStatus(`Imported ${f.name}.`); render(); } catch (err) { setErr('import-error', `Import failed: ${err.message}`); }
  e.target.value = '';
});
$('btn-share').addEventListener('click', async () => {
  setErr('import-error', '');
  try {
    const hash = '#m=' + btoa(unescape(encodeURIComponent(JSON.stringify(state))));
    const url = location.origin + location.pathname + hash;
    if (url.length > 6000) {
      location.hash = '';
      setErr('import-error', `Share link too large (${url.length} chars). Use Export JSON.`);
      setStatus('Share link not created; use Export JSON.');
      return;
    }
    location.hash = hash;
    let copied = false;
    try { await navigator.clipboard?.writeText(url); copied = true; } catch {}
    setStatus(copied ? 'Share link copied.' : 'Share link updated in URL (clipboard unavailable).');
  } catch (e) { setErr('import-error', 'Share link failed. Use Export JSON.'); }
});

$('btn-import-dsl').addEventListener('click', () => {
  setErr('import-error', '');
  try {
    const dsl = $('dsl').value;
    if (!dsl.trim()) throw new Error('DSL is empty');
    const parse = window.eventline?.parse;
    if (!parse) throw new Error('eventline parser not loaded');
    const mode = state.mode || 'eda';
    state = importEventlineModel(parse(dsl.replace(/^(\s*)readmodel\b/gm, '$1view')), { name: 'imported-eventline', base: createBaseline(), mode });
    selectedNodeId = null;
    selectedRef = null;
    applyMode(mode);
    setStatus('Imported eventline DSL into arch draft.');
    render();
  } catch (e) { setErr('import-error', e.message); }
});

$('btn-load-example').addEventListener('click', async () => {
  const name = $('example-dsl').value;
  const res = await fetch(`./examples/${name}`);
  $('dsl').value = await res.text();
  $('btn-import-dsl').click();
});

initEvents();
applyMode(state.mode || 'eda');
render();
setStatus('Baseline loaded.');