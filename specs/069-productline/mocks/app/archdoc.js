// The architecture as archline keeps it: one document that holds the model and the .arch text.
// The text is the only record of the choices. The controls write lines in it, and what is typed sets the controls.
// The engine and its helpers come from archline's dev server, which `npm run dev` runs on the same port.
import { at } from '../shared.js';

const from = (file) => import(/* @vite-ignore */ at(`../archline/src/lib/${file}`));

export let lib;
export let place;
export let traffic;
export let trouble = ''; // why archline can't take the model that is in the text now
let engine;
let doc;
let made = {}; // the design of `doc`
let checked = {}; // the problems of the text checked last

export async function loadArchline() {
  const [archline, layout, dots, { createEngine }] = await Promise.all([from('archline.ts'), from('layout.ts'), from('traffic.ts'), from('engine.ts')]);
  lib = archline;
  place = layout;
  traffic = dots;
  engine = createEngine();
  newDocument();
}

function must(result) {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

/* ---------- the two texts ---------- */

/* Starts again, with archline's default text and no model. */
export function newDocument() {
  doc = engine.initialState();
  trouble = '';
}

/* Takes a new version of the model, and keeps the .arch text. */
export function followModel(text) {
  const draft = lib.importEventline(text);
  trouble = draft.ok ? '' : draft.error.message;
  if (!draft.ok) return;
  if (doc.draft) doc = must(engine.updateModel(doc, draft.value));
  else {
    const { arch } = doc;
    doc = must(engine.importDraft(doc, draft.value)); // this one drops lines of the text
    writeArch(arch);
  }
}

export const archText = () => doc.arch;

/* Takes the text as it was typed. Text with an error is refused, and says so by returning false. */
export function writeArch(text) {
  const written = engine.editArch(doc, text);
  if (written.ok) doc = written.value;
  return written.ok;
}

/* What archline has to say about a text, whether it was taken or not. */
export function problems(text) {
  if (checked.text !== text || checked.draft !== doc.draft) {
    checked = { text, draft: doc.draft, found: lib.parseArch(text, lib.archReferences(doc.draft)).diagnostics };
  }
  return checked.found;
}

/* ---------- the controls, which write in the text ---------- */

/* The three choices in archline's header, with its own names for them. */
export function styles() {
  const named = (values, labels) => values.map((v) => [v, labels[v]]);
  return [
    ['mode', 'Communication', named(lib.MODES, lib.MODE_LABELS)],
    ['persistence', 'Persistence', named(lib.PERSISTENCES, lib.PERSISTENCE_LABELS)],
    ['topology', 'Topology', named(lib.TOPOLOGIES, lib.TOPOLOGY_LABELS)],
  ];
}

export const styleNow = () => ({ mode: doc.mode, persistence: doc.persistence, topology: doc.topology });

const RESTYLE = { mode: 'changeStyle', persistence: 'changePersistence', topology: 'changeTopology' };
export function restyle(key, value) {
  doc = must(engine[RESTYLE[key]](doc, value));
}

const readModel = (name) => lib.readModelsOf(doc.draft).find((rm) => (rm.name ?? rm.label) === name);

/* Caches a read model for 5 minutes, or takes its cache away. */
export function toggleCache(name) {
  const rm = readModel(name);
  if (!rm) return;
  const set = (kind, ttl = null) => { doc = must(engine.setCache(doc, { readModel: rm.key, engine: kind, ttl })); };
  if (!caches().has(name)) {
    set('redis', '5m');
    return;
  }
  set(null);
  if (caches().has(name)) set('none'); // the model or a load line asks for one too
}

/* ---------- the design ---------- */

export function design() {
  if (made.doc !== doc) {
    const view = lib.project(doc);
    made = { doc, view, traffic: traffic.trafficOf(view, lib.metrics(doc, view)) };
  }
  return made;
}

/* The read models that are answered from a cache, whichever line asks for it, as name -> { name, ttl }. */
export function caches() {
  const { nodes, edges } = design().view;
  const stores = new Map(nodes.filter((n) => n.kind === 'cache').map((n) => [n.id, n.label]));
  const fills = new Map(edges.filter((e) => stores.has(e.to) && e.label.startsWith('fill')).map((e) => [e.from, e]));
  return new Map(lib.readModelsOf(doc.draft).filter((rm) => fills.has(rm.key)).map((rm) => {
    const { to, label } = fills.get(rm.key);
    return [rm.name ?? rm.label, { name: stores.get(to), ttl: /ttl (\S+)/.exec(label)?.[1] ?? null }];
  }));
}

/* The names of the parts that a name of the model runs in. */
export const partsFor = (name) => [...new Set(design().view.nodes.filter((n) => n.sourceRefs.includes(name)).map((n) => n.label))];

/* ---------- lines to add ---------- */

/* The statements of archline's own list, written with the names of this model. One that needs a name the model lacks is left out. */
export function examples() {
  const written = (name) => name && (/^[A-Za-z_][\w.-]*$/.test(name) ? name : `"${name.replace(/["\\]/g, '\\$&')}"`);
  const { services, readModels, commands } = lib.archReferences(doc.draft);
  const [s, s2] = services.map((x) => written(x.label));
  const [v, v2] = readModels.map((x) => written(x.label));
  const [c] = commands.map((x) => written(x.name));
  const flow = design().view.workflows[0];
  const first = flow && written(flow.steps[0].command);
  const back = flow && written(commands.find((x) => x.name !== flow.steps[0].command)?.name);
  return [
    ['Services', [
      s2 && [`group Shared { services: ${s}, ${s2} }`, 'Services that share one store.'],
      s2 && [`unit Together { services: ${s}, ${s2} }`, 'Services that deploy as one.'],
      s && [`scale ${s} fixed 3`, 'A fixed number of instances.'],
      s && [`run ${s} on functions { max: 100 }`, 'Or on containers.'],
    ]],
    ['Availability', [
      ['target 99.99%', 'For the whole system. From 99.99% everything runs at least twice.'],
      ['zones 3', 'An instance in each zone, with a copy of every store.'],
    ]],
    ['Data', [
      v && [`cache ${v} redis ttl 5m`, 'Or memcache, bergcache or none.'],
      v && [`cdn ${v} ttl 60s`, 'Answered at the edge.'],
      v && [`store Reads { readmodels: ${v2 ? `${v}, ${v2}` : v}; kind: key-value; replicas: 2 }`, 'A store for read models.'],
      ['primary { kind: relational; replicas: 2 }', "A monolith's own store. Name a service for its store."],
      ['tenancy shared by tenantId', 'Or per-tenant.'],
    ]],
    ['Loads and promises', [
      ['default (50 rps) -> <100ms p99', 'For everything without its own line.'],
      c && [`C: ${c} (2k rps, burst x3) -> <100ms ack p99 | PA/EL`, "A command's load."],
      v && [`Q: ${v} (50k rps) -> <200ms p95 | PA/EL cache`, "A read model's load."],
      v && [`S: ${v} (10k msg/s) | PA/EL ephemeral`, 'A stream to clients.'],
      ['dead-letter after 5', 'Where a message goes that keeps failing.'],
    ]],
    ['Workflows', [
      flow && [`workflow ${written(flow.name)} orchestrated`, 'Or choreographed.'],
      back && [`undo ${first} with ${back}`, 'What takes back a step. none if it should stand.'],
    ]],
  ].map(([title, lines]) => [title, lines.filter(Boolean)]).filter(([, lines]) => lines.length);
}
