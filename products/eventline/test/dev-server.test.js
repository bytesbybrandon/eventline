'use strict';

/* The site's dev server (spec 066): its config, its paths, and the reloads and builds the live reload plugin makes.
 * The server runs on a temporary site/ and lib/ with a stub build script, so no test runs the real build-site.js. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const { root: base } = JSON.parse(fs.readFileSync(path.join(root, '..', '..', 'pages.json'), 'utf8'));
const { OUTPUTS } = require('../scripts/build-site');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('OUTPUTS lists every file build-site.js writes in site/, and every write goes through it', () => {
  assert.deepEqual(OUTPUTS, [
    'twitter-pure.dsl', 'assets/eventmodel.svg',
    'examples/rate-limiter.dsl', 'examples/payment-webhook.dsl', 'examples/billing.dsl', 'examples/twitter-pure.dsl',
    'eventline.js', 'format.js', 'diagrams.js', 'playground.js',
  ]);
  const src = fs.readFileSync(path.join(root, 'scripts', 'build-site.js'), 'utf8');
  const main = src.slice(src.indexOf('async function main()'));
  const writes = [...main.matchAll(/fs\.(writeFileSync|copyFileSync)\(/g)].length;
  const throughOut = [...main.matchAll(/fs\.writeFileSync\(out\(|fs\.copyFileSync\([^\n]*?, out\(/g)].length;
  assert.ok(writes > 0);
  assert.equal(throughOut, writes, 'every write in main() names its destination with out()');
});

test('the real config serves site/ at the pages.json base on localhost:5173, strictly, and does not depend on lib/', async () => {
  const { loadConfigFromFile } = await import('vite');
  const { config, dependencies } = await loadConfigFromFile({ command: 'serve', mode: 'development' }, path.join(root, 'vite.config.mjs'));
  assert.equal(config.root, path.join(root, 'site'));
  assert.equal(config.base, base);
  assert.equal(config.appType, 'mpa');
  assert.deepEqual(config.server, { port: 5173, host: 'localhost', strictPort: true });
  const lib = path.join(root, 'lib') + path.sep;
  assert.deepEqual(dependencies.filter((d) => path.resolve(root, d).startsWith(lib)), []);
});

/* A temporary product folder: site/ with both pages and one build output, lib/, a directory outside site/, and a stub
 * build script that counts its runs, writes site/eventline.js like the real build, and fails while `fail` exists. */
function product() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eventline-dev-'));
  const write = (p, text) => { fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true }); fs.writeFileSync(path.join(dir, p), text); };
  write('site/index.html', '<!doctype html><title>landing</title>');
  write('site/app/index.html', '<!doctype html><title>app</title>');
  write('site/app/app.css', 'body {}');
  write('site/eventline.js', '// built');
  write('lib/index.js', 'module.exports = {};');
  write('outside/index.html', '<!doctype html><title>outside</title>');
  write('build.js', `const fs = require('fs'), path = require('path');
fs.appendFileSync(path.join(__dirname, 'runs'), 'x');
setTimeout(() => {
  fs.writeFileSync(path.join(__dirname, 'site', 'eventline.js'), '// built ' + Date.now());
  process.exit(fs.existsSync(path.join(__dirname, 'fail')) ? 1 : 0);
}, 300);
`);
  return dir;
}

