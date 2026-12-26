// The full design (spec 080 FR-011 to FR-017, FR-026): labels, states, red marks, links, and nothing in the page that runs or loads.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { frontline, flowsOf } from '../src/index.js';
import { drawPage, drawScreen, statesOf, human, CSS, PLAIN } from '../src/design.js';
import { parse, check, fixture, here } from './helpers.js';

const run = (text) => frontline(text, { parse, check, file: 'm.dsl' });
const library = run(fs.readFileSync(path.join(here, '../../productline/app/src/examples/frontline/tool-library.dsl'), 'utf8'));
const draw = (r, name, more) => drawScreen(r, { screen: r.screens.find((s) => s.name === name), ...more });
const all = (html, re) => [...html.matchAll(re)].map((m) => m[1]);

const section = (page, id) => page.split(`<section id="${id}">`)[1].split('<section id="')[0];
const cmd = (who, name, param, more = '') => `${who} -> ${name}(${param})\n${more}  --[default]--> [${name}-${param.split(':')[0]} { ${param.split(':')[0]} }]\n`;
const UI = (name, part) => `  @trigger(type=ui, name="${name}"${part ? `, part="${part}"` : ''})\n`;

test('FR-012: a name is a label by one rule, and one with nothing left is kept', () => {
  const made = { MyLoansPage: 'My loans', RemindScreen: 'Remind', toolId: 'Tool', 'loan-extended': 'Loan extended', due_on: 'Due on', APIKey: 'API key', HTTPServerPage: 'HTTP server', userID: 'User ID', userIDs: 'User IDs', 'Front desk': 'Front desk', ÉtatOuvert: 'État ouvert', Page: 'Page', Id: 'Id', _: '_' };
  assert.deepEqual(Object.fromEntries(Object.keys(made).map((n) => [n, human(n)])), made);
});

test('FR-013: a state for each refusal, each list and each async read model, once each', () => {
  const ids = (name) => statesOf(library.screens.find((s) => s.name === name)).map((s) => s.id);
  assert.deepEqual(ids('MyLoansPage'), ['normal', 'lag:MyLoans', 'empty:MyLoans']);
  assert.deepEqual(ids('ToolPage'), ['normal', 'reject:DATES_INVALID', 'reject:TOOL_TAKEN', 'reject:LOAN_LIMIT']);
  const twice = run('actor Ann\nAnn -> a(x: id)\n  @trigger(type=ui, name="P")\n  --[p]--> reject NO\n  --[default]--> [b { x }]\nAnn -> c(x: id)\n  @trigger(type=ui, name="P")\n  --[p]--> reject NO\n  --[default]--> [d { x }]\n');
  assert.deepEqual(statesOf(twice.screens[0]).map((s) => s.id), ['normal', 'reject:NO']);
  assert.equal(all(draw(twice, 'P', { state: 'reject:NO' }), /(NO has no message)/g).length, 2);
});

test('US3.2 and FR-014: words the model has are shown, and words it lacks are a red mark', () => {
  assert.match(draw(library, 'ToolPage', { state: 'reject:TOOL_TAKEN' }), /<p class="g-error" role="alert">[^<]+<\/p>/);
  assert.match(draw(library, 'ToolPage', { state: 'reject:LOAN_LIMIT' }), /<p class="f-film">LOAN_LIMIT has no message<\/p>/);
  assert.match(draw(library, 'RepairsPage', { state: 'empty:RepairQueue' }), /<p class="f-film">RepairQueue has no empty state<\/p>/);
  assert.match(draw(library, 'CataloguePage', { state: 'empty:ToolCatalogue' }), /<p class="g-empty">[^<]+<\/p>/);
  assert.match(draw(library, 'MyLoansPage', { state: 'lag:MyLoans' }), /<p class="g-lag">/);
  for (const s of library.screens) {
    const html = drawScreen(library, { screen: s });
    assert.equal(html.includes('Suggested, not in the model'), !s.stated, s.name);
    assert.doesNotMatch(html, /f-film|g-error|g-lag/, `${s.name} is drawn in its normal state`);
  }
});

