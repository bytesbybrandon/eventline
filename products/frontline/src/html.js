// The wireframe page: one self-contained HTML file, plain grey as contract 1 draws it, every citation a link into the numbered model.
import { coverageItems, gapLine, findingLine, usedBy } from './report.js';

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cite = (a, b) => `<a class="cite" href="#L${a}">:${a}${b && b !== a ? `-${b}` : ''}</a>`;
const gap = (text, line) => `<div class="gap">${esc(text)}${line ? ` ${cite(line)}` : ''}</div>`;
const tag = (t) => `<span class="tag">${t}</span>`;
const state = (title, body = '') => `<div class="state"><b>${title}</b>${body}</div>`;
const conv = (title) => `<div class="state conv"><b>${title}</b>${tag('convention')}</div>`;

const STYLE = `
body { font: 13px/1.4 system-ui, sans-serif; color: #333; background: #f4f4f4; margin: 0; padding: 24px; }
h1 { font-size: 20px; margin: 0 0 4px; } h2 { font-size: 15px; margin: 24px 0 6px; border-bottom: 2px solid #999; padding-bottom: 4px; }
p.lead { margin: 4px 0 12px; color: #555; max-width: 980px; }
.legend { display: flex; gap: 16px; flex-wrap: wrap; margin: 8px 0 16px; } .legend span { padding: 2px 8px; }
.row { display: flex; gap: 16px; flex-wrap: wrap; align-items: flex-start; }
.screen { background: #fff; border: 2px solid #888; width: 300px; }
.screen > .title { background: #ddd; border-bottom: 2px solid #888; padding: 6px 8px; font-weight: 600; display: flex; justify-content: space-between; gap: 8px; }
.screen > .title small { font-weight: 400; color: #555; }
.body { padding: 8px; display: flex; flex-direction: column; gap: 8px; }
.part { border: 1px solid #aaa; padding: 6px; }
.pname { font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: #666; margin-bottom: 4px; }
.field { display: flex; justify-content: space-between; border-bottom: 1px dotted #bbb; padding: 2px 0; } .field i { color: #888; font-style: normal; }
.input { border: 1px solid #999; background: #fafafa; padding: 4px 6px; margin: 3px 0; color: #777; }
.btn { display: inline-block; border: 1px solid #666; background: #e6e6e6; padding: 3px 10px; margin: 3px 4px 3px 0; font-family: ui-monospace, monospace; font-size: 12px; }
.rowbox { border: 1px solid #bbb; padding: 4px; margin: 3px 0; font-size: 12px; }
.states { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px; }
.state { border: 1px solid #aaa; flex: 1 1 120px; min-width: 120px; padding: 4px; font-size: 12px; background: #fbfbfb; } .state b { display: block; font-size: 11px; color: #555; }
.conv { border-style: dashed; }
.cite { font-family: ui-monospace, monospace; font-size: 11px; color: #555; }
.caption { padding: 6px 8px; border-top: 1px solid #ccc; background: #f7f7f7; font-family: ui-monospace, monospace; font-size: 11px; color: #555; }
.gap { border: 2px dashed #b00; background: repeating-linear-gradient(45deg, #fff4f4, #fff4f4 6px, #fde6e6 6px, #fde6e6 12px); color: #700; padding: 2px 4px; margin-top: 4px; }
.gap::before { content: "GAP: "; font-weight: 700; }
.suggested { border-style: dotted; border-color: #555; }
.tag { font-size: 10px; border: 1px solid #777; padding: 0 4px; margin-left: 4px; color: #444; background: #fff; text-transform: uppercase; }
.copy { font-family: ui-monospace, monospace; font-size: 11px; color: #444; word-break: break-all; }
.noscreen { border: 1px dashed #999; padding: 8px; width: 260px; background: #eee; color: #555; }
ol.report, ul.list { background: #fff; border: 2px solid #888; padding: 8px 8px 8px 28px; max-width: 980px; margin: 0; } ol.report li { margin: 4px 0; }
pre.src { background: #fff; border: 2px solid #888; padding: 8px; margin: 0; font-size: 12px; overflow-x: auto; }
pre.src span { display: block; } pre.src span:target { background: #ffe9a8; } pre.src a { color: #999; display: inline-block; width: 3em; text-decoration: none; }
`;

function fields(p) {
  if (p.returns === 'list' || p.returns === 'page') {
    const row = `<div class="rowbox">${p.fields.map((f) => esc(f.name)).join(', ')}</div>`;
    return row + row + (p.returns === 'page' ? '<div class="cite">previous page · next page</div>' : '');
  }
  return p.fields.map((f) => `<div class="field">${esc(f.name)}${f.type ? ` <i>${esc(f.type)}</i>` : ''}</div>`).join('');
}

function viewStates(p) {
  const out = [conv('loading')];
  if (p.returns === 'one') out.push(conv('not found'));
  if (p.returns === 'list' || p.returns === 'page') out.push(state('empty', p.empty === null ? gap('empty-state text not written (check 4)') : ` "${esc(p.empty)}"`));
  if (p.async) out.push(state('not caught up yet', ' from @update(async)'));
  return `<div class="states">${out.join('')}</div>`;
}

const note = (text, names) => (names.length ? `<div class="cite">${text} ${names.map(esc).join(', ')}</div>` : '');
const fromPerson = (p) => note('from the signed-in person:', p.session);