test('the dev server', async (t) => {
  const { createServer } = await import('vite');
  const { devConfig } = await import('../vite.config.mjs');
  const dir = product();
  const at = (p) => path.join(dir, ...p.split('/'));
  const reloads = [];
  // Runs before the live reload plugin, so it sees what that plugin lets through to the browser.
  const recorder = {
    name: 'recorder',
    configureServer(server) {
      const hot = server.environments.client.hot;
      const send = hot.send.bind(hot);
      hot.send = (payload, ...rest) => {
        if (payload && payload.type === 'full-reload') reloads.push(payload);
        return send(payload, ...rest);
      };
    },
  };
  const config = devConfig({ script: at('build.js'), site: at('site'), lib: at('lib') });
  const server = await createServer({
    ...config, configFile: false, logLevel: 'silent', plugins: [recorder, ...config.plugins],
    server: { port: 0, strictPort: true, host: 'localhost' },
  });
  await server.listen();
  t.after(async () => {
    await server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const { port } = server.httpServer.address();
  const get = (p) => new Promise((resolve, reject) => {
    http.get({ host: 'localhost', port, path: p }, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => resolve({ status: res.statusCode, location: res.headers.location, body }));
    }).on('error', reject);
  });
  const runs = () => (fs.existsSync(at('runs')) ? fs.readFileSync(at('runs'), 'utf8').length : 0);
  const emit = (event, p) => server.watcher.emit(event, at(p));
  // Waits until the builds stop and the watcher has delivered the build's own writes.
  const settle = async () => {
    let last = -1;
    while (runs() !== last) { last = runs(); await sleep(500); }
  };
  const reset = async () => {
    await settle();
    reloads.length = 0;
    fs.rmSync(at('runs'), { force: true });
    fs.rmSync(at('fail'), { force: true });
  };

  await t.test('serves the landing page and the app at the base', async () => {
    assert.match((await get(base)).body, /<title>landing<\/title>/);
    assert.match((await get(`${base}app/`)).body, /<title>app<\/title>/);
  });

  await t.test('redirects / to the base', async () => {
    const res = await get('/');
    assert.equal(res.status, 302);
    assert.equal(res.location, base);
  });

  await t.test('redirects the base and a directory without their slash, keeping the query', async () => {
    assert.deepEqual(await get(base.slice(0, -1)).then((r) => [r.status, r.location]), [301, base]);
    assert.deepEqual(await get(`${base}app?x=1`).then((r) => [r.status, r.location]), [301, `${base}app/?x=1`]);
  });

  await t.test('answers 404 for a missing file and never redirects outside site/', async () => {
    assert.equal((await get(`${base}missing.js`)).status, 404);
    const outside = await get(`${base}..%2Foutside`);
    assert.notEqual(outside.status, 301);
    assert.doesNotMatch(outside.body, /<title>outside<\/title>/);
  });

  await t.test('reloads once for each site/ change, addition and removal, .html included', async () => {
    await reset();
    for (const [event, p] of [['change', 'site/index.html'], ['change', 'site/app/app.css'], ['add', 'site/new.css'], ['unlink', 'site/new.css']]) {
      reloads.length = 0;
      emit(event, p);
      await sleep(300);
      assert.equal(reloads.length, 1, `${event} ${p}`);
    }
  });

  await t.test('one lib/ change gives one build and one reload, though the build writes an output', async () => {
    await reset();
    emit('change', 'lib/index.js');
    await settle();
    assert.equal(runs(), 1);
    assert.equal(reloads.length, 1);
  });

  await t.test('changes during a build give exactly one more build, and one reload', async () => {
    await reset();
    emit('change', 'lib/index.js');
    await sleep(50);
    emit('change', 'lib/index.js');
    emit('add', 'lib/more.js');
    await settle();
    assert.equal(runs(), 2);
    assert.equal(reloads.length, 1);
  });

  await t.test('a failed build that writes an output gives no reload, and the server stays up', async () => {
    await reset();
    fs.writeFileSync(at('fail'), '');
    emit('change', 'lib/index.js');
    await settle();
    assert.equal(runs(), 1);
    assert.equal(reloads.length, 0);
    // A watcher event for the output the failed build wrote, arriving after it ended, is still the build's.
    emit('change', 'site/eventline.js');
    await sleep(300);
    assert.equal(reloads.length, 0);
    assert.equal((await get(base)).status, 200);
  });

  await t.test('a site/ edit during a failed build gives one reload, when the build ends', async () => {
    await reset();
    fs.writeFileSync(at('fail'), '');
    emit('change', 'lib/index.js');
    await sleep(50);
    emit('change', 'site/index.html');
    await sleep(100);
    assert.equal(reloads.length, 0, 'not during the build');
    await settle();
    assert.equal(reloads.length, 1);
  });

  await t.test('an output the build left as it was gives no reload; one changed since gives one', async () => {
    await reset();
    emit('change', 'lib/index.js');
    await settle();
    reloads.length = 0;
    emit('change', 'site/eventline.js');
    await sleep(300);
    assert.equal(reloads.length, 0);
    fs.writeFileSync(at('site/eventline.js'), '// edited by hand, and longer than a build stamp');
    await sleep(900);
    assert.equal(reloads.length, 1);
  });
});