test('the parts: fields by type, an id left out beside a name, pages, and a read model with no fields', () => {
  const r = run(`actor Ann
Ann -> pay(amount: number, on: date, gift: boolean, note?: text)
  @trigger(type=ui, name="A")
  --[default]--> [paid { amount }]
readmodel Feed() = [paid] => { feedId: id, name: text } @query(returns=page)
  @trigger(type=ui, name="A")
readmodel Ids() = [paid] => { feedId: id } @query(returns=list)
  @trigger(type=ui, name="B")
readmodel Bare() = [paid] => { }
  @trigger(type=ui, name="C")
`);
  const a = draw(r, 'A');
  assert.deepEqual(all(a, /<input ([^>]*?)(?: autocomplete="off")?>/g), ['type="text" inputmode="decimal"', 'type="date"', 'type="checkbox"', 'type="text"']);
  assert.match(a, /Note <i>\(optional\)<\/i>/);
  assert.deepEqual(all(a, /<th scope="col">([^<]*)/g), ['Name']);
  assert.match(a, /Next page/);
  assert.deepEqual([all(draw(r, 'B'), /<th scope="col">([^<]*)/g), draw(r, 'B').includes('Next page')], [['Feed'], false]);
  assert.match(draw(r, 'C'), /The model names no fields for this/);
});

test('the navigation holds the screens the same people use, and for a screen of no one, the others of no one', () => {
  const nav = (name) => all(draw(library, name).split('</nav>')[0], /<a href="#([^"]*)"/g);
  assert.deepEqual(nav('ToolPage'), library.screens.filter((s) => s.actors.some((a) => a.name === 'Member')).map((s) => s.name));
  assert.deepEqual(nav('MemberStandingScreen'), library.screens.filter((s) => !s.actors.length).map((s) => s.name));
  const r = run(`actor Ann\nactor Bob\n${cmd('Bob', 'b', 'x: id', UI('One') + UI('Both'))}${cmd('Ann', 'a', 'x: id', UI('Both') + UI('Two'))}`);
  assert.deepEqual(['One', 'Both', 'Two'].map((n) => all(draw(r, n).split('</nav>')[0], /<a href="#([^"]*)"/g)), [['One', 'Both'], ['One', 'Both', 'Two'], ['Both', 'Two']]);
  // In the model's order, even when the first person of a screen is not on the first of them.
  const late = run(`actor Ann\nactor Bob\n${cmd('Bob', 'b', 'x: id', UI('One'))}${cmd('Ann', 'a', 'x: id', UI('Both') + UI('Two'))}${cmd('Bob', 'c', 'x: id', UI('Both'))}`);
  assert.deepEqual(all(draw(late, 'Both').split('</nav>')[0], /<a href="#([^"]*)"/g), ['One', 'Both', 'Two']);
});

test('US3.3: each stop marks the button to press, which opens the next stop, and the last one ends the flow', () => {
  const page = drawPage(library, { file: 'tool-library.dsl' });
  const [flow] = flowsOf(library);
  flow.stops.forEach((s, i) => {
    const body = page.split(`<section id="f1-${i + 1}">`)[1].split('<section id="')[0];
    const next = `#f1-${i + 1 < flow.stops.length ? i + 2 : 'end'}`;
    assert.deepEqual(all(body, /class="(?:g-btn is-next|p-next)" href="([^"]*)"/g), [next], `stop ${i + 1}`);
    assert.equal(body.includes('is-next'), Boolean(s.press));
  });
  assert.match(page.split('<section id="f1-end">')[1], /Borrow tool is complete/);
});