function viewPart(p) {
  const name = `${esc(p.name)}(${p.key.map(esc).join(', ')})`;
  const head = p.label ? `${esc(p.label)} · ${name}` : name;
  return `<div class="part"><div class="pname">${head}</div>${fromPerson(p)}${fields(p)}${viewStates(p)}${p.gaps.map((g) => gap(g.text, g.line)).join('')} ${cite(p.line, p.endLine)}</div>`;
}

function refusal(r, stated) {
  const body = r.message === null
    ? `reason: ${esc(r.reason)}${gap(`no message written${stated ? ' (check 3)' : ''}`)} ${cite(r.line)}`
    : `"${esc(r.message)}"<br><span class="cite">message ${cite(r.messageLine)}, code ${cite(r.line)}</span>`;
  return state(`refused ${esc(r.code)}`, body);
}

function commandPart(p, stated) {
  const input = (x) => `<div class="input">${esc(x.name)} <i>${x.optional ? 'optional, ' : ''}${esc(x.type || 'type not stated')}</i></div>`;
  const head = `<div class="pname">${esc(p.label || p.name)}${p.planned ? tag('planned') : ''}</div>`;
  const keyed = note('on each row of', p.row ? [p.row.list] : []) + note('keyed by', p.keyedBy) + fromPerson(p);
  const states = [...p.refusals.map((r) => refusal(r, stated)), ...(p.success ? [state('succeeded', `${gap(p.success.text)} ${cite(p.success.line)}`)] : [])];
  return `<div class="part">${head}${p.inputs.map(input).join('')}<span class="btn">${esc(p.name)}</span>${keyed}${p.gaps.map((g) => gap(g.text)).join('')}`
    + `${states.length ? `<div class="states">${states.join('')}</div>` : ''} ${cite(p.line, p.endLine)}</div>`;
}

function screen(s, file) {
  const who = s.actors.map((a) => `actor ${esc(a.name)}`).join(', ');
  const small = s.stated ? who : `suggested, ${esc(usedBy(s))}`;
  const parts = s.parts.map((p) => (p.kind === 'view' ? viewPart(p) : commandPart(p, s.stated))).join('');
  const copy = s.copy ? `<div class="copy">copy into the model:<br>${s.copy.map(esc).join('<br>')}</div>` : '';
  const lines = [...s.actors.filter((a) => a.line).map((a) => cite(a.line)), ...s.parts.map((p) => cite(p.line, p.endLine))];
  return `<div class="screen${s.stated ? '' : ' suggested'}"><div class="title">${esc(s.name)} <small>${small}</small></div>`
    + `<div class="body">${parts}${s.gaps.map((g) => gap(g.text)).join('')}${copy}</div><div class="caption">${esc(file)} ${lines.join(', ')}</div></div>`;
}

function noScreenBox(noScreen, model) {
  const rows = noScreen.map((n) => `${esc(n.name)} (${esc(n.by)}, ${cite(n.line, n.endLine)})`);
  const flow = (model.flows || []).length ? '' : gap('no flow: the prototype has no path');
  return rows.length || flow ? `<div class="noscreen"><b>No screen</b><br>${rows.join('<br>')}${flow}</div>` : '';
}

/** Text lines with each `file:line` turned into a link to that line. */
function linked(lines, file) {
  const at = new RegExp(`${file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:(\\d+)(?:-(\\d+))?`, 'g');
  return lines.map((l) => esc(l).replace(at, (m, a) => `<a class="cite" href="#L${a}">${m}</a>`));
}

/** The page for one model; the same input gives the same bytes. */
export function wireframeHtml({ file, text, model, screens, noScreen, gaps, items, findings }) {
  const at = (line) => `${file}:${line}`;
  const report = coverageItems(items, at, text).map((lines) => linked(lines, file).join('<br>'));
  const gapList = linked(gaps.map((g) => gapLine(g, at)), file);
  const found = linked(findings.map((f) => findingLine(f, at)), file);
  const src = String(text).split('\n').map((l, i) => `<span id="L${i + 1}"><a href="#L${i + 1}">${i + 1}</a>${esc(l)}</span>`).join('');
  const li = (xs) => (xs.length ? xs : ['none']).map((x) => `<li>${x}</li>`).join('');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>frontline: ${esc(file)}</title>
<style>${STYLE}</style>
</head>
<body>
<h1>frontline: ${esc(file)}</h1>
<p class="lead">Wireframes drawn from the model only. Each element links to the model line it comes from; what the model leaves unsaid is marked as a gap, never filled in.</p>
<div class="legend"><span style="border:2px solid #888;background:#fff">stated by the model</span><span style="border:2px dotted #555;background:#fff">suggested, not yet in the model</span><span class="gap">unsaid by the model</span><span style="border:1px dashed #aaa;background:#fbfbfb">convention: a frontline state, not a model fact</span></div>
<div class="row">${screens.map((s) => screen(s, file)).join('')}${noScreenBox(noScreen, model)}</div>
<h2>Coverage</h2>
<ol class="report">${li(report)}</ol>
<h2>Other gaps</h2>
<ul class="list">${li(gapList)}</ul>
<h2>eventline findings</h2>
<ul class="list">${li(found)}</ul>
<h2>Model</h2>
<pre class="src">${src}</pre>
</body>
</html>
`;
}