test('a stop is drawn on its own screen and marks its own button, whatever shares their names', () => {
  // A read model Pay and a command pay both suggest a PayScreen.
  const clash = drawPage(run(`actor Ann\n${cmd('Ann', 'pay', 'amount: number')}readmodel Pay(id: id) = [pay-amount] => { total: number }\nflow F { pay, Pay }\n`));
  assert.match(section(clash, 'f1-1'), /class="g-btn is-next" href="#f1-2">Pay</);
  assert.match(section(clash, 'f1-end'), /2 stops on 2 screens\./);
  const two = (a, b) => `actor Ann\nactor Bob\ncontext A {\n${cmd('Ann', 'pay', 'fromA: text', a)}}\ncontext B {\n${cmd('Bob', 'pay', 'fromB: text', b)}}\nflow F { B.pay }\n`;
  assert.match(section(drawPage(run(two('', ''))), 'f1-1'), /From b/);
  const marked = (text) => section(drawPage(run(text)), 'f1-1').split('<section class="g-part').slice(1).map((p) => p.includes('is-next'));
  assert.deepEqual(marked(two(UI('P'), UI('P'))), [false, true]);
  assert.deepEqual(marked(`actor Ann\n${cmd('Ann', 'pay', 'x: text', UI('P', 'top') + UI('P', 'bottom'))}flow F { pay }\n`), [true, false]);
});

test('a ui trigger with no name still has a screen to walk through, called unnamed', () => {
  const page = drawPage(run(`actor Ann\n${cmd('Ann', 'pay', 'x: text', '  @trigger(type=ui)\n')}flow F { pay }\n`));
  assert.match(section(page, 'f1-1'), /<h2 class="g-title">Unnamed screen<[\s\S]*is-next/);
  assert.doesNotMatch(page, /null/i);
});

test('a state of one read model is not drawn on another of its name', () => {
  const r = run(`context A {\nreadmodel L() = [x] => { a: text } @query(returns=list) @update(async)\n${UI('P')}}\ncontext B {\nreadmodel L() = [x] => { b: text } @query(returns=one)\n${UI('P')}}\n`);
  assert.equal(all(draw(r, 'P', { state: 'lag:L' }), /(g-lag)/g).length, 1);
  const empty = draw(r, 'P', { state: 'empty:L' });
  assert.deepEqual([all(empty, /(has no empty state)/g).length, all(empty, /<dt>([^<]*)/g)], [1, ['B']]);
});

test('a type named like a property of every object is an ordinary type, and a name that is an id is kept', () => {
  const r = run(`actor Ann\n${cmd('Ann', 'pay', 'x: constructor', UI('P'))}readmodel O() = [pay-x] => { name: id, o: id, t: toString } @query(returns=list)\n${UI('P')}`);
  assert.doesNotMatch(draw(r, 'P'), /native code/);
  assert.deepEqual(all(draw(r, 'P'), /<th scope="col">([^<]*)/g), ['Name', 'T']);
});

// The whole page of two fixtures, recorded with UPDATE_GOLDENS=1 and read before it is committed: one with a flow and async lists, one with messages and suggestions.
for (const name of ['twitter-ui', 'billing-front']) {
  test(`${name}: the page is the recorded one`, () => {
    const file = path.join(here, 'golden', 'design', `${name}.html`);
    const page = drawPage(run(fixture(`${name}.dsl`)), { file: `${name}.dsl` });
    if (process.env.UPDATE_GOLDENS) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, page); }
    assert.equal(page, fs.readFileSync(file, 'utf8'));
  });
}

test('a stop with no screen says why and still leads on', () => {
  const page = drawPage(run('actor Ann\nAnn -> remind(x: id)\n  @trigger(type=cli, name="r")\n  --[default]--> [reminded { x }]\nflow F { remind }\n'));
  assert.match(page, /Not stated: no screen: remind has a trigger of type cli/);
  assert.match(page, /class="p-next" href="#f1-end">Finish/);
});

for (const name of ['tool-library', 'billing.dsl', 'billing-front.dsl', 'twitter-pure.dsl', 'twitter-ui.dsl', 'flows.dsl', 'dup.dsl']) {
  test(`FR-015: ${name}: every link has its target, every section but the overview is linked, and nothing runs or loads`, () => {
    const page = drawPage(name === 'tool-library' ? library : run(fixture(name)), { file: name });
    const ids = all(page, / id="([^"]*)"/g);
    const links = new Set(all(page, /href="([^"]*)"/g));
    assert.equal(new Set(ids).size, ids.length);
    assert.deepEqual([...links].filter((l) => !ids.includes(l.slice(1)) || l[0] !== '#'), []);
    assert.deepEqual(ids.filter((id) => !links.has(`#${id}`)), []);
    assert.doesNotMatch(page, /<script|<img|<link|<form|<iframe|\son\w+=|url\(|@import|https?:/i);
  });
}

test('FR-022: hostile words of a model are shown as text, in the page and in one screen', () => {
  const bad = '<img src=x onerror=alert(1)>';
  const r = run(`actor Ann
Ann -> pay(x: text)
  @trigger(type=ui, name="${bad}")
  @front.message(NO="${bad}")
  --[p]--> reject NO
  --[default]--> [paid { x }]
readmodel Feed() = [paid] => { n: text } @query(returns=list)
  @trigger(type=ui, name="${bad}")
  @front.empty("${bad}")
flow F "${bad}" { Feed, pay }
`);
  assert.equal(r.screens[0].name, bad);
  for (const html of [drawPage(r, { file: `${bad}.dsl` }), ...statesOf(r.screens[0]).map((s) => drawScreen(r, { screen: r.screens[0], state: s.id }))]) {
    assert.doesNotMatch(html, /<img/i);
    assert.match(html, /&lt;img/i);
  }
});

test('FR-014 and FR-017: the overview names the theme and counts the gaps it does not draw', () => {
  const text = (r) => drawPage(r, { file: 'm.dsl' }).split('<section id="top">')[1];
  assert.match(text(library), /No tokens file was given, so this is frontline's plain theme/);
  assert.match(text(library), /1 other gap is not drawn here\. Run <code>frontline-axi check m\.dsl<\/code> to list it\./);
  const none = text(run('actor Ann\n'));
  assert.match(none, /1 other gap is /, 'Ann has no screen; the missing flow is said once');
  assert.match(none, /The model has no screens/);
  assert.match(none, /The model has no flow/);
  assert.match(none, /<h1>Untitled</);
});

test('counts read as words: one stop, two gaps', () => {
  const page = drawPage(run(`actor Ann\nactor Bob\nactor Cal\n${cmd('Ann', 'pay', 'x: text', UI('P'))}flow F { pay }\n`));
  assert.match(page, /\(1 stop\)[\s\S]*2 other gaps are not drawn here\.[\s\S]*to list them\./);
  assert.match(section(page, 'f1-end'), /1 stop on 1 screen\./);
});

test('the styles stay inside .gen--design and read every value of the plain theme from its property', () => {
  assert.match(CSS.trim(), /^\.gen--design \{[\s\S]*\n\}$/);
  assert.equal(all(CSS, /^(\S.*)\{/gm).length, 1);
  const set = all(CSS, /(--t-[\w-]+): /g);
  assert.deepEqual([...new Set(set)], set, 'each is set once');
  assert.equal(set.length, Object.keys(PLAIN).length + 1, 'the text on the canvas has its own');
  for (const p of set) assert.ok(CSS.includes(`var(${p})`), `${p} is used`);
});

const tools = (edit = (t) => t) => run(edit(fixture('tool-library.dsl')));

test('FR-027 and FR-029: cards whose first field opens the screen, a way back, and no place in the navigation', () => {
  const r = tools();
  const catalogue = draw(r, 'CataloguePage');
  assert.deepEqual(all(catalogue, /<a class="g-open" href="([^"]+)" aria-label="Open Tool">/g), ['#ToolPage', '#ToolPage', '#ToolPage']);
  assert.match(catalogue, /<ul class="g-cards" role="list">/);
  assert.doesNotMatch(catalogue, /g-table|g-back/);
  const page = draw(r, 'ToolPage');
  assert.match(page, /<a class="g-back" href="#CataloguePage">Back to Catalogue<\/a>/);
  for (const s of r.screens) assert.doesNotMatch(drawScreen(r, { screen: s }).split('</nav>')[0], /href="#ToolPage"/, s.name);
  const table = draw(tools((t) => t.replace('@front.cards ', '')), 'CataloguePage');
  assert.equal(all(table, /<td data-label="Name">(<a class="g-open")/g).length, 3);
  assert.doesNotMatch(draw(tools((t) => t.replace('opens("ToolPage")', 'opens("ToolPge")')), 'CataloguePage'), /g-open/);
});

test('FR-029: the navigation marks the screen an opened one belongs to', () => {
  const r = tools((t) => t.replace('part="Loans")', 'part="Loans") @front.opens("ToolPage")'));
  assert.match(draw(r, 'ToolPage'), /<a href="#MyLoansPage" aria-current="true">My loans<\/a>/);
  assert.deepEqual(all(draw(r, 'ToolPage'), /class="g-back" href="([^"]+)"/g), ['#CataloguePage', '#MyLoansPage']);
});

test('FR-028: a side column only where some parts are in it and some are not', () => {
  const [main, side] = draw(tools(), 'ToolPage').split('<div class="g-split">')[1].split('</div><div><section');
  assert.match(main, /Tool details/);
  assert.match(side, /Reserve tool/);
  assert.doesNotMatch(draw(tools((t) => t.replace('part="Details")', 'part="Details") @front.aside')), 'ToolPage'), /g-split/);
  assert.doesNotMatch(draw(tools(), 'FrontDeskPage'), /g-split/);
});

test('FR-031 and FR-032: filters above a list, and a command on each row with what the person types', () => {
  const r = tools();
  assert.match(draw(r, 'CataloguePage'), /<h3>Tool catalogue<\/h3><label class="g-field"><span>Category<\/span>/);
  const desk = draw(r, 'FrontDeskPage');
  assert.equal(all(desk, /(>Hand over tool<\/button>)/g).length, 3);
  assert.equal(all(desk, /(<span>Deposit taken<\/span>)/g).length, 3);
  assert.doesNotMatch(desk, /g-form/);
  assert.equal(all(draw(r, 'FrontDeskPage', { state: 'reject:DEPOSIT_MISSING' }), /(DEPOSIT_MISSING has no message)/g).length, 1, 'said under the first row only');
  const press = r.screens.find((s) => s.name === 'FrontDeskPage').parts.find((p) => p.name === 'handOverTool');
  assert.equal(all(draw(r, 'FrontDeskPage', { press, next: '#n' }), /(is-next" href="#n")/g).length, 1, 'the flow presses one row');
  const card = draw(tools((t) => t.replace('part="Queue")', 'part="Queue") @front.cards')), 'RepairsPage');
  assert.equal(all(card, /<li>.*?(>Finish repair<\/button>).*?<\/li>/g).length, 3);
});

const small = (body) => run(`system S {}\nactor User {}\nactor Admin {}\nboundary Tool(toolId)\n${body}`);
const listOn = (name, screen, opens, fields = 'toolId: id') => `readmodel ${name}() = [e*] => { ${fields} }\n  @query(returns=list) @trigger(type=ui, name="${screen}")${opens ? ` @front.opens("${opens}")` : ''}\n`;
const doer = (who, name, ...screens) => `${who} -> ${name}(toolId: id) in Tool(toolId)\n${screens.map((s) => `  @trigger(type=ui${s && `, name="${s}"`})\n`).join('')}  on [e(toolId)]\n  --[no]--> reject NO\n  --[default]--> [e { toolId }]\n`;
const nav = (r, name) => all(draw(r, name).split('</nav>')[0], /<a href="#([^"]+)"/g);

test('FR-030: a list that opens nothing links nowhere, also beside a screen with no name', () => {
  assert.doesNotMatch(draw(small(listOn('Plain', 'Home') + doer('User', 'use', '')), 'Home'), /g-open/);
});

test('FR-029: a person can always get from the navigation to each of their screens', () => {
  const r = tools();
  for (const name of ['CataloguePage', 'ToolPage', 'MyLoansPage']) assert.deepEqual(nav(r, name), ['CataloguePage', 'MyLoansPage'], `${name}: the catalogue opens a Member's screen, so it is the Member's`);
  const loop = small(listOn('As', 'A', 'B') + doer('User', 'a', 'A') + listOn('Bs', 'B', 'A') + doer('User', 'b', 'B') + doer('User', 'c', 'C'));
  for (const name of ['A', 'B', 'C']) assert.deepEqual(nav(loop, name), ['A', 'C'], 'of two that open each other, the first');
  const chain = small(listOn('As', 'A', 'B') + doer('User', 'a', 'A') + listOn('Bs', 'B', 'C') + doer('User', 'b', 'B') + doer('User', 'c', 'C'));
  assert.deepEqual(nav(chain, 'C'), ['A']);
  const other = small(listOn('As', 'A', 'B') + doer('Admin', 'a', 'A') + doer('User', 'b', 'B') + doer('User', 'c', 'C'));
  assert.deepEqual(nav(other, 'C'), ['B', 'C'], 'only another person\'s list opens it');
  const bare = small(listOn('As', 'A', 'B', '') + doer('User', 'a', 'A') + doer('User', 'b', 'B'));
  assert.deepEqual(nav(bare, 'A'), ['A', 'B'], 'a list with no fields has no row to open');
  const self = small(listOn('As', 'A', 'A') + doer('User', 'a', 'A'));
  assert.deepEqual(nav(self, 'A'), ['A']);
  assert.doesNotMatch(draw(self, 'A'), /g-back/);
});

test('an element on a screen twice has one button on each row, one marked button and one refusal', () => {
  const count = (r, name, more, re) => all(draw(r, name, more), re).length;
  for (const r of [small(listOn('L', 'A') + doer('User', 'use', 'A', 'A')), small(listOn('L', 'A').replace('@trigger(type=ui, name="A")', '@trigger(type=ui, name="A") @trigger(type=ui, name="A")') + doer('User', 'use', 'A'))]) {
    const lists = r.screens[0].parts.filter((p) => p.kind === 'view').length;
    const press = r.screens[0].parts.find((p) => p.kind === 'command');
    assert.equal(count(r, 'A', {}, /(>Use<\/button>)/g), 3 * lists);
    assert.equal(count(r, 'A', { press }, /(is-next)/g), 1);
    assert.equal(count(r, 'A', { state: 'reject:NO' }, /(NO has no message)/g), 1);
  }
});

test('two lists with one name each have their own row buttons', () => {
  const r = small(`context A {\n${listOn('Items', 'P', '', 'toolId: id').replace('@query', '@id("a") @query')}}\ncontext B {\n${listOn('Items', 'P', '', 'x: text').replace('@query', '@id("b") @query')}}\n${doer('User', 'use', 'P')}`);
  assert.equal(all(draw(r, 'P'), /(>Use<\/button>)/g).length, 3);
});

test('two lists on one line keep their own row buttons, marked button and refusal', () => {
  const pair = (fields) => small(`readmodel P1() = [e*] => { ${fields} } @query(returns=list) @trigger(type=ui, name="P") readmodel P2() = [e*] => { toolId: id } @query(returns=list) @trigger(type=ui, name="P")\n${doer('User', 'use', 'P')}`);
  for (const fields of ['x: text', '']) {
    const r = pair(fields);
    const press = r.screens[0].parts.find((p) => p.kind === 'command');
    assert.equal(all(draw(r, 'P'), /(>Use<\/button>)/g).length, 3);
    assert.equal(all(draw(r, 'P', { press }), /(is-next)/g).length, 1);
    assert.equal(all(draw(r, 'P', { state: 'reject:NO' }), /(NO has no message)/g).length, 1);
  }
});

test('FR-029: a screen that states no one is in the navigation of the people whose screens rows join it to', () => {
  const page = 'readmodel One() = [e] => { x: text }\n  @query(returns=one) @trigger(type=ui, name="T")\n';
  const opened = small(listOn('As', 'A', 'T') + doer('User', 'a', 'A') + doer('User', 'h', 'Home') + page + listOn('Other', 'Reports'));
  assert.deepEqual(nav(opened, 'T'), ['A', 'Home'], 'a page with no command, opened from a row');
  assert.deepEqual(nav(opened, 'Reports'), ['Reports']);
  const chain = small(listOn('Xs', 'X', 'Y') + listOn('Ys', 'Y', 'Z') + doer('User', 'z', 'Z') + doer('User', 'h', 'Home'));
  for (const name of ['X', 'Y', 'Z', 'Home']) assert.deepEqual(nav(chain, name), ['X', 'Home'], name);
});
